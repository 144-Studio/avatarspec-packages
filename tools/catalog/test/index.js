// node --test tools/catalog/test/
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { FILE, SETTINGS, build, findPackages, text } from '../catalog.mjs';
import { brokenPromises } from '../published.mjs';
import { undoBlendMove } from '../../convert/lib/blend.mjs';
import { initialOf, withInitial } from '../../convert/lib/initial.mjs';
import { SETS, mouthProblem, restIsIdle } from '../../mouth/mouth.mjs';
import { ORIGINS, authorLine, remixChanges } from '../../origin/origin.mjs';
import { line, webAddress } from '../../origin/text.mjs';

const TOOL = join(dirname(fileURLToPath(import.meta.url)), '../catalog.mjs');
const run = (root, ...args) => spawnSync(process.execPath, [TOOL, '--root', root, ...args], { encoding: 'utf8' });

/** A binary glTF file holding only a JSON part. */
function glb(json) {
  let body = Buffer.from(JSON.stringify(json));
  body = Buffer.concat([body, Buffer.alloc((4 - (body.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(20);
  head.write('glTF', 0, 'latin1'); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + body.length, 8); head.writeUInt32LE(body.length, 12); head.write('JSON', 16, 'latin1');
  return Buffer.concat([head, body]);
}
const vowels = (keys) => ({ extensions: { VRMC_vrm: { expressions: { preset: Object.fromEntries(keys.map((k) => [k, { morphTargetBinds: [{}] }])) } } } });
const character = (id, more = {}) => ({ avatarSpec: '0.1', kind: 'instance', id: id.includes(':') ? id : `test:${id}`, name: id, levels: ['L0'], license: { art: 'CC0-1.0', code: 'MIT' }, assets: { L0: { files: { idle: 'idle.png' } } }, ...more });

function repo(t, packages, config = {}) {
  const root = mkdtempSync(join(tmpdir(), 'catalog-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (p, v) => { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), Buffer.isBuffer(v) || typeof v === 'string' ? v : JSON.stringify(v)); };
  write(SETTINGS, { name: 'test', title: 'Test', owner: { name: 'Test' }, ...config });
  // Every file gets a hash, unless the manifest says otherwise.
  for (const [slug, m, files = { 'idle.png': 'x' }] of packages) { write(`${slug}/avatar.json`, { integrity: Object.fromEntries(Object.keys(files).map((f) => [f, 'sha256-x'])), ...m }); for (const [f, v] of Object.entries(files)) write(`${slug}/${f}`, v); }
  return { root, write };
}

test('labels come from the package', (t) => {
  const body = { model: { file: 'm.vrm' }, clips: { 'locomotion.walk': 'walk.vrma' } };
  const { root } = repo(t, [
    ['drawn', character('drawn')],
    ['full', character('full', { body }), { 'idle.png': 'x', 'm.vrm': glb(vowels(['aa', 'ih', 'ou', 'ee', 'oh'])) }],
    ['silent', character('silent', { body: { model: { file: 'm.vrm' } } }), { 'idle.png': 'x', 'm.vrm': glb(vowels(['aa', 'ih'])) }],
  ]);
  const by = Object.fromEntries(build(root).packages.map((p) => [p.slug, [p.format, p.capabilities]]));
  assert.deepEqual(by, { drawn: ['2d', []], full: ['3d', ['talks', 'walks']], silent: ['3d', []] });
});

const faceFile = (set, more = {}) => ({ set, mouths: Object.fromEntries(SETS[set].map((s) => [s, `<path id="${s}"/>`])), ...more });

test('a drawn package talks when its mouth file has every shape', (t) => {
  const made = (mouth, file, name = 'mouth.json') => [character(`m:${name}`, { mouth }), { 'idle.png': 'x', [name]: file }], one = (...a) => repo(t, [['a', ...made(...a)]]).root;
  const mouth = { set: 'shapes-6', file: 'mouth.json' };
  for (const set of Object.keys(SETS)) assert.deepEqual(build(one({ ...mouth, set }, faceFile(set))).packages[0].capabilities, ['talks'], set);
  const { wide, ...five } = faceFile('shapes-6').mouths;
  for (const [why, ...a] of [
    [/every shape/, mouth, { set: 'shapes-6', mouths: five }], [/every shape/, mouth, { set: 'shapes-6', mouths: { ...five, wide: [] } }], [/two shapes the same/, mouth, { set: 'shapes-6', mouths: { ...five, wide: five.open } }],
    [/another set/, mouth, faceFile('shapes-7')], [/not a mouth set/, { ...mouth, set: 'zq' }, faceFile('shapes-6')], [/not a mouth set/, { ...mouth, set: 'constructor' }, faceFile('shapes-6')],
    [/not JSON/, mouth, '<svg/>'], [/no mouths/, mouth, '[]'], [/over 128 KB/, mouth, faceFile('shapes-6', { rest: 'x'.repeat(128_000) })],
    [/unsafe path/, { ...mouth, file: '../mouth.json' }, faceFile('shapes-6')], [/unsafe path/, 'smile', faceFile('shapes-6')], [/unsafe path/, null, faceFile('shapes-6')],
  ]) assert.throws(() => build(one(...a)), why);
});

test('the mouths in this repository are drawn on the idle picture of their package', () => {
  const root = fileURLToPath(new URL('../../..', import.meta.url)), found = [];
  for (const slug of findPackages(root)) {
    const dir = join(root, slug), manifest = JSON.parse(readFileSync(join(dir, 'avatar.json'), 'utf8'));
    if (!manifest.mouth) continue;
    const bytes = readFileSync(join(dir, manifest.mouth.file));
    assert.equal(mouthProblem(manifest.mouth, bytes), null, slug);
    assert.ok(restIsIdle(dir, manifest, JSON.parse(bytes)), slug);
    found.push(slug);
  }
  assert.deepEqual(found, ['blockbuddies/gritty-sphinx', 'blockbuddies/heavy-kakapo', 'blockbuddies/trench-trawler', 'minimal-l0', 'toon-adventurer']);
});

test('a generator is generative, and its card shows its first sample', (t) => {
  const { root } = repo(t, [['gen', character('gen', { kind: 'generator', assets: undefined, renderer: { type: 'dicebear-definition/3', talkFrames: {} } }), {
    'samples/index.json': { avatars: [{ name: 'scout', hash: 'aa', index: 'samples/aa/index.json' }] },
    'samples/aa/index.json': { files: { 'idle.svg': '', 'idle-512.png': '', 'idle-512.webp': '' } },
    'samples/aa/idle.svg': 'x', 'samples/aa/idle-512.png': 'x', 'samples/aa/idle-512.webp': 'x',
  }]]);
  const [p] = build(root).packages;
  assert.deepEqual(p.capabilities, ['generative', 'talks']);
  assert.equal(p.renderer, 'dicebear-definition/3');
  assert.deepEqual(p.preview, { base: 'gen/samples/aa/', seed: 'scout', still: { idle: 'idle-512.png' }, loop: { idle: 'idle-512.webp' } });
});

test('order comes from the settings, then the rest by name', (t) => {
  const { root } = repo(t, [['a', character('z')], ['b', character('b')], ['set/c', character('c')]], { order: ['set/c'] });
  assert.deepEqual(build(root).packages.map((p) => p.slug), ['set/c', 'b', 'a']);
});

test('every problem is reported at once', (t) => {
  const { root } = repo(t, [['a', character('same')], ['b', character('same')], ['c', character('c'), {}]], { order: ['nope'] });
  assert.throws(() => build(root), (e) => /"nope".*not a package/.test(e.message) && /b: has the same id as a/.test(e.message) && /c: names a picture that is missing: idle\.png/.test(e.message));
});

test('--check passes on a fresh list and fails when it is missing or a package changed', (t) => {
  const { root, write } = repo(t, [['a', character('a')]]);
  assert.equal(run(root, '--check').status, 1);
  assert.equal(run(root).status, 0);
  assert.equal(readFileSync(join(root, FILE), 'utf8'), text(build(root)));
  assert.equal(run(root, '--check').status, 0);
  write('a/avatar.json', character('a', { name: 'New name', integrity: { 'idle.png': 'sha256-x' } }));
  const stale = run(root, '--check');
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /out of date/);
});

test('a path that leaves its package is refused', (t) => {
  const up = '../../secret.png', still = (f) => ({ assets: { L0: { files: { idle: f } } } });
  const { root } = repo(t, [
    ['still', character('still', still(up))],
    ['loop', character('loop', { assets: { L0: { files: { idle: 'idle.png' } }, L1: { files: { idle: '/etc/x.webp' } } } })],
    ['model', character('model', { body: { model: { file: '../m.vrm' } } })],
    ['gen', character('gen', { kind: 'generator', assets: undefined }), { 'samples/index.json': { avatars: [{ name: 'x', hash: '../..', index: 'samples/x/index.json' }] } }],
  ]);
  assert.throws(() => build(root), (e) => ['still', 'loop', 'model', 'gen'].every((s) => e.message.includes(`${s}: has an unsafe path`)));
});

test('a link is refused wherever it is', (t) => {
  const { root, write } = repo(t, [['a', character('a')], ['set/b', character('b')]]);
  write('outside.txt', 'private words');
  const target = join(root, 'outside.txt');
  const refused = (at, to = target) => {
    const link = join(root, at);
    rmSync(link, { force: true });
    symlinkSync(to, link);
    assert.throws(() => build(root), (e) => /link, which is not allowed/.test(e.message) && !e.message.includes('private'), at);
    rmSync(link);
  };
  for (const at of ['a/extra.txt', 'a/.hidden', 'set/b/extra.txt', 'set/c', 'd', FILE]) refused(at);
  refused('a/folder', join(root, 'set'));
  refused('a/nowhere', join(root, 'missing'));
  assert.equal(build(root).packages.length, 2);
  refused('a/idle.png');
  write('a/idle.png', 'x');
  for (const slug of ['a', 'set/b']) { refused(`${slug}/avatar.json`, join(root, 'missing')); write(`${slug}/avatar.json`, character(slug, { integrity: { 'idle.png': 'sha256-x' } })); refused(`${slug}/avatar.json`); write(`${slug}/avatar.json`, character(slug, { integrity: { 'idle.png': 'sha256-x' } })); }
});

test('a folder name that is not a plain path is refused', (t) => {
  const { root } = repo(t, [['javascript:x', character('x')], ['a%2e b', character('y')], ['set/c:d', character('z')]]);
  assert.throws(() => build(root), (e) => e.message.match(/has an unsafe path/g)?.length === 3);
});

test('a file without a hash is refused', (t) => {
  const { root } = repo(t, [
    ['none', character('none', { integrity: undefined })],
    ['one', character('one', { integrity: { 'idle.png': 'sha256-x' } }), { 'idle.png': 'x', 'more.svg': 'x' }],
    ['gen', character('gen', { kind: 'generator', assets: undefined, integrity: { 'samples/index.json': 'sha256-x', 'samples/aa/index.json': 'sha256-x' } }), {
      'samples/index.json': { avatars: [{ name: 'x', hash: 'aa', index: 'samples/aa/index.json' }] },
      'samples/aa/index.json': { files: { 'idle.svg': '' } }, 'samples/aa/idle.svg': 'x', 'samples/aa/extra.svg': 'x',
    }],
    ['fine', character('fine', { integrity: { 'idle.png': 'sha256-x' } }), { 'idle.png': 'x', 'README.md': 'x', 'LICENCES.md': 'x', 'checks.json': '{}' }],
  ]);
  assert.throws(() => build(root), (e) => {
    assert.deepEqual(e.message.split('\n').sort(), ['gen: has no hash for samples/aa/extra.svg', 'none: has no hash for idle.png', 'one: has no hash for more.svg']);
    return true;
  });
});

test('members the list does not know are left out', (t) => {
  const { root } = repo(t, [['a', character('a', { creator: { url: 'javascript:x' } })]]);
  assert.equal('creator' in build(root).packages[0], false);
});

test('checked members are copied, and the author comes from the origin', (t) => {
  const origin = { steps: [{ by: [{ name: 'A', url: 'https://example.org' }], license: null }, { by: [{ name: 'B' }], license: 'CC0-1.0', changes: 'One.\nTwo.' }] };
  const { root } = repo(t, [['a', character('a', { version: '1.0.0', summary: 'A face.', tags: ['face', 'two-words'], color: { stage: '#BFE0EF' }, origin })]]);
  const { version, summary, tags, stage, author } = build(root).packages[0];
  assert.deepEqual({ version, summary, tags, stage, author }, { version: '1.0.0', summary: 'A face.', tags: ['face', 'two-words'], stage: '#bfe0ef', author: 'A, adapted by B' });
});

test('text that breaks the rules is refused, and the message does not repeat it', (t) => {
  const by = (name, more = {}) => ({ origin: { steps: [{ by: [{ name, ...more }] }] } }), step = (more) => ({ origin: { steps: [{ by: [{ name: 'A' }], ...more }] } });
  const bad = {
    name: { name: 'zq\u202Ex' }, version: { version: { x: 1 } }, summary: { summary: 'zq'.repeat(61) }, lines: { summary: 'zq\nx' }, empty: { summary: '\u200D ' }, description: { description: 'zq\u0007' },
    tags: { tags: 'zq' }, tag: { tags: ['Zq x'] }, twice: { tags: ['a', 'a'] }, stage: { color: { stage: 'zq' } }, code: { license: { art: 'CC0-1.0', code: 'zq\u2028' } },
    origin: { origin: null }, steps: { origin: { steps: [] } }, nobody: { origin: { steps: [{ by: [] }] } }, by: by('zq\u200B'), mark: by('zq\u2060'), sign: by('zq\u206A'), tagged: by('zq\u{E0041}'), only: { name: '\u{E0100}' }, url: by('A', { url: 'javascript:zq' }), user: by('A', { url: 'https://zq@example.org' }),
    title: step({ title: 'zq\n' }), source: step({ url: 'http://zq.example' }), newline: step({ url: 'https://zq.example/a\nb' }), turned: step({ licenseUrl: 'https://zq.example/\u202Ea' }), quote: step({ url: 'https://zq.example/"' }), bracket: step({ url: 'https://zq.example/[a' }),
    id: { id: 'zq x' }, levels: { levels: ['zq'] }, state: { assets: { L0: { files: { idle: 'idle.png', 'zq\u202E': 'idle.png' } } } }, renderer: { renderer: { type: 'zq zq' } }, ground: { color: { ground: 'zq' } }, small: { display: { minPx: 'zq' } }, changes: step({ changes: 'zq\u2066' }), note: { origin: { steps: [{ by: [{ name: 'A' }] }], note: 'zq\u0000' } },
  };
  const packages = Object.entries(bad).map(([slug, more]) => [slug, character(`id:${slug}`, more)]);
  bad.sample = {};
  packages.push(['sample', character('id:sample', { kind: 'generator', assets: undefined }), {
    'samples/index.json': { avatars: [{ name: 'zq\u{E0041}', hash: 'aa', index: 'samples/aa/index.json' }] }, 'samples/aa/index.json': { files: { 'idle.svg': '' } }, 'samples/aa/idle.svg': 'x',
  }]);
  const { root } = repo(t, packages);
  assert.throws(() => build(root), (e) => {
    assert.deepEqual(e.message.split('\n').map((l) => l.split(':')[0]).sort(), Object.keys(bad).sort());
    assert.doesNotMatch(e.message, /zq/i);
    return true;
  });
  assert.notEqual(run(root).status, 0);
});

test('a history that does not agree with the license is refused', (t) => {
  const made = (own, ...steps) => ({ license: { art: own, code: 'MIT' }, origin: { steps: steps.map((license) => ({ by: [{ name: 'A' }], license })) } });
  const { root } = repo(t, [
    ['differs', character('1', made('CC0-1.0', 'CC-BY-4.0'))], ['credit', character('2', made('CC0-1.0', 'CC-BY-4.0', 'CC0-1.0'))],
    ['unread', character('3', made('CC0-1.0', 'Other', 'CC0-1.0'))], ['own', character('4', { license: { art: 'Other', code: 'MIT' } })],
    ['fine', character('5', made('CC-BY-4.0', 'CC0-1.0', null, 'CC-BY-4.0'))],
  ]);
  assert.throws(() => build(root), (e) => { assert.deepEqual(e.message.split('\n').map((l) => l.split(':')[0]).sort(), ['credit', 'differs', 'own', 'unread']); return true; });
});

test('the author line names the maker first, then everyone who adapted it', () => {
  const by = (...names) => ({ by: names.map((name) => ({ name })) });
  assert.equal(authorLine({ steps: [by('A')] }), 'A');
  assert.equal(authorLine({ steps: [by('A', 'B'), by('C'), by('D'), by('C')] }), 'A and B, adapted by C and D');
  assert.equal(authorLine({ steps: [by('A'), by('A')] }), 'A');
  const long = (c) => c.repeat(90);
  assert.equal(authorLine({ steps: [by(long('A')), by(long('B'), long('C'), 'D')] }), `${long('A')} and 3 others`);
  assert.equal(authorLine({ steps: [by(long('A'), long('B'), 'C'), by('D')] }), `${long('A')}, ${long('B')}, C and 1 other`);
  assert.equal(authorLine({ steps: [by('A'.repeat(200)), by('B')] }), `${'A'.repeat(200)} and 1 other`);
});

test('a remix story lists only what the remix changed', () => {
  const blink = (duration) => ({ animations: [{ name: 'blink', duration }] }), talk = { animations: [{ name: 'talk' }] };
  const up = { components: { eyes: blink(4) } }, mark = { variants: { question: {}, zzz: {} } };
  const remix = { components: { eyes: blink(6), mouth: talk, mark } }, speaking = { talkAnimation: true };
  const story = remixChanges(up, remix, { idle: {}, speaking });
  assert.match(story, /^Added small marks that show a state: a question mark and zzz\. Added movement for talking\. Changed the timing of the style's own blinking\./);
  assert.doesNotMatch(remixChanges(up, remix, { idle: {}, speaking: {} }), /movement/, 'a movement no state switches on');
  assert.doesNotMatch(remixChanges(up, up, { speaking }), /Added|timing/);
  assert.match(remixChanges(up, up, {}, 'name'), /^Made the letter match the first one in the name\..* Apart from the letter, the idle face looks the same as DiceBear's\.$/);
  assert.match(remixChanges(up, up, {}, 'name', true), /so that Firefox shows their colors too\..* the same as DiceBear's does in Chrome\.$/);
});

test('the initial is one letter or digit of the name, or a dash', () => {
  const names = {
    scout: 'S', 'élodie': 'É', 'e\u0301lodie': 'É', 'ßeta': 'S', 'ﬁona': 'F', '7up': '7', 'Ⅳ': 'I', '٣': '٣', 'x\u030Cy': 'X', "'Okina": 'O', 'ʻIolani': 'I', '🚀 Nova': 'N', '<b>': 'B', '&amp;': 'A',
    '李雷': '李', '김민준': '김', '\u1100\u1161': '가', 'дмитрий': 'Д', 'محمد': 'م', '\uFDFA': 'ص', 'ანა': 'ა', '\u{10428}': '\u{10400}',
    '\u202Eada': 'A', '\u200Bada': 'A', '\u3164ada': 'A', '\uD800ada': 'A', '\u0301ada': 'A', '\nada': 'A',
    '': '-', ' ': '-', '🚀': '-', '<&>': '-', '\u3164': '-', '\uD800': '-', '\u0301': '-',
  };
  for (const [name, letter] of Object.entries(names)) assert.equal(initialOf(name), letter, JSON.stringify(name));
  for (const none of [undefined, null]) assert.equal(initialOf(none), '-');
  const value = { type: 'variable', name: 'initial' }, font = { type: 'variable', name: 'fontFamily' };
  assert.deepEqual(withInitial({ a: [{ value }], font }, 'ada'), { a: [{ value: 'A' }], font });
});

test('a package that draws the initial shows it in every sample', () => {
  const root = fileURLToPath(new URL('../../..', import.meta.url)), found = [];
  for (const slug of findPackages(root)) {
    if (JSON.parse(readFileSync(join(root, slug, 'avatar.json'), 'utf8')).renderer?.initial !== 'name') continue;
    found.push(slug);
    const folder = /\/(samples\/.*)\{hash\}/.exec(JSON.parse(readFileSync(join(root, slug, 'avatar.json'), 'utf8')).urls.index)[1];
    for (const { name, hash } of JSON.parse(readFileSync(join(root, slug, folder, 'index.json'), 'utf8')).avatars) {
      const files = JSON.parse(readFileSync(join(root, slug, folder, hash, 'index.json'), 'utf8')).files;
      for (const f of Object.keys(files).filter((f) => f.endsWith('.svg'))) assert.equal(readFileSync(join(root, slug, folder, hash, f), 'utf8').match(/<text[^>]*>([^<]*)</)?.[1], initialOf(name), `${name}/${f}`);
    }
  }
  assert.deepEqual(found, ['initial-face-states']);
});

test('samples in a folder of their own are the ones shown, and need their hashes too', (t) => {
  const files = {
    'samples/0.3.0/index.json': { avatars: [{ name: 'scout', hash: 'aa', index: 'samples/0.3.0/aa/index.json' }] },
    'samples/0.3.0/aa/index.json': { files: { 'idle.svg': '' } }, 'samples/0.3.0/aa/idle.svg': 'x',
  };
  const integrity = { 'samples/0.3.0/index.json': 'sha256-x', 'samples/0.3.0/aa/index.json': 'sha256-x' };
  const gen = (more) => character('gen', { kind: 'generator', assets: undefined, urls: { index: 'https://example.com/packages/gen/samples/0.3.0/{hash}/index.json' }, integrity, ...more });
  assert.equal(build(repo(t, [['gen', gen(), files]]).root).packages[0].preview.base, 'gen/samples/0.3.0/aa/');
  assert.throws(() => build(repo(t, [['gen', gen(), { ...files, 'samples/0.3.0/aa/extra.svg': 'x' }]]).root), /has no hash for samples\/0\.3\.0\/aa\/extra\.svg/);
});

test('a published sample keeps its address and its bytes', () => {
  const tree = (files, promised = ['p']) => ({ files: new Map(Object.entries(files)), promised });
  const before = tree({ 'p/samples/a.svg': '1', 'p/avatar.json': '1', 'q/samples/a.svg': '1' });
  const check = (after, frozen = {}) => brokenPromises(before, tree(after), new Map(Object.entries(frozen)));
  const rest = { 'p/avatar.json': '2', 'q/samples/a.svg': '2' };
  assert.deepEqual(check({ ...rest, 'p/samples/a.svg': '1', 'p/samples/0.3.0/a.svg': '2' }), [], 'new files, and files with no promise');
  assert.match(check({ ...rest, 'p/samples/a.svg': '2' })[0], /changed/);
  assert.match(check({ ...rest, 'p/samples/a.svg': '2' }, { 'p/samples/a.svg': '1' })[0], /changed/, 'a frozen copy does not allow a change');
  assert.match(check(rest)[0], /is gone, and the site has no frozen copy/);
  assert.match(check(rest, { 'p/samples/a.svg': '2' })[0], /not the same/);
  assert.deepEqual(check(rest, { 'p/samples/a.svg': '1' }), []);
  assert.match(check({ ...rest, 'p/samples/a.svg': '1', 'p/samples/old.svg': '2' }, { 'p/samples/old.svg': '1' })[0], /already serves another file/);
  // Taking the promise out of the manifest does not take it back.
  const dropped = (files, frozen = {}) => brokenPromises(before, tree(files, []), new Map(Object.entries(frozen)));
  assert.equal(dropped({ ...rest, 'p/samples/a.svg': '2' }).length, 2);
  assert.match(dropped({ ...rest, 'p/samples/a.svg': '1' }).join(), /^p\/avatar\.json no longer says/, 'even when no sample changed');
  assert.match(dropped(rest).join(), /^p\/samples\/a\.svg is gone, and the site has no frozen copy/);
  assert.deepEqual(dropped(rest, { 'p/samples/a.svg': '1' }), [], 'its old samples are all gone, and frozen');
});

test('a folder named with --spec is the one used, or an error', (t) => {
  const { root } = repo(t, []), spec = mkdtempSync(join(tmpdir(), 'spec-'));
  t.after(() => rmSync(spec, { recursive: true, force: true }));
  mkdirSync(join(spec, 'schema', '0.1'), { recursive: true }); writeFileSync(join(spec, 'schema', '0.1', 'avatar.json'), '{}');
  const lib = new URL('../../convert/lib/spec.mjs', import.meta.url).href;
  const find = (args, env = {}) => spawnSync(process.execPath, ['--input-type=module', '-e', `import { specRoot } from ${JSON.stringify(lib)}; const a = ${JSON.stringify(args)}; console.log(specRoot(a), a.length);`], { encoding: 'utf8', env: { ...process.env, AVATARSPEC_SPEC: '', ...env } });
  assert.equal(find(['x', '--spec', spec]).stdout.trim(), `${spec} 1`);
  assert.equal(find([], { AVATARSPEC_SPEC: spec }).stdout.trim(), `${spec} 0`);
  for (const [args, env] of [[['--spec', root], { AVATARSPEC_SPEC: spec }], [['--spec'], { AVATARSPEC_SPEC: spec }], [[], { AVATARSPEC_SPEC: root }]]) {
    const { status, stderr } = find(args, env);
    assert.equal(status, 2, JSON.stringify(args));
    assert.match(stderr, /no Avatar Spec checkout found/);
  }
});

test('only a blend mode or an opacity may move to the references around it', () => {
  const face = { name: 'face', type: 'component' }, g = (attributes, child = face) => ({ name: 'g', type: 'element', attributes, children: [child] });
  const ref = (more) => ({ name: 'head', type: 'component', attributes: { transform: 'translate(1 2)', ...more } });
  const blend = { style: 'mix-blend-mode:overlay' }, fade = { opacity: '.5' };
  const style = (canvas, elements, more = {}) => ({ canvas: { elements: canvas }, components: { head: { variants: { default: { elements }, alt: { elements: [face], weight: 0 }, ...more } } } });
  const up = style([ref()], [g(blend), g(fade)]), mark = { name: 'mark', type: 'component' };
  const good = style([ref(blend), ref(fade), mark], [face]), undone = undoBlendMove(up, good);
  assert.deepEqual(undone, { definition: style([ref(), mark], [g(blend), g(fade)]), moved: ['head'] });
  assert.deepEqual(good.components.head.variants.default.elements, [face], 'the remix itself is left alone');
  for (const [why, remix, from = up] of [
    ['nothing moved', style([ref()], [g(blend), g(fade)])],
    ['the other order', style([ref(fade), ref(blend)], [face])],
    ['a lost layer', style([ref(blend)], [face])],
    ['another value', style([ref(blend), ref({ opacity: '.6' })], [face])],
    ['something more on a reference', style([ref({ ...blend, id: 'x' }), ref(fade)], [face])],
    ['another child', style([ref(blend), ref(fade)], [{ ...face, name: 'eyes' }])],
    ['another style property', style([ref({ style: 'fill:red' }), ref(fade)], [face]), style([ref()], [g({ style: 'fill:red' }), g(fade)])],
    ['a second variant a seed can choose', style([ref(blend), ref(fade)], [face], { other: { elements: [face] } }), style([ref()], [g(blend), g(fade)], { other: { elements: [face] } })],
  ]) assert.deepEqual(undoBlendMove(from, remix), { definition: remix, moved: [] }, why);
});

test('every package in this repository says where it came from', () => {
  const root = fileURLToPath(new URL('../../..', import.meta.url));
  for (const slug of findPackages(root)) {
    const { origin, license } = JSON.parse(readFileSync(join(root, slug, 'avatar.json'), 'utf8'));
    assert.ok(origin?.steps.length && origin.steps.every((s) => s.by.length && s.by.every((b) => b.name)), slug);
    assert.equal(origin.steps.at(-1).license, license.art, slug);
    if (ORIGINS[slug]) assert.deepEqual(origin, ORIGINS[slug], slug);
  }
});

test('the text rules take other alphabets, joiners, emoji and plain links', () => {
  for (const name of ['Zoë', '王小明', 'علی\u200Cرضا', '👩\u200D🚀 Studio', 'O’Neil & Co.']) assert.equal(line(name, 'x', 200), name);
  for (const url of ['https://example.com', 'https://example.com:8443/a?b#c', 'https://example.com/@name', "https://example.com/a_(b)/~c%20d?e=1&f='g'#h"]) assert.equal(webAddress(url, 'x'), url);
});
