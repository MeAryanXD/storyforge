# storyforge.

A small, modern community site for writers and game-ending daydreamers. Four rooms:

- **Poetry**
- **Fan Fiction for Game Endings**
- **Stories of Your Own**
- **Creation Ideas**

Visitors create an account, publish in any room, upvote what they love, comment, and delete their own
posts. **MeAryanXD** is the founder/owner and **pratyaksh0422** is a co-owner; both carry the owner
badge and can moderate any post or comment. Writers earn post-count badges, an optional filter bot keeps drafts
friendly, and every account gets a public profile with a photo, bio, appearance accent and optional
Instagram / LinkedIn links.

The design is plain HTML, CSS and JavaScript — no build step, no npm, no framework.

There are two ways to run it, and they share the same front end:

| | Online (GitHub Pages) | Locally (Python) |
| --- | --- | --- |
| Accounts | Firebase Authentication | `data/users.txt` (scrypt hashes) |
| Stories | Cloud Firestore | `data/*.txt` |
| Profiles | Cloud Firestore (`profiles/`) | derived from posts |
| Email verification | yes | no |
| Needs | a free Firebase project | Python 3 |
| Good for | the real, public site | writing and testing offline |

GitHub Pages can only serve files. It cannot store accounts or stories, and it must never store
passwords. So the hosted site talks to **Firebase** (free Spark plan) instead. The repository
contains no passwords, no user data and no secrets.

---

## Put it online (about 10 minutes)

You need a Google account. Everything below stays inside the free Firebase tier.

### 1. Create a Firebase project

1. Open <https://console.firebase.google.com>.
2. **Add project** → give it a name (for example `storyforge`) → continue.
3. Google Analytics is optional; you can turn it off.
4. Stay on the **Spark (free)** plan.

### 2. Register the web app and copy the config

1. In the project, click the **`</>`** (web) icon, or go to **Project settings → Your apps**.
2. Nickname: `storyforge web`. Do **not** tick Firebase Hosting.
3. Firebase shows a `firebaseConfig` object. Copy it.
4. Open `firebase-config.js` in this folder and replace the placeholders with your values.

```js
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "storyforge-12345.firebaseapp.com",
  projectId: "storyforge-12345",
  storageBucket: "storyforge-12345.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
```

These values are **public by design**. They identify your project; they do not grant access to
anything. The rules in step 4 are what protect the data.

### 3. Turn on sign-in methods

1. **Authentication → Get started**.
2. **Sign-in method → Email/Password → Enable → Save**.

That is the only provider Storyforge uses. Writers sign up with a username, a real email address and
a password. Firebase sends a verification link to that address; the writer can browse and set up
their profile immediately, and publishing unlocks after the address is confirmed. The password is
sent directly to Firebase over HTTPS and is never stored by the site. Google sign-in is intentionally
not offered for now, so there is no Google provider to enable.

### 4. Create the database and publish the rules

1. **Firestore Database → Create database**.
2. Choose **Production mode** (the rules below replace the default).
3. Pick the region closest to your readers.
4. Open the **Rules** tab, delete what is there, and paste the whole of `firestore.rules`
   from this folder. Press **Publish**.

Those rules are the real security boundary. They allow:

- anyone to read stories, comments and public profiles (it is a public community),
- only signed-in users with a verified email (or a legacy internal account) to publish, comment or report,
- the author — or an owner — to edit or permanently delete a post,
- only the voter to add or remove their own single upvote,
- a profile to be written only by its own account, with sane field sizes,
- one account per username, case-insensitively,
- only the owner profiles (`MeAryanXD` and `pratyaksh0422`) to read and resolve the private reports queue.

If you already published older rules, paste the current file again: comments, reports, edits and
permanent deletes add new collections and checks.

### 5. Allow your domains

