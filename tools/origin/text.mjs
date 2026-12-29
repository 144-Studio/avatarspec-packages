// The text rules of SPEC.md §7.10, as in schema/0.1/avatar-experimental.json. Every function returns the value or throws.

const HIDDEN = /[\u0000-\u001F\u007F-\u009F\u061C\u200B\u200E\u200F\u2028\u2029\u202A-\u202E\u2060-\u206F\uFEFF\u{E0000}-\u{E007F}]/u;
const SHOWS = /[^\s\u00AD\u115F\u1160\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0F\uFEFF\uFFA0\u0000-\u001F\u007F-\u009F\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}]/u;
const WEB = /^https:\/\/[A-Za-z0-9][A-Za-z0-9.-]*(:[0-9]+)?([/?#][!#-;=?-Z_a-z~]*)?$/;

/** One line of plain text. The message never repeats the text. */
export function line(value, what, max) {
  if (typeof value !== 'string' || [...value].length > max || HIDDEN.test(value) || !SHOWS.test(value)) throw new Error(`${what} is not one line of plain text of at most ${max} characters`);
  return value;
}

/** Plain text that may have new lines. */
export function paragraphs(value, what, max) {
  if (typeof value !== 'string' || [...value].length > max) throw new Error(`${what} is not plain text of at most ${max} characters`);
  line(value.replaceAll('\n', ' '), what, max);
  return value;
}

export function webAddress(value, what) {
  if (typeof value !== 'string' || value.length > 2000 || !WEB.test(value) || !URL.canParse(value)) throw new Error(`${what} is not an https address`);
  return value;
}

export function items(value, what, max, min = 1) {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(`${what} is not a list of ${min} to ${max}`);
  return value;
}

export function tagList(value) {
  for (const t of items(value, 'tags', 20, 0)) if (typeof t !== 'string' || t.length > 40 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t)) throw new Error('tags has a tag that is not lowercase words joined by hyphens');
  if (new Set(value).size !== value.length) throw new Error('tags names a tag twice');
  return value;
}

export function hexColor(value, what) {
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`${what} is not a #rrggbb color`);
  return value;
}

/** A short code word, such as a level, a state name or an id. */
export function word(value, what, pattern) {
  if (typeof value !== 'string' || value.length > 200 || !pattern.test(value)) throw new Error(`${what} does not have the right form`);
  return value;
}

/** The whole of `origin`. A member that is left out, or null where null is allowed, passes. */
export function checkOrigin(origin) {
  const maybe = (v, check) => { if (v !== undefined && v !== null) check(v); };
  items(origin?.steps, 'origin.steps', 20).forEach((s, i) => {
    const at = `origin.steps[${i}]`;
    for (const b of items(s?.by, `${at}.by`, 20)) {
      line(b?.name, `a name in ${at}.by`, 200);
      if (b.url !== undefined) webAddress(b.url, `an address in ${at}.by`);
    }
    for (const k of ['title', 'license']) maybe(s[k], (v) => line(v, `${at}.${k}`, 200));
    for (const k of ['url', 'licenseUrl']) maybe(s[k], (v) => webAddress(v, `${at}.${k}`));
    maybe(s.changes, (v) => paragraphs(v, `${at}.changes`, 4000));
  });
  if (origin.note !== undefined) paragraphs(origin.note, 'origin.note', 4000);
  return origin;
}
