// The letter a style draws for a name: `renderer.initial: "name"` (SPEC.md §7.10, experimental).

const LETTER = /(?!\p{Default_Ignorable_Code_Point})[\p{Lu}\p{Ll}\p{Lt}\p{Lo}\p{Nd}]/u;

/** One letter or digit, as a capital, or "-" for a name that has neither. */
export function initialOf(name) {
  const first = String(name ?? '').normalize('NFKC').match(LETTER)?.[0];
  if (!first) return '-';
  // Georgian capitals are for whole words in capitals, and few fonts have them.
  return /\p{Script=Georgian}/u.test(first) ? first : String.fromCodePoint(first.toUpperCase().codePointAt(0));
}

const isInitial = (v) => v !== null && typeof v === 'object' && v.type === 'variable' && v.name === 'initial';

/** Whether a definition draws the initial. */
export const drawsInitial = (definition) => isInitial(definition) || (definition !== null && typeof definition === 'object' && Object.values(definition).some(drawsInitial));

/** A copy of a definition that draws the initial of `name`. DiceBear would take the letter from the seed, which is a hash. */
export const withInitial = (definition, name) => {
  const letter = initialOf(name);
  return JSON.parse(JSON.stringify(definition), (k, v) => (isInitial(v) ? letter : v));
};
