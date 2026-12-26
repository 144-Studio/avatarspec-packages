// Tests that the fallback renderer's browser, server and profile folder are gone after a normal end, an error and an
// interrupt. A stand-in program plays the browser, so no real one is needed.
//
//   node --test tools/vrm/test/        needs Node 22 or newer; not run on Windows, which has no POSIX signals

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BROWSER = new URL('../browser.mjs', import.meta.url).href;
const skip = process.platform === 'win32';

// Plays the browser: writes into its profile folder, and opens a DevTools socket that never answers a command.
// With STAND_IN=silent it never reports a socket, like a browser that is still starting.
const STAND_IN = `#!${process.execPath}
const { createHash } = require('node:crypto');
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const profile = process.argv.find((a) => a.startsWith('--user-data-dir=')).slice(16);
writeFileSync(join(profile, 'state'), 'x');
writeFileSync(process.env.PID_FILE, String(process.pid));
process.on('SIGINT', () => {}); // must be stopped by its parent, not by the terminal
const server = require('node:http').createServer();
server.on('upgrade', (req, socket) => {
  socket.on('error', () => {});
  const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\\r\\nUpgrade: websocket\\r\\nConnection: Upgrade\\r\\nSec-WebSocket-Accept: ' + accept + '\\r\\n\\r\\n');
});
server.listen(0, '127.0.0.1', () => {
  if (process.env.STAND_IN !== 'silent') console.error('DevTools listening on ws://127.0.0.1:' + server.address().port + '/');
});
`;

// Runs withBrowser() in a process of its own, as render-fallbacks.mjs does. "after" is printed only if it returns.
const RUNNER = `
import { withBrowser } from ${JSON.stringify(BROWSER)};
const [root, path, temp, mode] = process.argv.slice(2);
await withBrowser({ root, path, temp }, async ({ browser }) => {
  console.log('working');
  if (mode === 'throw') throw new Error('made-up failure');
  if (mode === 'hang') await browser.evaluate('1'); // never answered
  if (mode === 'encode') await new Promise((ok) => setTimeout(ok, 60_000)); // busy without the browser
});
console.log('after');
`;

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const until = async (what, ok) => {
  for (const end = Date.now() + 15_000; !ok();) {
    if (Date.now() > end) throw new Error(`waited too long: ${what}`);
    await new Promise((next) => { setTimeout(next, 20); });
  }
};

/** Run one mode, optionally interrupt it once `when` holds, and check that nothing is left behind. */
async function run(mode, { signals = [], standIn = '', when } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'avatarspec-vrm-test-'));
  let child;
  try {
    const browser = join(dir, 'browser.cjs'), runner = join(dir, 'runner.mjs'), pidFile = join(dir, 'pid'), temp = join(dir, 'temp');
    writeFileSync(browser, STAND_IN);
    chmodSync(browser, 0o755);
    writeFileSync(runner, RUNNER);
    child = spawn(process.execPath, [runner, dir, browser, temp, mode], { env: { ...process.env, PID_FILE: pidFile, STAND_IN: standIn } });
    let out = '', err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    const ended = new Promise((ok) => { child.once('close', (code, signal) => ok({ code, signal })); });
    if (signals.length) {
      const started = () => existsSync(pidFile) && readFileSync(pidFile, 'utf8') !== '';
      await until(`${mode} to start: ${err}`, () => (when === 'starting' ? started() : out.includes('working')));
      for (const s of signals) child.kill(s);
    }
    const end = await ended;
    assert.deepEqual(readdirSync(temp), [], 'the profile folder is gone');
    const pid = Number(readFileSync(pidFile, 'utf8'));
    assert.ok(pid > 0);
    await until('the browser to stop', () => !alive(pid));
    return { ...end, out, err };
  } finally {
    if (child && child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    rmSync(dir, { recursive: true, force: true });
  }
}

test('cleans up after a normal end, and the caller goes on', { skip }, async () => {
  const r = await run('done');
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /after/);
});

test('cleans up after an error, and passes it on', { skip }, async () => {
  const r = await run('throw');
  assert.equal(r.code, 1);
  assert.match(r.err, /made-up failure/);
});

for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) {
  test(`cleans up on ${signal} while the browser is drawing`, { skip }, async () => {
    const r = await run('hang', { signals: [signal] });
    assert.deepEqual([r.code, r.signal], [code, null], r.err);
    assert.doesNotMatch(r.out, /after/);
  });
}

test('cleans up on Ctrl-C while the browser is starting', { skip }, async () => {
  const r = await run('hang', { signals: ['SIGINT'], standIn: 'silent', when: 'starting' });
  assert.equal(r.code, 130, r.err);
  assert.doesNotMatch(r.out, /working/);
});

test('cleans up on Ctrl-C between two uses of the browser', { skip }, async () => {
  const r = await run('encode', { signals: ['SIGINT'] });
  assert.equal(r.code, 130, r.err);
  assert.doesNotMatch(r.out, /after/);
});

test('a second Ctrl-C does not cut the cleanup short', { skip }, async () => {
  const r = await run('hang', { signals: ['SIGINT', 'SIGINT', 'SIGTERM'] });
  assert.equal(r.signal, null);
  assert.ok([130, 143].includes(r.code), `${r.code}`); // signals sent together can arrive in either order
});
