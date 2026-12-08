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
  'sexting', 'sexcam', 'camgirl', 'camsex', 'nudes', 'escort', 'prostitute',
  // hateful language and harassment
  'nigger', 'nigga', 'faggot', 'fags', 'retard', 'tranny', 'kike', 'spic',
  'chink', 'wetback', 'coon', 'gook', 'raghead', 'towelhead', 'cunt',
  'subhuman', 'vermin', 'mongoloid', 'trannie', 'shemale',
  // threats / encouragement of harm
  'kys', 'kms', 'doxx', 'dox', 'swatting', 'grooming',
];

const SEVERE_PHRASES = [
  ['kill', 'yourself'],
  ['kill', 'yourselves'],
  ['go', 'die'],
  ['go', 'kill', 'yourself'],
  ['i', 'will', 'kill', 'you'],
  ['i', 'will', 'hurt', 'you'],
  ['i', 'will', 'find', 'you'],
  ['you', 'deserve', 'to', 'die'],
  ['you', 'should', 'die'],
  ['hope', 'you', 'die'],
  ['watch', 'your', 'back'],
  ['i', 'know', 'where', 'you', 'live'],
];

const MILD_WORDS = [
  'fuck', 'motherfuck', 'shit', 'bullshit', 'bitch', 'bastard', 'ass',
  'asses', 'asshole', 'arse', 'arsehole', 'dick', 'crap', 'damn', 'dammit',
  'piss', 'pissed', 'slut', 'whore', 'douche', 'douchebag', 'bollocks',
  'bugger', 'wanker', 'twat', 'prick', 'dickhead', 'shithead', 'fuckface',
  'jackass', 'moron', 'idiot', 'stupid',
];

/* Spam signals. Ads are scored rather than banned on a single word, so a story
   that merely mentions money or followers still gets published. A promotional
   link plus an ad phrase, two links, two strong ad phrases or a cluster of
   weaker signals together are treated as spam. */
const HARD_SPAM_PHRASES = [
  'buy now', 'buy followers', 'free followers', 'free crypto',
  'crypto giveaway', 'make money fast', 'earn money online',
  'guaranteed income', 'double your money', 'claim your prize',
  'you have won', 'hot singles', 'link in bio', 'follow for follow',
  'sub4sub', 'follow4follow', 'telegram channel', 'casino bonus',
  'adult content', 'viagra', 'cialis',
];

const SPAM_PHRASES = [
  'click here', 'dm me', 'direct message me', 'check out my page',
  'check out my profile', 'check my page', 'check my profile',
  'visit my page', 'visit my profile', 'subscribe to my channel',
  'like and subscribe', 'limited offer', 'promo code', 'discount code',
  'use code', 'whatsapp me', 'join my group', 'investment opportunity',
  'betting tips', 'meet singles', 'loan approved', 'free giveaway',
  'passive income', 'get rich quick', 'quit your job', 'sign up now',
  'order now', 'shop now', 'link below', 'link in comments', 'cash app',
  'sex chat', 'hookup tonight', 'weight loss', 'diet pill',
  'male enhancement', 'make money', 'earn money',
];

const SOFT_SPAM_PHRASES = [
  'follow me', 'message me', 'check out my', 'subscribe to my',
  'work from home', 'dm for', 'promo', 'giveaway', 'collab',
  'no strings attached', 'single in your area', 'click the link',
];

const SPAM_WORDS = [
  'viagra', 'cialis', 'casino', 'betting', 'airdrop', 'giveaway',
  'follower', 'followers', 'subscriber', 'subscribers', 'sponsorship',
  'promo', 'coupon', 'forex', 'airdrop',
];

const SPAM_LINK = /https?:\/\/|www\./gi;
const SPAM_CONTACT = /\b(?:t\.me|wa\.me|telegram\.me|discord\.gg|linktr\.ee|bit\.ly|cash\.app|paypal\.me)\b/gi;
const FLOODED_LETTERS = /([a-z])\1{7,}/gi;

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

/* Count how many times a phrase appears, allowing the same leetspeak and
   suffix folding as the swear matcher. */