1. **Authentication → Settings → Authorized domains → Add domain**.
2. Add `<your-username>.github.io` (no `https://`, no path).
3. If you deploy with Firebase Hosting, add `<project>.web.app` and `<project>.firebaseapp.com`.
4. Keep `localhost` in the list for local testing.

Firebase refuses sign-in from domains it does not recognise. This step is easy
to forget and produces an `auth/unauthorized-domain` error.

### 6. Put the folder on GitHub Pages

> **Important:** upload the **contents of the `Community` folder**, not the `Community` folder
> itself. `index.html`, `app.js`, `cloud.js`, `styles.css` and `.github/` must sit at the **root**
> of the repository. If you upload the folder as a subfolder, the root of the site is empty (or
> shows `README.md`) and every button looks dead because the JavaScript never loads.

1. Create a repository (public is fine — there is nothing private in it).
2. Upload the contents of this `Community` folder. `index.html` must be at the top level of
   the branch you publish, or in a folder you can point Pages at.
3. Repository **Settings → Pages**.
4. **Source: Deploy from a branch**, pick `main` and `/ (root)` (or `/docs` if you moved it).
5. Wait for the green check, then open `https://<your-username>.github.io/<repo>/`.

Do **not** open the downloaded `index.html` by double-clicking it. Browsers block ES modules on
`file://`, so the page looks static. It must be served by GitHub Pages (or a local server) over
`http://` or `https://`.

> If you upload the `Community` folder itself as the repository root, the URL is
> `https://<username>.github.io/<repo>/`. If you put the files in a subfolder, open that
> subfolder's URL instead (for example `.../<repo>/Community/`), and move `.github/` to the
> repository root if you want the backup Action to run. All links in the site are relative, so
> either works.

### 7. First post

Open the site, choose **Join**, accept the Terms & Conditions and Privacy Policy, make an account
and write something. You land on your new profile, where you can add a photo, bio and social links.
Reload in another browser: the post is there, because it lives in Firestore, not in the page.

> The first visit is empty — sample stories are only created by the local Python mode.
> A fresh hosted community starts with a clean slate.

### 7b. Launch checklist

Before sharing the address, do these once:

1. **Republish the Firestore rules** if you set them up earlier. Comments, reports, edits and
   permanent deletes added new collections and checks. Paste `firestore.rules` again and press
   **Publish**.
2. **Update the public URL.** `robots.txt`, `sitemap.xml`, the canonical link and the Open Graph
   URLs in `index.html` use `https://storyforge.app/` as a placeholder. Replace it with your real
   address (`https://<username>.github.io/<repo>/` or a custom domain) so search engines and link
   previews point at the right place.
3. **Add the moderation accounts.** Register `MeAryanXD` and `pratyaksh0422`, then give both a
   profile name exactly as written.
4. **Add the backup secret.** In the repository, open **Settings → Secrets and variables → Actions**
   and add `DISCORD_WEBHOOK_URL`. Never paste the webhook into a file in the repo.
5. **Check email delivery.** Sign up with a real address, confirm the verification email, and make
   sure publishing unlocks afterwards. If it lands in spam, add your sending domain to Firebase
   Authentication → Templates.

### Owner accounts

Two account names are recognised as owners by their **public profile name**:

| Username | Role | Badge |
| --- | --- | --- |
| `MeAryanXD` | Founder & developer | Gold **Owner & Dev** |
| `pratyaksh0422` | Co-owner | Gold **Owner** |

Both accounts get identical powers:

- permission to edit or remove any post or comment, not only their own,
- the private **Moderation queue** in the sidebar and in Account settings,
- the ability to resolve or dismiss reports,
- the same normal writing, voting and reward features as everyone else.

The Firestore rules recognise owners by reading the public profile name, so the badge and the
delete power stay in sync even if an owner later changes their email address. **Register
`MeAryanXD` immediately after setup.** Usernames are first-come, so if somebody else claims it
first, they become the owner. If that happens, remove the account and its `profiles` /
`usernames` documents in the Firebase console, then register the name yourself. The same applies
to `pratyaksh0422`.

