// The one change a remix may make to a style's own drawing (SPEC.md §7.3 rules (a) and (e)): move a blend mode or an
// opacity from the groups inside a component to the canvas references that enclose them, so that more browsers draw it
// correctly. undoBlendMove() finds such a move and nothing else; comparePixels() shows that the picture stays the same.
//
// Licence: Apache-2.0.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { launch } from '../../vrm/browser.mjs';

/** The size the pictures are compared at. */
export const PIXELS = 512;

/** A group that does nothing but blend or fade one child: { attributes, child }, or null. */
function layer(e) {
  if (e?.type !== 'element' || e.name !== 'g' || e.children?.length !== 1 || Object.keys(e).length !== 4) return null;
  const [[key, value] = [], ...more] = Object.entries(e.attributes ?? {});
  if (more.length || !(key === 'opacity' || (key === 'style' && /^mix-blend-mode:[a-z-]+$/.test(value)))) return null;
  return { attributes: e.attributes, child: e.children[0] };
}

/**
 * The remix with every such move taken back, and the names of the components it was made in. A move counts only if the
 * component's one variant a seed can choose held nothing but these groups around the same child, now holds that child
 * alone, and the canvas now has one reference for each group, in order, with that group's attribute and nothing else new.
 */
export function undoBlendMove(upstream, remix) {
  const definition = structuredClone(remix), moved = [], canvas = definition.canvas.elements;
  for (const [name, { variants }] of Object.entries(upstream.components)) {
    const own = definition.components[name]?.variants, chosen = Object.keys(variants).filter((v) => variants[v].weight !== 0);
    if (!own || chosen.length !== 1) continue;
    const [v] = chosen, layers = (variants[v].elements ?? []).map(layer);
    if (!layers.length || layers.includes(null) || !layers.every((l) => isDeepStrictEqual(l.child, layers[0].child))) continue;
    if (!isDeepStrictEqual(own[v], { ...variants[v], elements: [layers[0].child] })) continue;
    const refs = upstream.canvas.elements.filter((e) => e.type === 'component' && e.name === name);
    if (refs.length !== 1 || 'style' in (refs[0].attributes ?? {}) || 'opacity' in (refs[0].attributes ?? {})) continue;
    const at = canvas.findIndex((e) => e.type === 'component' && e.name === name);
    const expected = layers.map((l) => ({ ...refs[0], attributes: { ...refs[0].attributes, ...l.attributes } }));
    if (at < 0 || !isDeepStrictEqual(canvas.slice(at, at + layers.length), expected)) continue;
    canvas.splice(at, layers.length, structuredClone(refs[0]));
    own[v] = structuredClone(variants[v]);
    moved.push(name);
  }
  return { definition, moved };
}

/** Runs in the page: how many of these pairs of SVGs are not the same, pixel for pixel. */
async function differing(pairs, size) {
  const pixels = async (svg) => {
    const image = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    image.src = url;
    await image.decode();
    const canvas = new OffscreenCanvas(size, size), context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, size, size);
    URL.revokeObjectURL(url);
    return new Uint32Array(context.getImageData(0, 0, size, size).data.buffer);
  };
  const results = await Promise.all(pairs.map(async (pair) => {
    const [a, b] = await Promise.all(pair.map(pixels));
    return a.some((x) => x !== 0) && a.every((x, i) => x === b[i]);
  }));
  return results.filter((same) => !same).length;
}

/** Compare pairs of SVGs in a browser: { different, browser }. An empty picture counts as different. */
export async function comparePixels(path, temp, pairs) {
  mkdirSync(temp, { recursive: true });
  const profile = mkdtempSync(join(temp, 'pixels-'));
  let browser;
  try {
    browser = await launch(path, profile);
    await browser.open('about:blank', 'true');
    let different = 0;
    for (let i = 0; i < pairs.length; i += 50) different += await browser.evaluate(`(${differing})(${JSON.stringify(pairs.slice(i, i + 50))}, ${PIXELS})`);
    return { different, browser: (await browser.version()).replace(/^Headless/, '').replace('/', ' ') };
  } finally {
    await browser?.close();
    rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  }
}
