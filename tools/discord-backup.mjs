#!/usr/bin/env node
/* ==========================================================================
   Storyforge — Discord backup
   --------------------------------------------------------------------------
   Sends every writer and their posts to a Discord webhook as a JSON file.
   Runs in GitHub Actions (or locally) — never in the browser — so the webhook
   URL stays a secret and is never shipped to visitors.

   It reads the public Firestore REST API with the Firebase web API key. That
   key is public by design; Firestore rules still decide what can be read. The
   public read rules allow posts, profiles and comments to be exported.

   Usage:
     node tools/discord-backup.mjs --dry-run
     node tools/discord-backup.mjs
     node tools/discord-backup.mjs --project=story-forge-126e7 --api-key=...

   Environment (recommended for CI):
     FIREBASE_PROJECT_ID   default: read from firebase-config.js
     FIREBASE_API_KEY      default: read from firebase-config.js
     DISCORD_WEBHOOK_URL   required to actually send (treat as a secret)

   Never commit the webhook. Locally, put it in .env or your shell only.
   ========================================================================== */

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE_SIZE = 300;
const MAX_FILE_BYTES = 7 * 1024 * 1024;
const MAX_CHUNKS = 10;

function parseArgs(argv) {
  const args = { dryRun: false, test: false, project: '', apiKey: '', out: '' };
  argv.forEach((entry) => {
    if (entry === '--dry-run') args.dryRun = true;
    else if (entry === '--test') args.test = true;
    else if (entry.startsWith('--project=')) args.project = entry.slice(10);
    else if (entry.startsWith('--api-key=')) args.apiKey = entry.slice(10);
    else if (entry.startsWith('--out=')) args.out = entry.slice(6);
  });
  return args;
}

function cleanWebhook(value) {
  return String(value || '')
    .trim()
    .replace(/^DISCORD_WEBHOOK_URL\s*=\s*/i, '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .trim();
}

function isDiscordWebhook(value) {
  // Accept the plain URL Discord copies, plus versioned variants such as
  // /api/v10/webhooks/ that people sometimes paste from the docs.
  return /^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\//.test(value);
}

async function sendTest(webhook) {
  const response = await fetch(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content:
        '**Storyforge backup test** — the webhook secret works. ' +
        'No writer data was sent by this test.',
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(
      'Discord rejected the test message (' + response.status + '). ' +
        detail.slice(0, 300)
    );
  }
}

async function readConfig() {
  try {
    const source = await readFile(path.join(ROOT, 'firebase-config.js'), 'utf8');
    const project = (source.match(/projectId:\s*"([^"]+)"/) || [])[1] || '';
    const apiKey = (source.match(/apiKey:\s*"([^"]+)"/) || [])[1] || '';
    return { project, apiKey };
  } catch (error) {
    return { project: '', apiKey: '' };
  }
}

function decodeValue(value) {
  if (!value || typeof value !== 'object') return null;
  if ('nullValue' in value) return null;
  if ('stringValue' in value) return value.stringValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('timestampValue' in value) return value.timestampValue;
  if ('referenceValue' in value) return value.referenceValue;
  if ('geoPointValue' in value) return value.geoPointValue;
  if ('arrayValue' in value) {
    return (value.arrayValue.values || []).map(decodeValue);
  }
  if ('mapValue' in value) {
    const output = {};
    Object.entries(value.mapValue.fields || {}).forEach(([key, entry]) => {
      output[key] = decodeValue(entry);
    });
    return output;
  }
  return null;
}

function decodeDocument(document) {
  const fields = document.fields || {};
  const output = {};
  Object.entries(fields).forEach(([key, value]) => {
    output[key] = decodeValue(value);
  });
  const segments = String(document.name || '').split('/');
  output.id = segments.pop() || '';
  return output;
}

async function fetchCollection(project, apiKey, collection) {
  const documents = [];
  let pageToken = '';
  for (let page = 0; page < 50; page += 1) {
    const url = new URL(
      'https://firestore.googleapis.com/v1/projects/' +
        encodeURIComponent(project) +
        '/databases/(default)/documents/' +
        encodeURIComponent(collection)
    );
    url.searchParams.set('pageSize', String(PAGE_SIZE));
    url.searchParams.set('key', apiKey);
    if (pageToken) url.searchParams.set('pageToken', pageToken);

    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      const hint =
        response.status === 403
          ? ' Check that the Firebase API key has no HTTP-referrer restriction that blocks GitHub Actions, or set an unrestricted key as the FIREBASE_API_KEY secret.'
          : response.status === 429
            ? ' The Firestore quota was reached. Retry later or reduce how often the workflow runs.'
            : '';
      throw new Error(
        'Firestore ' + collection + ' request failed (' + response.status + '). ' +
          detail.slice(0, 300) + hint
      );
    }
    const payload = await response.json();
    (payload.documents || []).forEach((document) => documents.push(decodeDocument(document)));
    pageToken = payload.nextPageToken || '';
    if (!pageToken) break;
  }
  return documents;
}