function phraseCount(tokens, phrase) {
  const target = canonical(phrase).split(' ').filter(Boolean);
  if (!target.length || tokens.length < target.length) return 0;

  let count = 0;
  for (let i = 0; i <= tokens.length - target.length; i += 1) {
    if (target.every((word, offset) => tokenMatches(tokens[i + offset], word))) {
      count += 1;
    }
  }
  return count;
}

/**
 * Spot advertising and link-spam drafts without punishing a story that merely
 * mentions money, followers or a single reference link.
 */
function findSpam(title, body, surface) {
  const raw = String(title == null ? '' : title) + '\n' + String(body == null ? '' : body);
  const tokens = canonical(raw).split(' ').filter(Boolean);
  const links =
    (raw.match(SPAM_LINK) || []).length + (raw.match(SPAM_CONTACT) || []).length;

  const hard = HARD_SPAM_PHRASES.filter((phrase) => phraseCount(tokens, phrase) > 0);

  let strong = 0;
  SPAM_PHRASES.forEach((phrase) => {
    strong += Math.min(phraseCount(tokens, phrase), 2);
  });

  let soft = 0;
  SOFT_SPAM_PHRASES.forEach((phrase) => {
    soft += Math.min(phraseCount(tokens, phrase), 2);
  });

  const words = new Set();
  tokens.forEach((token) => {
    SPAM_WORDS.forEach((word) => {
      if (tokenMatches(token, word)) words.add(word);
    });
  });

  const flooded = (raw.match(FLOODED_LETTERS) || []).length;
  const reasons = [];

  if (hard.length) reasons.push('advertising phrases');
  if (links >= 2) reasons.push('multiple promotional links');
  if (links >= 1 && (strong >= 1 || soft >= 2 || words.size >= 2)) {
    reasons.push('links beside promotional wording');
  }
  if (strong >= 2) reasons.push('advertising phrases');
  if (strong >= 1 && words.size >= 2) reasons.push('promotional wording');
  if (soft >= 3) reasons.push('repeated promotion');
  if (words.size >= 4) reasons.push('promotional word cluster');
  if (flooded >= 3) reasons.push('flooded text');

  // A bio may link to a portfolio, shop or social profiles, so it gets a
  // looser link rule while still refusing unmistakable ad copy.
  const blocked =
    surface === 'bio'
      ? hard.length > 0 || strong >= 3 || words.size >= 4
      : reasons.length > 0;

  return {
    blocked,
    links,
    hard,
    strong,
    soft,
    words: Array.from(words),
    flooded,
    reasons,
  };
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
 * @param {{ title?: string, body?: string, surface?: 'post'|'bio' }} draft
 * @returns {{
 *   blocked: boolean,
 *   changed: boolean,
 *   mildCount: number,
 *   severe: string[],
 *   severeFields: string[],
 *   spamBlocked: boolean,
 *   spamReasons: string[],
 *   cleanTitle: string,
 *   cleanBody: string
 * }}
 */
export function reviewContent(draft) {
  const source = draft || {};
  const title = String(source.title == null ? '' : source.title);
  const body = String(source.body == null ? '' : source.body);
  const surface = source.surface === 'bio' ? 'bio' : 'post';

  const severeTitle = findSevere(title);
  const severeBody = findSevere(body);
  const severeFields = [];
  if (severeTitle.length) severeFields.push('title');
  if (severeBody.length) severeFields.push('body');

  const mildCount = findMild(title) + findMild(body);
  const spam = findSpam(title, body, surface);

  return {
    blocked: severeFields.length > 0 || spam.blocked,
    changed: mildCount > 0,
    mildCount,
    severe: Array.from(new Set([].concat(severeTitle, severeBody))),
    severeFields,
    spamBlocked: spam.blocked,
    spamReasons: spam.reasons,
    cleanTitle: soften(title),
    cleanBody: soften(body),
  };
}

/** A short, human message for the compose form. */
export function reviewMessage(result) {
  if (!result) return 'Inkwell is reading along.';
  if (result.blocked) {
    if (result.severeFields.length) {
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
    return (
      'Inkwell thinks this reads like spam: promotional links or repeated ad ' +
      'phrases. Storyforge is for stories, not advertisements — please remove ' +
      'the promotion and try again.'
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
  return 'No swearing, slurs, explicit content or spam found. You are good to publish.';
}