The local Python mode has the same rule: the logged-in username `MeAryanXD` or `pratyaksh0422`
may delete any post.

---

## What members can do

### Public profiles

Every account has a profile at `#/u/<username>` (and `#/me` for your own). A profile shows:

- the profile photo (click any avatar anywhere to open that writer's page),
- bio, join date, post count and total upvotes,
- earned writing badge and progress toward the next one,
- a tier banner across the top once a writing badge is earned,
- optional Instagram and LinkedIn icons,
- share, edit and account-settings buttons when it is your page.

Profiles are editable from **Edit profile**: photo upload, bio (280 characters), social handles and
one of six appearance accents. Photos are cropped square and resized in the browser to a small JPEG
data URL stored in the profile document — no paid Firebase Storage bucket is required.

### Account & security

The settings panel lets a member:

- change their username (old links do not forward — the new name is used everywhere),
- change their **sign-in email** (Firebase emails a confirmation link to the new address first),
- change their password,
- sign out.

The email address is handled by Firebase Authentication and is **never** written to Firestore or
shown on the public profile. New accounts sign in with their email; accounts created before email
signup can still sign in with their username. Publishing is blocked until the email is verified.

> **Upgrading an old account:** accounts created before email signup have an internal
> `<username>@storyforge.app` address that cannot receive mail. Sign in with the username, open
> **Account & security**, enter a real email and the current password, then click **Send confirmation
> link**. Open the link Firebase sends to the new inbox; the address changes only after you confirm it.
> Until that is done, password-reset mail has nowhere to go.

### Badges

Badges are based on how many posts an account has published:

| Posts | Badge |
| --- | --- |
| 10 | **Inkling** |
| 50 | **Storysmith** |
| 100 | **Loremaster** |
| 150+ | **Forge Legend** |

Only the highest earned writing badge is shown next to an author's name, and the **Badge chase**
panel in the sidebar shows the logged-in writer's progress to the next tier. Earning a tier also
unlocks a matching banner at the top of the profile, with its own colour and tagline. Both owners get
a separate gold **Owner** badge, so the people running the community always stand out.
A small `postCount` field is kept on each profile when a post is added or removed, so the badge stays
correct even while the feed is paginated.

### Story pages and comments

Every post now has a real permalink at `#/post/<id>` instead of opening in a modal. The page has the
full writing, author byline, vote button, share button, edit/delete controls for the author (or an
owner) and a threaded conversation underneath.

- Signed-in, verified writers can reply to a post or to another reply.
- Writers can edit or delete their own replies; owners can remove any reply.
- Every post and reply has a **Report** action. Reports are written to a private `reports`
  collection that only the owner accounts can read.
- Owners get a **Moderation queue** in the sidebar and in Account settings, where they can open the
  reported post, resolve the report, dismiss it, or remove the content.
- Inkwell screens comments and edits too, so the same friendly rules apply everywhere.
- The **bell** in the header opens *Your activity*: replies that mention you and everyone who
  upvoted your stories, with links back to the post. Each post page also has an **Activity** button
  that lists its upvoters and repliers using data already loaded on the page.
- New replies write a small `notifyUids` field on the comment. The bell uses that one indexed query,
  capped at 20 comments and cached for five minutes, so checking for activity does not re-read the
  whole feed.

### Mobile and motion

The site is built mobile-first for touch: below 820px a floating bottom bar carries Feed, Shelf,
Write, Activity and Profile. Modals become bottom sheets, buttons get 44px touch targets, the
header drops secondary labels, and `env(safe-area-inset-*)` keeps the bar clear of notches and home
indicators. All motion is transform/opacity based, with staggered cards, smooth modal transitions and
a `prefers-reduced-motion` switch that turns animation off for anyone who asks for it.
The footer signature — **Stay Updated ~MeAryanXD** — is rendered in the display face with an
animated gold-violet-cyan gradient, a softly pulsing live dot and a floating tilde. Below it, a
social row links to Instagram, LinkedIn and the owner's Discord profile (`mearyanxd`).

### Game tags and search

When composing a story a writer can attach an optional game or fandom. The picker has a search box
backed by a curated list of popular games, plus an **Other** option for anything missing, so nobody
has to scroll a long list. The tag is stored on the post as `game`, can be changed later from
**Edit**, and appears as a cyan badge on cards and post pages. Clicking the badge runs a feed search
for that game.

The main search box matches titles, lines, writers, sections and game names. Common short names work
too — searching `gta 5`, `rdr2`, `botw`, `cs2` or `pubg` finds the matching game through a small alias
map in `games.js`.

### Scaling and lazy loading

The feed loads twelve posts at a time with a **Load more** button. Section shelves and profile
shelves fetch only their own posts, and profiles are fetched only for the writers visible on screen.
That keeps Firestore reads low on the free Spark plan. Profile photos made by the new pipeline are
resized to a 160px square JPEG (target under 32 KB of text) instead of the old 200 KB ceiling.

Deleting a story now removes the Firestore document for real, together with its comments, so the
database does not slowly fill with hidden drafts. Deleting a reply removes that comment document
too. Owners also get a **Purge old deleted content** button in the moderation panel to clean up any
documents left behind by the earlier soft-delete version. The community pulse and the author's post
count drop immediately after a delete.

### Inkwell, the filter bot

`moderation.js` is a friendly content screener used by the compose form and the bio editor:

- mild swearing is **softened** (for example `f***`) before the content is saved;
- explicit / NSFW wording, hateful slurs and threats **block** the draft, with a polite message
  asking the writer to rephrase it;
- spam is **blocked**: two or more promotional links, a link next to ad wording, repeated
  `buy now` / `dm me` / `link in bio` copy, promotional word clusters and flooded text all fail
  the check. A single reference link in a normal story still passes, and a bio may keep its
  portfolio or social links;
- the form shows a live Inkwell panel, so the writer sees what will happen before pressing Publish.

This is a client-side helper, not a security boundary. A determined person can still call the
Firebase API directly, and Firestore rules cannot hold a useful banned-word list. If the community
grows and needs hard moderation, add Cloud Functions on the Blaze plan (or moderate from the
Firebase console). The honest limit is documented here on purpose.

### Social links

Instagram and LinkedIn handles are now stored once on the profile instead of being retyped on every
post. The compose form shows a short reminder and a link to the profile editor. Handles are
normalised from `@name`, a plain name or a profile URL, validated, and shown as small clickable
icons beside the author's name on cards, in the post view and on the profile. Leave them blank and
nothing is shown; they are always optional.

### Terms & Conditions and Privacy Policy

The site ships with plain-language legal pages at `#/terms` and `#/privacy`. New accounts must tick
a box confirming they have read both before creating an account.
The pages are templates written for a small fan project, not legal advice; review and adapt them
before running a large or commercial community.

---

## Is this actually private?

The short answer: **yes for passwords, no for stories — and that is the point.**

- Passwords are sent to Firebase Authentication, hashed and stored by Google. They never appear in
  this repository, in Firestore, in JavaScript, or in any `.txt` file. Even you cannot read them in
  the Firebase console.
- An email address is stored only by Firebase Authentication. Firestore holds the public profile,
  not the email.
- The Firestore database is not downloadable from the site. A visitor can read the stories (that is
  what a community is), but cannot list a password table — there isn't one.
- Upvotes are stored by account id, and the rules stop anyone from voting twice or changing
  somebody else's vote.
- Deletion is checked server-side against the post's `authorUid`, plus the owner profile names.
  Hiding the Delete button in JavaScript is not what protects it.
- `firebase-config.js`, `firestore.rules` and `server.py` may be publicly readable. That is normal
  for Firebase web apps and harmless. **Never** put a service account key, a private key, or a
  `.env` file in this folder.

One honest caveat: any signed-in member can call the Firebase API directly with their own account,
outside this UI. The rules still stop them from deleting other people's posts or editing content.
What rules cannot stop is someone posting something unpleasant — that is a moderation problem,
handled in the Firebase console. Inkwell (above) makes the normal UI kind, but it is intentionally
not sold as an anti-abuse guarantee.

### Free tier

The Spark plan includes roughly 1 GiB of storage, 50k document reads and 20k writes per day. For a
small writing community that is a lot of headroom. New profile photos are resized to a 160px square
JPEG (target under 32 KB of text) so a profile document stays well under Firestore's 1 MiB limit. The
feed also loads a page at a time and only fetches the profiles it needs. If the site ever gets busy,
Firebase shows usage in the console before anything is charged.

### Quota guardrails

These are the limits that keep the free plan comfortable:

- **Firebase Storage is off by default.** `storageEnabled = false` in `firebase-config.js`, so profile
  photos are stored as small data URLs inside the Firestore profile document. The Storage bucket is
  not written to at all. Only turn it on if you later move to a paid plan.
- **Photos are capped at 32,000 characters** (about 24 KB of JPEG after base64). A new upload tries
  192px, 160px and 128px squares at decreasing quality until it fits, so detailed camera photos are
  reduced instead of being rejected.
- **The feed loads 12 posts per page.** Pressing **Load more** appends the next page. Author and
  section shelves cap at 200 posts so a single page cannot pull the whole database.
- **Profiles are fetched in batches of ten**, and only for the writers visible on screen. Comments are
  fetched only on a post page, not on the feed.
- **Counters use Firestore aggregation** (`getCountFromServer`), which is far cheaper than reading
  every document to count it. They are cached for two minutes and refresh only the hero and sidebar,
  so they never trigger a second full feed render.
- **Each route paints once.** Route data loads before a single render, and unchanged feed markup is
  skipped, so card entry animations do not replay when you navigate or vote.
- **Section shelves are cached for five minutes.** Switching between All Stories, Poetry, Fan Fiction
  and the other shelves re-uses the shelf you already saw instead of re-reading Firestore. Hovering or
  focusing a tab warms it in the background, and the other shelves are warmed once the page is idle.
  A stale shelf still paints instantly and then revalidates quietly.
- **Scroll positions are remembered per route.** Going back to All Stories returns you where you were
  instead of jumping to the top; newly opened routes start at the top. Publishing a story lands at the
  top of its shelf so the new card is visible.
- **Writes are small.** Votes change one map key plus the cached score. Edits touch only the fields
  that changed, and deleting a story removes its document and comments instead of keeping a hidden
  copy forever.

Rough storage math on Firestore's 1 GiB allowance: 24 KB per profile photo is roughly 40,000 profile
photos, and a 20,000-character story is about 20 KB, so 1 GiB also holds tens of thousands of stories.
Check **Firestore → Usage** and **Storage → Usage** in the Firebase console if you want to watch it.

### Discord backups

The website never contains the backup webhook. `tools/discord-backup.mjs` runs outside the browser
(GitHub Actions or locally), reads the public Firestore collections with the Firebase web API key,
and sends every writer and their posts to Discord as private JSON files.

**Create the webhook (once):**

1. Open your Discord server → **Server Settings → Integrations → Webhooks**.
2. Press **New Webhook**, choose a private channel, and name it `Storyforge backup`.
3. Press **Copy Webhook URL**. Treat this like a password. Anyone with it can post to that channel.

**Add it to GitHub (once):**

1. Open the repository on GitHub.
2. **Settings → Secrets and variables → Actions → New repository secret**.
3. Name: `DISCORD_WEBHOOK_URL`
4. Secret: paste the webhook URL. Press **Add secret**.
5. Optional, only if the script cannot read `firebase-config.js`:
   `FIREBASE_PROJECT_ID` = `story-forge-126e7` and
   `FIREBASE_API_KEY` = the `apiKey` from `firebase-config.js`.

Never put the webhook in `app.js`, `firebase-config.js`, a commit, an issue, or a screenshot. If it
ever leaks, delete the webhook in Discord and create a new one.

The included workflow runs daily at 03:17 UTC and can be triggered by hand from **Actions → Discord
backup → Run workflow**. Tick **test_webhook** on that manual run to send only a tiny test message;
leave it unticked for the real backup. The Action now fails with a clear error if the secret is
missing, so a green run always means a file was delivered. See `tools/README.md` for local runs and
for the troubleshooting table (wrong repository layout, deleted webhook, API-key referrer limits).

> **Why the Firebase API key is not a secret:** `firebase-config.js` is the public client config.
> Google designs web API keys to be visible in every Firebase site; they only identify the project.
> Your data is protected by `firestore.rules`, not by hiding the key. Passwords live only in Firebase
> Authentication and are never sent to this repository.

---

## Run it locally with Python

Useful for design work, or if you prefer keeping everything on your own machine.

```powershell
cd "C:\Intel\Microsoft-UWP-Intel-drivers\su\Aryan; 29446\Community"
python server.py
```

Open <http://localhost:8000>. Stop with `Ctrl+C`. Another port: `python server.py 8080`.

This mode writes human-readable JSON lines into `data/`:

```
data/users.txt        username, salt, scrypt password hash, createdAt
data/poetry.txt       posts for the Poetry room
data/fanfiction.txt   posts for Fan Fiction for Game Endings
data/stories.txt      posts for Stories of Your Own
data/ideas.txt        posts for Creation Ideas
```

The first run seeds six sample posts so the site does not look empty. Delete `data/` to start
fresh; the server recreates it on the next start.

`data/` is listed in `.gitignore` on purpose. It contains real accounts and real writing, and it
should never be committed. Back it up by copying the folder.

`server.py` binds to `127.0.0.1` by default. To reach it from another device on your network:

```powershell
$env:HOST = "0.0.0.0"
python server.py
```

The Python backend has no profile documents, no email verification and no account-security features.
Those require Firebase. Use the online setup for anything beyond local design work.

### Which backend does the page use?

On load, `app.js` asks, in order:

1. Is `firebase-config.js` filled in? → use **Firebase**.
2. Is this page served by `server.py` (does `/api/health` answer)? → use the **local `.txt`** store.
3. Otherwise → **setup mode**: the banner and feed explain what to connect. Nothing is saved to the
   browser, because pretending to save is worse than saying so.

There is no `localStorage` fallback for accounts or posts. Session persistence is handled by
Firebase Authentication itself (an encrypted token in IndexedDB), and by an opaque session token
when you use the Python server.

---

## Files

| File | Job |
| --- | --- |
| `index.html` | Page shell: header, hero, feed, sidebar, post/profile/legal containers, modals |
| `styles.css` | The dark aurora / glass design, post pages, comments, profiles, legal pages, responsive rules |
| `app.js` | Routing, rendering, auth forms, profiles, publishing, voting, comments, reports, search, sorting |
| `games.js` | Curated popular-game list and short-name aliases for the picker and search |
| `moderation.js` | Inkwell: live profanity / NSFW / abuse / spam screening and masking |
| `cloud.js` | Firebase adapter: accounts, profiles, posts, votes, comments, reports, pagination |
| `media.js` | Profile photo resize/compress pipeline and the optional Firebase Storage switch |
| `firebase-config.js` | Your project's public config (you fill this in) |
| `firestore.rules` | The database rules to paste into the Firebase console |
| `storage.rules` | Optional Firebase Storage rules for later avatar uploads |
| `firebase.json` | Optional config for Firebase Hosting deploys |
| `server.py` | Zero-dependency local backend that writes `.txt` files |
| `404.html` | Friendly static not-found page for GitHub Pages |
| `favicon.svg`, `manifest.webmanifest` | App icon and installable web-app metadata |
| `robots.txt`, `sitemap.xml` | Search-engine basics |
| `tools/discord-backup.mjs` | Private backup job that never ships to visitors |
| `.github/workflows/discord-backup.yml` | Daily/on-demand backup schedule |
| `LICENSE` | MIT code licence; writers keep their own work |
| `README.md` | This guide |

The Firebase SDK is loaded from Google's CDN as an ES module, so there is nothing to install and no
build step. GitHub Pages serves the modules correctly over HTTPS.

### Firestore shape

```
posts/{postId}
  section      "poetry" | "fanfiction" | "stories" | "ideas"
  title        string, 3–120 characters
  body         string, 10–20,000 characters
  author       display username at publish time
  authorUid    Firebase uid of the author (used for delete checks)
  game         optional game / fandom tag, at most 60 characters
  instagram    optional legacy handle, at most 30 characters
  linkedin     optional legacy handle, at most 100 characters
  createdAt    server timestamp
  editedAt     optional server timestamp
  deletedAt    legacy marker from the old soft-delete flow (purge removes it)
  votes        { "<uid>": 1, ... }
  score        cached integer vote total

profiles/{uid}
  username       public display name
  usernameLower  lowercase username for uniqueness
  bio            optional string, at most 280 characters
  photo          optional square JPEG data URL or Storage URL, at most 40,000 characters
  instagram      optional handle, at most 30 characters
  linkedin       optional handle, at most 100 characters
  accent         "violet" | "cyan" | "amber" | "rose" | "emerald" | "indigo"
  postCount      cached number of published posts (for badges and pagination)
  createdAt      server timestamp
  updatedAt      server timestamp

usernames/{lowercase-username}
  uid            owner of the name
  username       display username
  createdAt      server timestamp

comments/{commentId}
  postId         the post being discussed
  parentId       optional parent comment for replies
  body           string, 1–2,000 characters
  author         display username
  authorUid      Firebase uid (used for edit/delete checks)
  createdAt      server timestamp
  editedAt       optional server timestamp
  deletedAt      legacy marker from the old soft-delete flow (purge removes it)

reports/{reportId}       (private — only owners can read)
  targetType     "post" | "comment" | "profile"
  targetId       the reported document id
  postId         post to open from the moderation queue
  reason         short reason string
  details        optional explanation, at most 500 characters
  reporter       display username of the reporter
  reporterUid    Firebase uid of the reporter
  status         "open" | "resolved" | "dismissed"
  createdAt      server timestamp
  resolvedAt     optional server timestamp
  resolvedBy     optional owner username
```

The newest feed is queried with `orderBy('createdAt', 'desc')` one page at a time. Author and
section shelves use a single equality filter and sort in the browser, so no composite indexes are
required. Profile documents are fetched in batches of ten (`in` queries) only for the posts on
screen.

---

## Troubleshooting

| What you see | What to do |
| --- | --- |
| The page looks static: buttons do nothing, no posts, no login buttons | The JavaScript never loaded. Open DevTools → **Console** and look for 404s or a CORS error. Upload the **contents** of `Community` to the repo root so `index.html` and `app.js` are side by side, enable **Settings → Pages**, and open the `https://…github.io/…/` URL. Do not double-click the downloaded `index.html` (`file://` blocks modules). |
| GitHub Pages shows `README.md` instead of the site | `index.html` is not at the published root. Move the contents of `Community` to the repository root, or point Pages at the `/Community` folder and open `…/Community/`. |
| Banner says **No database connected** | `firebase-config.js` still has placeholders. Replace them and hard-refresh. |
| `auth/operation-not-allowed` while changing email | Firebase wants the new address confirmed first. Use **Change email** / **Send confirmation link**, then open the link sent to the new inbox. |
| `auth/operation-not-allowed` while signing up or in | Enable **Authentication → Sign-in method → Email/Password**. It is the only provider Storyforge uses. |
| `auth/unauthorized-domain` | Add your Pages / Hosting domain under Authentication → Settings → Authorized domains. |
| `permission-denied` when signing up, posting or saving a profile | Paste the current `firestore.rules` into Firestore → Rules and publish. Older rules reject profile fields and username changes. |
| Verification email never arrives | Check the spam folder, then use **Resend or check** in the banner or Account & security. Firebase can take a minute or two. |
| “Verify your email to publish” | Open the link Firebase sent, then press **I’ve verified**. Browsing and profile editing still work while unverified. |
| `permission-denied` right after verifying | Press **I’ve verified** in the banner (or refresh) so Firestore receives a fresh token. |
| Password reset email never arrives | Use the email address you signed up with. Older username-only accounts need a real email added in Account & security first. |
| Everything is empty after a deploy | That is normal for a new Firestore project. Sign up and post. |
| Old version keeps loading | Hard refresh (`Ctrl+F5`) — GitHub Pages caches files for a few minutes. |
| Username taken, but no account appears | The username table keeps names reserved. Pick another name, or remove the `usernames` document in the console. |
| “That username is already taken, or your rules are out of date” after renaming | Republish `firestore.rules`; the new rules allow releasing and reclaiming names. |

### Password recovery

Password resets use Firebase's `sendPasswordResetEmail` to the address the writer signed up with.
Older accounts created before email signup used an internal address that cannot receive mail; those
writers should sign in with their username, then add a real email under Account & security. If
someone is completely locked out, open **Authentication → Users** in the Firebase console and use the
reset options there.

---

## Optional: Firebase Hosting instead of GitHub Pages

If you install the Firebase CLI (`npm install -g firebase-tools`, which needs Node), this folder
already has a `firebase.json`:

```powershell
firebase login
firebase use --add        # pick your project
firebase deploy --only hosting
```

You still need to add your `web.app` / `firebaseapp.com` domain to Authorized domains. GitHub Pages
needs no Node at all, so it remains the simplest route.

### Which should you pick?

- **GitHub Pages** is the easiest fit for this project: static files, no build, no Node, and it is
  already working. You only add the Pages domain to Firebase Auth.
- **Firebase Hosting** is worth it if you want one provider, custom headers, preview channels or a
  custom domain managed by Firebase. It adds a CLI/Node step and is still free on Spark.

Either way, the backend is the same Firebase project.

---

## Small notes

- Usernames: 3–24 characters, letters / numbers / `_` / `-`. Case-insensitive for uniqueness.
- Passwords: at least 8 characters. Firebase never reveals them, not even to you.
- Titles: 3–120 characters. Posts: 10–20,000 characters. Bios: 280 characters.
- Badge tiers: 10 / 50 / 100 / 150+ posts; both owner accounts carry the gold **Owner** badge.
- Social handles are optional and public; leave them blank for no icons.
- Profile photos are resized in the browser to a 160px square JPEG and stored in the profile document by default.
- Comments can be 1–2,000 characters; reports are private to the owners.
- Post links look like `#/post/<id>` and can be shared anywhere.
- Sessions survive reloads via Firebase Authentication; logging out clears them everywhere.
- The design files are independent of the backend: swapping Firebase for another service means
  editing `cloud.js`, not `app.js`.

---

## Licence

The code in this repository is released under the MIT Licence — see `LICENSE`. That covers the
HTML, CSS and JavaScript. **Writers keep ownership of everything they publish**: poems, stories, fan
fiction and ideas remain theirs, and Storyforge only stores and displays them as described in the
Terms & Conditions.
