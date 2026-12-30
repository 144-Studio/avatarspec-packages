// Where each package's art came from: the `origin` member of avatar.json. Experimental.
// steps: oldest first. In a step, null means "not recorded": we looked and found nothing. Never guess here.
// The evidence is in LICENCES.md at the root and in the packages' own LICENCES.md files.

import { checkOrigin } from './text.mjs';

const CC0 = { license: 'CC0-1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' };
export const OURS = { name: 'Avatar Spec contributors', url: 'https://avatarspec.org' };
const DICEBEAR = 'DiceBear';

const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
// Plain words for the marks and movements a remix adds. A new one needs a word here.
const MARK = { question: 'a question mark', bang: 'an exclamation mark', dots: 'three dots', cross: 'a cross', zzz: 'zzz' };
const MOVE = { blink: 'blinking', talk: 'talking' };
const word = (words, key) => { if (!Object.hasOwn(words, key)) throw new Error(`no plain word for "${key}" in tools/origin/origin.mjs`); return words[key]; };

/** Every animation in a definition, by where it sits. */
function timelines(node, where = '', out = new Map()) {
  if (!node || typeof node !== 'object') return out;
  for (const [k, v] of Object.entries(node)) {
    if (k === 'animations' && Array.isArray(v)) v.forEach((a, i) => out.set(`${where}/${i}`, a));
    else timelines(v, `${where}/${k}`, out);
  }
  return out;
}

/**
 * What our remix changes in a DiceBear style, read from the two definitions. A movement counts only if a state or mood
 * switches it on. `moved` says that a blend mode or an opacity was moved to the group around it (SPEC.md §7.3 rule (e)).
 */
export function remixChanges(upstream, remix, expressions, initial, moved) {
  const used = (name) => Object.values(expressions).some((e) => e[`${name}Animation`] === true);
  const before = timelines(upstream), after = timelines(remix), added = new Set(), retimed = new Set();
  for (const [where, a] of after) {
    if (!before.has(where)) { if (used(a.name)) added.add(a.name); }
    else if (JSON.stringify(before.get(where)) !== JSON.stringify(a)) retimed.add(a.name);
  }
  for (const name of added) retimed.delete(name);
  const marks = upstream.components?.mark ? [] : Object.keys(remix.components?.mark?.variants ?? {});
  const moves = (names) => list([...names].sort().map((n) => word(MOVE, n)));
  return [
    marks.length && `Added small marks that show a state: ${list(marks.map((m) => word(MARK, m)))}.`,
    added.size && `Added movement for ${moves(added)}.`,
    retimed.size && `Changed the timing of the style\'s own ${moves(retimed)}.`,
    initial && 'Made the letter match the first one in the name.',
    moved && 'Changed how the eyes and the letter blend with the background, so that Firefox shows their colors too.',
    `Chose which of the style's expressions each state and mood uses. ${initial ? 'Apart from the letter, the' : 'The'} idle face looks the same as DiceBear's${moved ? ' does in Chrome' : ''}.`,
  ].filter(Boolean).join(' ');
}

/** The origin of a DiceBear package. The style's own credits name an earlier artist, or DiceBear itself. */
export function dicebearOrigin(upstream, remix, page, expressions, initial, moved) {
  const { creator, source, license } = upstream.meta;
  if (license.name !== 'CC0 1.0') throw new Error(`the style's licence is ${license.name}`);
  const dicebear = { by: [{ name: DICEBEAR, url: 'https://www.dicebear.com' }], title: source.name, url: page, ...CC0 };
  const steps = creator.name === DICEBEAR ? [dicebear]
    : [{ by: [{ name: creator.name, url: creator.url }], title: source.name, url: source.url, ...CC0 }, { ...dicebear, changes: null }];
  return { steps: [...steps, { by: [OURS], ...CC0, changes: remixChanges(upstream, remix, expressions, initial, moved) }] };
}

const blockBuddy = {
  steps: [{ by: [{ name: '144 Studio' }], title: 'Block Buddies', url: 'https://blockbuddies.io/', ...CC0 }],
  note: 'The pictures are exact copies of the published ones. The talking mouths were added. The license does not cover the Block Buddies names and logo; TRADEMARKS.md says how they may be used.',
};

/** The packages that do not come from DiceBear. */
export const ORIGINS = {
  'minimal-l0': {
    steps: [{ by: [OURS], title: 'Disc', ...CC0 }],
    note: 'Drawn by hand, as code, for Avatar Spec.',
  },
  'toon-adventurer': {
    steps: [
      { by: [{ name: 'Kenney', url: 'https://kenney.nl' }], title: 'Toon Characters 1', url: 'https://kenney.nl/assets/toon-characters-1', ...CC0 },
      { by: [OURS], ...CC0, changes: 'Chose Kenney\'s poses for each state and arranged them into movements, then cut still pictures and loops from them. The character was not redrawn.' },
    ],
  },
  'polybot-l3': {
    steps: [
      { by: [{ name: 'Polygonal Mind', url: 'https://www.polygonalmind.com' }], title: 'Polybot, from 100 Avatars R1', url: 'https://github.com/PolygonalMind/initiative-opensource-release', ...CC0 },
      { by: [OURS], ...CC0, changes: 'Made the movements for each state and mood, and rendered still pictures and loops from the model. The model itself is unchanged.' },
    ],
    note: 'Found through the Open Source Avatars registry: https://github.com/ToxSam/open-source-avatars',
  },
  'blockbuddies/gritty-sphinx': blockBuddy,
  'blockbuddies/heavy-kakapo': blockBuddy,
  'blockbuddies/trench-trawler': blockBuddy,
};

const LONGEST = 200;
/** The names that fit, then how many are left out. */
const some = (names, keep, more) => { const left = names.length - keep + more; return left ? `${names.slice(0, keep).join(', ')} and ${left} ${left === 1 ? 'other' : 'others'}` : list(names); };

/** The short author line, for people to read: who made it first, then everyone who adapted it. A long one is cut, but never the first maker. */
export function authorLine(origin) {
  const [makers, ...rest] = checkOrigin(origin).steps.map((s) => [...new Set(s.by.map((b) => b.name))]);
  const later = [...new Set(rest.flat())].filter((n) => !makers.includes(n));
  const lines = [];
  for (let k = later.length; k > 0; k--) lines.push(`${list(makers)}, adapted by ${some(later, k, 0)}`);
  for (let k = makers.length; k > 0; k--) lines.push(some(makers, k, later.length));
  return lines.find((l) => l.length <= LONGEST) ?? lines.at(-1);
}