function slimPost(post) {
  return {
    id: post.id,
    section: post.section || '',
    title: post.title || '',
    body: post.body || '',
    author: post.author || '',
    authorUid: post.authorUid || '',
    createdAt: post.createdAt || '',
    editedAt: post.editedAt || '',
    deletedAt: post.deletedAt || '',
    score: Number(post.score) || 0,
    votes: post.votes || {},
    instagram: post.instagram || '',
    linkedin: post.linkedin || '',
  };
}

function slimComment(comment) {
  return {
    id: comment.id,
    postId: comment.postId || '',
    parentId: comment.parentId || '',
    author: comment.author || '',
    authorUid: comment.authorUid || '',
    body: comment.body || '',
    createdAt: comment.createdAt || '',
    editedAt: comment.editedAt || '',
    deletedAt: comment.deletedAt || '',
  };
}

function buildWriters(profiles, posts) {
  const postsByUid = new Map();
  const postsByName = new Map();
  posts.forEach((post) => {
    if (post.authorUid) {
      const list = postsByUid.get(post.authorUid) || [];
      list.push(post);
      postsByUid.set(post.authorUid, list);
    }
    const nameKey = String(post.author || '').toLowerCase();
    if (nameKey) {
      const list = postsByName.get(nameKey) || [];
      list.push(post);
      postsByName.set(nameKey, list);
    }
  });

  const seen = new Set();
  const writers = profiles
    .filter((profile) => profile && profile.username)
    .map((profile) => {
      seen.add(profile.id);
      const byUid = postsByUid.get(profile.id) || [];
      const byName = postsByName.get(String(profile.username).toLowerCase()) || [];
      const merged = new Map();
      byUid.concat(byName).forEach((post) => merged.set(post.id, post));
      return {
        uid: profile.id,
        username: profile.username,
        bio: profile.bio || '',
        instagram: profile.instagram || '',
        linkedin: profile.linkedin || '',
        accent: profile.accent || 'violet',
        postCount: Number(profile.postCount) || 0,
        createdAt: profile.createdAt || '',
        posts: Array.from(merged.values())
          .map(slimPost)
          .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
      };
    });

  const orphans = posts.filter(
    (post) => !post.authorUid || !seen.has(post.authorUid)
  );
  if (orphans.length) {
    writers.push({
      uid: '',
      username: '(posts without a matching profile)',
      posts: orphans.map(slimPost),
    });
  }

  return writers.sort((a, b) => b.posts.length - a.posts.length);
}

function chunkWriters(writers) {
  const chunks = [];
  let current = [];
  let bytes = 0;
  const encoder = new TextEncoder();
  writers.forEach((writer) => {
    const size = encoder.encode(JSON.stringify(writer)).length + 64;
    if (current.length && bytes + size > MAX_FILE_BYTES) {
      chunks.push(current);
      current = [];
      bytes = 0;
    }
    current.push(writer);
    bytes += size;
  });
  if (current.length) chunks.push(current);
  return chunks.slice(0, MAX_CHUNKS);
}

