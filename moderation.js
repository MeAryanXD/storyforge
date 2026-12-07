/* ==========================================================================
   Storyforge — Inkwell, the friendly content filter
   --------------------------------------------------------------------------
   A small, dependency-free text screener used by the compose form.

   • Mild swearing is softened (masked) before the post is saved.
   • Explicit / NSFW wording and hateful or threatening language blocks the
     draft with a friendly explanation, so the writer can rephrase it.

   This runs in the browser. It keeps the normal UI kind, but it is not a
   security boundary: a determined person can still call the database API
   directly. See README.md ("The filter bot") for the honest limits.
   ========================================================================== */

const SEVERE_WORDS = [
  // explicit / NSFW
  'porn', 'porno', 'pornography', 'pornographic', 'hentai', 'nsfw', 'xxx',
  'blowjob', 'handjob', 'cum', 'cumming', 'orgy', 'orgasm', 'penis', 'vagina',
  'dildo', 'masturbate', 'masturbation', 'rape', 'raped', 'raping', 'rapist',
  'incest', 'pedophile', 'paedophile', 'pedo', 'loli', 'onlyfans', 'squirt',
  // hateful language and harassment
  'nigger', 'nigga', 'faggot', 'fags', 'retard', 'tranny', 'kike', 'spic',
  'chink', 'wetback', 'coon', 'gook', 'raghead', 'towelhead',
  // threats
  'kys',
];

const SEVERE_PHRASES = [
  ['kill', 'yourself'],
  ['kill', 'yourselves'],
  ['go', 'die'],
];

const MILD_WORDS = [
  'fuck', 'motherfuck', 'shit', 'bullshit', 'bitch', 'bastard', 'ass',
  'asses', 'asshole', 'arse', 'arsehole', 'dick', 'crap', 'damn', 'dammit',
  'piss', 'pissed', 'slut', 'whore', 'douche', 'douchebag', 'bollocks',
  'bugger', 'wanker', 'twat', 'prick',
];

/* --------------------------------------------------------------------------
   Normalisation
   -------------------------------------------------------------------------- */

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Turn text into a comparable form:
 * lowercase, common leetspeak folded, punctuation spaced out, repeated
 * letters squashed. This is what makes "f u c k" and "fuuuck" comparable.
 */
function canonical(text) {
  return String(text == null ? '' : text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[@4]/g, 'a')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/\$/g, 's')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/([a-z0-9])\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const SUFFIX = /^(s|es|ed|d|ing|ings|er|ers|y|ies|ness|tic|tics|in|z|zy|zes|zo)$/;

function tokenMatches(token, word) {
  const target = canonical(word);
  if (!target) return false;
  if (token === target) return true;
  // Only allow suffixes on meaningful stems; this keeps "class" out of "ass".
  if (target.length >= 4 && token.startsWith(target)) {
    return SUFFIX.test(token.slice(target.length));
  }
  return false;
}

function findSevere(text) {
  const tokens = canonical(text).split(' ').filter(Boolean);
  const found = new Set();

  if (!tokens.length) return [];

  tokens.forEach((token) => {
    SEVERE_WORDS.forEach((word) => {
      if (tokenMatches(token, word)) found.add(word);
    });
  });

  SEVERE_PHRASES.forEach((phrase) => {
    for (let i = 0; i <= tokens.length - phrase.length; i += 1) {
      const matches = phrase.every((word, offset) =>
        tokenMatches(tokens[i + offset], word)
      );
      if (matches) found.add(phrase.join(' '));
    }
  });

  return Array.from(found);
}

function findMild(text) {
  const tokens = canonical(text).split(' ').filter(Boolean);
  let count = 0;

  tokens.forEach((token) => {
    if (MILD_WORDS.some((word) => tokenMatches(token, word))) count += 1;
  });

  return count;
}

/* --------------------------------------------------------------------------
   Masking
   -------------------------------------------------------------------------- */

function loosePattern(word) {
  const letters = word
    .split('')
    .map((letter) => escapeRegExp(letter) + '+')
    .join('');
  return letters + '(?:s|es|ed|ing|ings|er|ers|y|ies|ness|tic|tics|in|zy|zes)?';
}

const MILD_RE = new RegExp(
  '\\b(?:' +
    MILD_WORDS.slice()
      .sort((a, b) => b.length - a.length)
      .map(loosePattern)
      .join('|') +
    ')\\b',
  'gi'
);

function maskMatch(match) {
  const first = match.charAt(0);
  return first + '*'.repeat(Math.max(2, match.length - 1));
}

export function soften(text) {
  return String(text == null ? '' : text).replace(MILD_RE, maskMatch);
}

/* --------------------------------------------------------------------------
   Public API
   -------------------------------------------------------------------------- */

/**
 * Review a draft.
 *
 * @param {{ title?: string, body?: string }} draft
 * @returns {{
 *   blocked: boolean,
 *   changed: boolean,
 *   mildCount: number,
 *   severe: string[],
 *   severeFields: string[],
 *   cleanTitle: string,
 *   cleanBody: string
 * }}
 */
export function reviewContent(draft) {
  const source = draft || {};
  const title = String(source.title == null ? '' : source.title);
  const body = String(source.body == null ? '' : source.body);

  const severeTitle = findSevere(title);
  const severeBody = findSevere(body);
  const severeFields = [];
  if (severeTitle.length) severeFields.push('title');
  if (severeBody.length) severeFields.push('body');

  const mildCount = findMild(title) + findMild(body);

  return {
    blocked: severeFields.length > 0,
    changed: mildCount > 0,
    mildCount,
    severe: Array.from(new Set([].concat(severeTitle, severeBody))),
    severeFields,
    cleanTitle: soften(title),
    cleanBody: soften(body),
  };
}

/** A short, human message for the compose form. */
export function reviewMessage(result) {
  if (!result) return 'Inkwell is reading along.';
  if (result.blocked) {
    const where =
      result.severeFields.length === 2
        ? 'title and writing'
        : result.severeFields[0] || 'draft';
    return (
      'Inkwell found explicit, hateful or threatening wording in your ' +
      where +
      '. Storyforge is a friendly space — please rewrite that part.'
    );
  }
  if (result.changed) {
    return (
      'Inkwell will soften ' +
      result.mildCount +
      (result.mildCount === 1 ? ' strong word' : ' strong words') +
      ' when you publish. The rest is welcome.'
    );
  }
  return 'No swearing, slurs or explicit content found. You are good to publish.';
}
