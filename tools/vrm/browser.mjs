// A loopback static server and a headless Chromium driven over the DevTools protocol, with nothing beyond Node.

import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { readFile, realpath } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, sep } from 'node:path';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.vrm': 'model/gltf-binary' };

/** Serve the known file types under root on a free port of 127.0.0.1. Dotfiles and paths outside root are refused. */
export async function serve(root) {
  const base = await realpath(root);
  let host = '';
  const server = createServer(async (req, res) => {
    const end = (code, body = '', type = 'text/plain') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(body); };
    try {
      if (req.method !== 'GET' || req.headers.host !== host) return end(403);
      const parts = decodeURIComponent(req.url.split('?')[0]).split('/').slice(1);
      if (parts.some((p) => p === '' || p.startsWith('.') || /[\\\0]/.test(p))) return end(403);
      const file = await realpath(join(base, ...parts));
      const type = MIME[extname(file)];
      if (!file.startsWith(base + sep) || !type) return end(403);
      end(200, await readFile(file), type);
    } catch { end(404); }
  });
  await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok));
  host = `127.0.0.1:${server.address().port}`;
  return { origin: `http://${host}`, close: () => new Promise((ok) => { server.close(ok); server.closeAllConnections(); }) };
}

/** Start our own browser with its own profile folder. close(), or aborting `signal`, stops that process and no other. */
export async function launch(path, profile, signal) {
  signal?.throwIfAborted();
  const child = spawn(path, [
    '--headless', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', `--user-data-dir=${profile}`,
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--force-color-profile=srgb', '--force-device-scale-factor=1', '--window-size=1100,1100',
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-component-update', '--disable-sync', '--disable-extensions',
    '--use-mock-keychain', '--password-store=basic', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, TMPDIR: profile } });
  const gone = new Promise((ok) => { child.once('exit', ok); child.once('error', ok); });
  const kill = () => child.kill('SIGKILL');
  process.once('exit', kill);
  signal?.addEventListener('abort', kill);
  let socket;
  const close = async () => {
    socket?.close();
    if (child.pid) { kill(); await gone; }
    process.off('exit', kill);
    signal?.removeEventListener('abort', kill);
  };
  try {
    const url = await new Promise((ok, fail) => {
      let log = '';
      const timer = setTimeout(() => fail(new Error('the browser did not start within 30 s')), 30_000);
      child.stderr.on('data', (d) => {
        log = (log + d).slice(-20_000);
        const m = log.match(/DevTools listening on (ws:\/\/\S+)/);
        if (m) { clearTimeout(timer); ok(m[1]); }
      });
      gone.then(() => { clearTimeout(timer); fail(new Error(`the browser stopped at once\n${log.slice(-800)}`)); });
    });
    socket = new WebSocket(url);
    await new Promise((ok, fail) => { socket.onopen = ok; socket.onerror = () => fail(new Error('no DevTools connection')); });
  } catch (e) { await close(); throw e; }

  const waiting = new Map(), problems = [];
  let id = 0, session;
  const failAll = () => { for (const w of waiting.values()) w.fail(new Error('the browser closed')); waiting.clear(); };
  socket.onclose = failAll;
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const w = waiting.get(m.id);
      waiting.delete(m.id);
      if (m.error) w?.fail(new Error(m.error.message)); else w?.ok(m.result);
    } else if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push(`${m.params.entry.text} ${m.params.entry.url || ''}`);
  };
  const send = (method, params = {}) => new Promise((ok, fail) => {
    const n = ++id;
    const timer = setTimeout(() => { waiting.delete(n); fail(new Error(`${method} took more than 60 s`)); }, 60_000);
    const done = (f) => (v) => { clearTimeout(timer); f(v); };
    waiting.set(n, { ok: done(ok), fail: done(fail) });
    socket.send(JSON.stringify({ id: n, method, params, ...(session && { sessionId: session }) }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  return {
    problems, evaluate, close,
    version: async () => (await send('Browser.getVersion')).product,
    /** Open a page and wait until `ready`, an expression, is true. */
    async open(url, ready) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      session = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
      await send('Runtime.enable');
      await send('Log.enable');
      await send('Page.navigate', { url });
      for (const until = Date.now() + 30_000; ;) {
        if (await evaluate(ready).catch(() => false)) return;
        if (Date.now() > until) throw new Error(`the page did not load: ${problems.join('; ') || 'no error reported'}`);
        await new Promise((ok) => setTimeout(ok, 50));
      }
    },
  };
}

// What a shell reports for a process stopped by each signal.
const EXIT_CODES = { SIGINT: 130, SIGTERM: 143, SIGHUP: 129 };

/**
 * Call work({ origin, browser }) with a server for `root`, a browser and a throwaway profile folder inside `temp`, and
 * return its result. All three are gone afterwards, whether work returns, throws or is interrupted. On Ctrl-C, or
 * another request to stop, the process exits after the cleanup, so nothing after this call runs.
 */
export async function withBrowser({ root, path, temp }, work) {
  mkdirSync(temp, { recursive: true });
  const stop = new AbortController();
  let code = 0;
  const interrupt = (name) => { code ||= EXIT_CODES[name]; stop.abort(new Error(`stopped by ${name}`)); };
  // Kept until the cleanup is done, so a second Ctrl-C does not cut it short.
  for (const name of Object.keys(EXIT_CODES)) process.on(name, interrupt);
  const interrupted = new Promise((_, fail) => { stop.signal.addEventListener('abort', () => fail(stop.signal.reason)); });
  interrupted.catch(() => {}); // it can fail before anything waits for it
  const profile = mkdtempSync(join(temp, 'render-fallbacks-'));
  let server, browser;
  try {
    server = await serve(root);
    browser = await launch(path, profile, stop.signal);
    return await Promise.race([work({ origin: server.origin, browser }), interrupted]);
  } finally {
    await browser?.close();
    await server?.close();
    // The browser's helpers may still be stopping, and writing here. rmSync's own maxRetries does not cover a folder
    // that fills up again while it is being emptied.
    for (let left = 20; ; left--) {
      try { rmSync(profile, { recursive: true, force: true }); break; } catch (e) { if (!left) throw e; }
      await new Promise((ok) => { setTimeout(ok, 100); });
    }
    for (const name of Object.keys(EXIT_CODES)) process.off(name, interrupt);
    if (code) process.exit(code);
  }
}