async function sendChunk(webhook, chunk, meta, index, total) {
  const payload = {
    generatedAt: meta.generatedAt,
    projectId: meta.projectId,
    chunk: index + 1,
    chunks: total,
    counts: meta.counts,
    writers: chunk,
  };
  const json = JSON.stringify(payload, null, 2);
  const stamp = meta.generatedAt.slice(0, 10);
  const name = 'storyforge-backup-' + stamp + (total > 1 ? '-part' + (index + 1) : '') + '.json';

  const form = new FormData();
  const writerCount = chunk.reduce((total2, writer) => total2 + writer.posts.length, 0);
  form.append(
    'payload_json',
    JSON.stringify({
      content:
        '**Storyforge backup** · ' + stamp +
        '\n' + meta.counts.writers + ' writers · ' + meta.counts.posts + ' posts' +
        (total > 1 ? ' · part ' + (index + 1) + '/' + total : '') +
        '\nThis file contains ' + writerCount + ' posts. Keep it private.',
    })
  );
  form.append('files[0]', new Blob([json], { type: 'application/json' }), name);

  const response = await fetch(webhook, { method: 'POST', body: form });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error('Discord rejected the backup (' + response.status + '). ' + detail.slice(0, 200));
  }
  return { name, bytes: Buffer.byteLength(json) };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const config = await readConfig();
  const project = args.project || process.env.FIREBASE_PROJECT_ID || config.project;
  const apiKey = args.apiKey || process.env.FIREBASE_API_KEY || config.apiKey;
  const webhook = cleanWebhook(process.env.DISCORD_WEBHOOK_URL);
  const testMode = args.test || process.env.TEST_WEBHOOK === 'true';

  if (testMode) {
    if (!webhook) {
      console.error(
        'DISCORD_WEBHOOK_URL is empty. Add it as a GitHub repository secret ' +
          '(Settings → Secrets and variables → Actions) or set it locally.'
      );
      process.exit(1);
    }
    if (!isDiscordWebhook(webhook)) {
      console.error('DISCORD_WEBHOOK_URL does not look like a Discord webhook. Refusing to send.');
      process.exit(1);
    }
    await sendTest(webhook);
    console.log('Test message sent to Discord. No writer data was sent.');
    return;
  }

  if (!project || !apiKey) {
    console.error('Missing Firebase project id or API key. Set FIREBASE_PROJECT_ID and FIREBASE_API_KEY, or fill firebase-config.js.');
    process.exit(1);
  }

  const willWriteFile = Boolean(args.out);
  const willSend = !args.dryRun && !willWriteFile;
  if (willSend) {
    if (!webhook) {
      console.error(
        'DISCORD_WEBHOOK_URL is not set, so the backup would not be delivered. ' +
          'Add it as a repository secret: Settings → Secrets and variables → ' +
          'Actions → New repository secret. Use --dry-run if you only want to test reading Firestore.'
      );
      process.exit(1);
    }
    if (!isDiscordWebhook(webhook)) {
      console.error('DISCORD_WEBHOOK_URL does not look like a Discord webhook. Refusing to send.');
      process.exit(1);
    }
  }

  console.log('Reading Firestore project ' + project + '…');
  const [rawPosts, rawProfiles, rawComments] = await Promise.all([
    fetchCollection(project, apiKey, 'posts'),
    fetchCollection(project, apiKey, 'profiles'),
    fetchCollection(project, apiKey, 'comments'),
  ]);

  const posts = rawPosts.map(slimPost);
  const comments = rawComments.map(slimComment);
  const writers = buildWriters(rawProfiles, posts);
  const generatedAt = new Date().toISOString();
  const counts = {
    writers: rawProfiles.length,
    posts: posts.length,
    comments: comments.length,
    deletedPosts: posts.filter((post) => post.deletedAt).length,
  };

  console.log(
    'Collected ' + counts.writers + ' writers, ' + counts.posts + ' posts, ' +
      counts.comments + ' comments (' + counts.deletedPosts + ' legacy deleted).'
  );

  if (args.out) {
    const { writeFile } = await import('node:fs/promises');
    const payload = { generatedAt, projectId: project, counts, comments, writers };
    await writeFile(args.out, JSON.stringify(payload, null, 2), 'utf8');
    console.log('Wrote local backup to ' + args.out);
    return;
  }

  if (args.dryRun) {
    console.log('Dry run complete. No webhook call was made.');
    writers.slice(0, 10).forEach((writer) => {
      console.log('  @' + writer.username + ' — ' + writer.posts.length + ' posts');
    });
    return;
  }

  // Comments travel in a separate small file so each message stays under the
  // Discord attachment limit even when posts are long.
  const chunks = chunkWriters(writers);
  const meta = { generatedAt, projectId: project, counts };
  for (let index = 0; index < chunks.length; index += 1) {
    const sent = await sendChunk(webhook, chunks[index], meta, index, chunks.length);
    console.log('Sent ' + sent.name + ' (' + Math.round(sent.bytes / 1024) + ' KB).');
    if (index < chunks.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  }

  if (comments.length) {
    const commentJson = JSON.stringify({ generatedAt, projectId: project, comments }, null, 2);
    const form = new FormData();
    form.append('payload_json', JSON.stringify({
      content: '**Storyforge backup** · ' + generatedAt.slice(0, 10) +
        ' · ' + comments.length + ' comments. Keep this private.',
    }));
    form.append('files[0]', new Blob([commentJson], { type: 'application/json' }), 'storyforge-comments-' + generatedAt.slice(0, 10) + '.json');
    const response = await fetch(webhook, { method: 'POST', body: form });
    if (!response.ok) {
      console.warn('Comment backup was rejected (' + response.status + ').');
    } else {
      console.log('Sent comments backup.');
    }
  }

  console.log('Backup finished.');
}

main().catch((error) => {
  console.error('Backup failed: ' + (error && error.message ? error.message : error));
  process.exit(1);
});
