/* ==========================================================================
   Storyforge — Firebase backend
   --------------------------------------------------------------------------
   Runs in the browser on top of Firebase Authentication + Cloud Firestore.
   It is loaded as an ES module, before app.js, and exposes a small adapter on
   window.SFCloudReady. app.js uses that adapter instead of talking to
   Firestore directly, so the UI stays backend-agnostic.

   Accounts: writers sign up with a username, a real email address and a
   password. Firebase Authentication sends a verification link to that address.
   Passwords are sent straight to Firebase over HTTPS, hashed by Google, and
   never touch this site or GitHub. Older accounts created with a synthetic
   <username>@storyforge.app address can still sign in with their username;
   new accounts sign in with their email.

   Data: one document per post in the "posts" collection, one per public
   profile in "profiles", one per comment in "comments", and one per report in
   "reports". Profile photos are small, square JPEG data URLs made in the
   browser and stored in the profile document — no paid Storage bucket is
   needed. media.js can switch to Firebase Storage later without touching the
   UI. Votes and scores are stored on the post so the feed can sort without
   reading every document.

   Quota-friendly: posts are loaded a page at a time, profiles are fetched only
   for the posts/comments on screen, and images are small. If firebase-config.js
   still has placeholders, build() resolves to { ok: false, reason: 'unconfigured' }
   and the site stays in setup mode.
   ========================================================================== */

import { firebaseConfig } from './firebase-config.js';

const SDK_VERSION = '10.12.5';
const SDK_BASE = 'https://www.gstatic.com/firebasejs/' + SDK_VERSION;
const EMAIL_DOMAIN = 'storyforge.app';
const USERNAME_RE = /^[A-Za-z0-9_-]{3,24}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PHOTO_CHARS = 40000;
const ACCENTS = ['violet', 'cyan', 'amber', 'rose', 'emerald', 'indigo'];
const PAGE_SIZE = 12;
const COMMENT_LIMIT = 200;
const REPORT_LIMIT = 200;

/* --------------------------------------------------------------------------
   Small helpers
   -------------------------------------------------------------------------- */

function isConfigured(config) {
  if (!config || typeof config !== 'object') return false;
  const apiKey = String(config.apiKey || '');
  const projectId = String(config.projectId || '');
  const placeholder = /PASTE|YOUR[_-]?PROJECT|YOUR[_-]?APP|YOUR[_-]?SENDER/i;
  return apiKey.length > 20 && !placeholder.test(apiKey) &&
    /^[a-z0-9][a-z0-9-]{3,}$/i.test(projectId) && !placeholder.test(projectId);
}

function emailFor(username) {
  return username.toLowerCase() + '@' + EMAIL_DOMAIN;
}

function usernameOf(user) {
  if (!user) return null;
  if (user.displayName) return user.displayName;
  const email = String(user.email || '');
  const key = email.split('@')[0];
  return key || 'writer';
}

function isSyntheticEmail(email) {
  return String(email || '').toLowerCase().endsWith('@' + EMAIL_DOMAIN);
}

function authMessage(error) {
  const code = (error && error.code) || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'That email already has an account. Log in instead, or use a different address.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-login-credentials':
      return 'Incorrect email or password.';
    case 'auth/weak-password':
      return 'That password is too short. Use at least 8 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a minute, then try again.';
    case 'auth/network-request-failed':
      return 'Could not reach Firebase. Check your internet connection.';
    case 'auth/operation-not-allowed': {
      const detail = String((error && error.message) || '');
      if (/verify the new email/i.test(detail)) {
        return 'Firebase sent a confirmation link to the new address. Open it to finish changing your email.';
      }
      return 'Email/password sign-in is disabled in Firebase. Enable Authentication → Sign-in method → Email/Password, then try again.';
    }
    case 'auth/email-change-needs-verification':
      return 'Firebase sent a confirmation link to the new address. Open it to finish changing your email.';
    case 'auth/invalid-email':
      return 'That email address does not look valid.';
    case 'auth/unauthorized-domain':
      return 'This website address is not authorised in Firebase. Add it under Authentication → Settings → Authorized domains.';
    case 'auth/requires-recent-login':
      return 'Please confirm your current password and retry.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact the owner.';
    case 'auth/missing-password':
      return 'Please enter your password.';
    default:
      return (error && error.message) || 'The account request failed. Please try again.';
  }
}

function dataMessage(error) {
  const code = (error && error.code) || '';
  if (code === 'permission-denied') {
    return 'The database refused that change. Check that firestore.rules matches the README.';
  }
  if (code === 'unavailable' || code === 'failed-precondition') {
    return 'Could not reach the database. Check your connection and your Firebase setup.';
  }
  if (code === 'unauthenticated') {
    return 'Your session expired. Please log in again.';
  }
  return (error && error.message) || 'The database request failed.';
}

/* --------------------------------------------------------------------------
   Adapter
   -------------------------------------------------------------------------- */

function build() {
  if (!isConfigured(firebaseConfig)) {
    return Promise.resolve({ ok: false, reason: 'unconfigured' });
  }

  return (async () => {
    try {
      const [appSdk, authSdk, dbSdk] = await Promise.all([
        import(SDK_BASE + '/firebase-app.js'),
        import(SDK_BASE + '/firebase-auth.js'),
        import(SDK_BASE + '/firebase-firestore.js'),
      ]);

      const app = appSdk.initializeApp(firebaseConfig);
      const auth = authSdk.getAuth(app);
      const db = dbSdk.getFirestore(app);

      let currentUser = null;
      let currentProfile = null;
      let profileToken = 0;
      let settled = false;
      const listeners = new Set();
      let settle;
      const ready = new Promise((resolve) => {
        settle = resolve;
      });

      function toIso(value) {
        if (!value) return '';
        if (typeof value === 'string') return value;
        if (typeof value.toDate === 'function') return value.toDate().toISOString();
        if (value instanceof Date) return value.toISOString();
        return '';
      }

      function packProfile(id, data) {
        const record = data || {};
        const username = String(record.username || 'writer');
        return {
          uid: id,
          username,
          usernameLower: String(record.usernameLower || username.toLowerCase()),
          bio: String(record.bio || ''),
          photo: String(record.photo || ''),
          instagram: String(record.instagram || ''),
          linkedin: String(record.linkedin || ''),
          accent: ACCENTS.indexOf(record.accent) === -1 ? 'violet' : record.accent,
          postCount: Number.isFinite(Number(record.postCount)) ? Number(record.postCount) : 0,
          createdAt: toIso(record.createdAt),
          updatedAt: toIso(record.updatedAt || record.createdAt),
        };
      }

      function scoreOfVotes(votes) {
        return Object.keys(votes || {}).reduce((total, key) => total + Number(votes[key] || 0), 0);
      }

      function packPost(id, data) {
        const votes = data.votes && typeof data.votes === 'object' ? data.votes : {};
        const score = Number.isFinite(Number(data.score)) ? Number(data.score) : scoreOfVotes(votes);
        return {
          id,
          section: data.section,
          title: data.title,
          body: data.body,
          author: data.author,
          authorUid: data.authorUid,
          game: String(data.game || ''),
          instagram: data.instagram || '',
          linkedin: data.linkedin || '',
          createdAt: toIso(data.createdAt),
          editedAt: toIso(data.editedAt),
          deletedAt: toIso(data.deletedAt),
          score,
          votes,
          myVote: currentUser && votes[currentUser.uid] ? 1 : 0,
        };
      }

      function packComment(id, data) {
        return {
          id,
          postId: String(data.postId || ''),
          parentId: data.parentId == null ? '' : String(data.parentId),
          author: String(data.author || 'writer'),
          authorUid: String(data.authorUid || ''),
          body: String(data.body || ''),
          createdAt: toIso(data.createdAt),
          editedAt: toIso(data.editedAt),
          deletedAt: toIso(data.deletedAt),
        };
      }

      function packReport(id, data) {
        return {
          id,
          targetType: String(data.targetType || 'post'),
          targetId: String(data.targetId || ''),
          postId: String(data.postId || ''),
          reason: String(data.reason || ''),
          details: String(data.details || ''),
          reporter: String(data.reporter || 'writer'),
          reporterUid: String(data.reporterUid || ''),
          status: String(data.status || 'open'),
          createdAt: toIso(data.createdAt),
          resolvedAt: toIso(data.resolvedAt),
          resolvedBy: String(data.resolvedBy || ''),
        };
      }

      function toUser() {
        if (!currentUser) return null;
        const profile = currentProfile;
        return {
          username: (profile && profile.username) || usernameOf(currentUser),
          uid: currentUser.uid,
          email: currentUser.email || '',
          recoveryEmail: currentUser.email && !isSyntheticEmail(currentUser.email)
            ? currentUser.email
            : '',
          emailVerified: Boolean(currentUser.emailVerified),
          needsVerification: Boolean(currentUser.email) &&
            !isSyntheticEmail(currentUser.email) &&
            !currentUser.emailVerified,
          hasPassword: currentUser.providerData.some((entry) => entry.providerId === 'password'),
          providers: currentUser.providerData.map((entry) => entry.providerId),
          profile,
        };
      }

      function notify() {
        const user = toUser();
        listeners.forEach((callback) => {
          try {
            callback(user);
          } catch (error) {
            /* a listener should never break the adapter */
          }
        });
      }

      async function readProfile(uid) {
        const snapshot = await dbSdk.getDoc(dbSdk.doc(db, 'profiles', uid));
        return snapshot.exists() ? packProfile(snapshot.id, snapshot.data()) : null;
      }

      function applyProfile(profile) {
        profileToken += 1;
        currentProfile = profile;
        notify();
      }

      authSdk.onAuthStateChanged(auth, (user) => {
        const token = ++profileToken;
        currentUser = user;

        if (!user) {
          currentProfile = null;
          if (!settled) {
            settled = true;
            settle();
          }
          notify();
          return;
        }

        readProfile(user.uid)
          .then((profile) => {
            if (token !== profileToken || !currentUser || currentUser.uid !== user.uid) return;
            currentProfile = profile;
            if (!settled) {
              settled = true;
              settle();
            }
            notify();
          })
          .catch(() => {
            if (token !== profileToken) return;
            if (!settled) {
              settled = true;
              settle();
            }
            notify();
          });
      });

      async function reauthenticateWithPassword(password) {
        const email = currentUser && currentUser.email;
        if (!email) throw new Error('Please sign in again.');
        const credential = authSdk.EmailAuthProvider.credential(email, String(password || ''));
        await authSdk.reauthenticateWithCredential(currentUser, credential);
      }

      async function readProfileByName(name) {
        const key = String(name || '').trim().toLowerCase();
        if (!key) return null;
        const claim = await dbSdk.getDoc(dbSdk.doc(db, 'usernames', key));
        if (claim.exists()) {
          const uid = claim.data().uid;
          if (uid) {
            const profile = await readProfile(uid);
            if (profile) return profile;
          }
        }
        const snapshot = await dbSdk.getDocs(
          dbSdk.query(
            dbSdk.collection(db, 'profiles'),
            dbSdk.where('usernameLower', '==', key),
            dbSdk.limit(1)
          )
        );
        return snapshot.empty ? null : packProfile(snapshot.docs[0].id, snapshot.docs[0].data());
      }

      async function adjustPostCount(uid, delta) {
        if (!uid) return;
        try {
          await dbSdk.updateDoc(dbSdk.doc(db, 'profiles', uid), {
            postCount: dbSdk.increment(delta),
          });
          if (currentProfile && currentProfile.uid === uid) {
            currentProfile = {
              ...currentProfile,
              postCount: Math.max(0, Number(currentProfile.postCount || 0) + delta),
            };
          }
        } catch (error) {
          /* A count is cosmetic; never fail a post because of it. */
        }
      }

      const api = {
        ok: true,
        ready,
        projectId: firebaseConfig.projectId,
        pageSize: PAGE_SIZE,

        user() {
          return toUser();
        },

        onChange(callback) {
          listeners.add(callback);
          return () => listeners.delete(callback);
        },

        async signup(username, email, password) {
          const clean = String(username || '').trim();
          const cleanEmail = String(email || '').trim().toLowerCase();
          if (!USERNAME_RE.test(clean)) {
            throw new Error('Username must be 3-24 characters using letters, numbers, _ or -.');
          }
          if (!EMAIL_RE.test(cleanEmail)) {
            throw new Error('Enter a valid email address so we can send your verification link.');
          }
          if (isSyntheticEmail(cleanEmail)) {
            throw new Error('Please use a real email address, not a Storyforge username address.');
          }
          const key = clean.toLowerCase();

          // Friendly early check. The rules still enforce uniqueness if two
          // people sign up at the same moment.
          try {
            const existing = await dbSdk.getDoc(dbSdk.doc(db, 'usernames', key));
            if (existing.exists()) {
              throw new Error('That username is already taken. Try another one.');
            }
          } catch (error) {
            if (error && /already taken/.test(error.message || '')) throw error;
            throw new Error(dataMessage(error));
          }

          let credential;
          try {
            credential = await authSdk.createUserWithEmailAndPassword(auth, cleanEmail, password);
            currentUser = credential.user;
          } catch (error) {
            throw new Error(authMessage(error));
          }

          try {
            await authSdk.updateProfile(credential.user, { displayName: clean });
            const batch = dbSdk.writeBatch(db);
            batch.set(dbSdk.doc(db, 'profiles', credential.user.uid), {
              username: clean,
              usernameLower: key,
              postCount: 0,
              createdAt: dbSdk.serverTimestamp(),
              updatedAt: dbSdk.serverTimestamp(),
            });
            batch.set(dbSdk.doc(db, 'usernames', key), {
              uid: credential.user.uid,
              username: clean,
              createdAt: dbSdk.serverTimestamp(),
            });
            await batch.commit();
          } catch (error) {
            // Do not leave a half-created account behind if the claim failed.
            try {
              await authSdk.deleteUser(credential.user);
            } catch (cleanupError) {
              /* ignore: the account can still log in, just without a profile */
            }
            if (error && error.code === 'permission-denied') {
              throw new Error('That username is already taken. Try another one.');
            }
            throw new Error(dataMessage(error));
          }

          // Send the verification link after the profile exists. If the mail
          // service is temporarily unavailable, the account still works and
          // the user can resend the link from the banner or settings.
          try {
            await authSdk.sendEmailVerification(credential.user);
          } catch (error) {
            /* the resend action handles this later */
          }

          currentProfile = await readProfile(credential.user.uid);
          profileToken += 1;
          notify();
          return toUser();
        },

        async login(identifier, password) {
          const clean = String(identifier || '').trim();
          // New accounts sign in with their real email. Older accounts created
          // before email signup still work by typing their username.
          const email = clean.indexOf('@') !== -1
            ? clean.toLowerCase()
            : (USERNAME_RE.test(clean) ? emailFor(clean.toLowerCase()) : '');
          if (!email || !EMAIL_RE.test(email)) {
            throw new Error('Enter the email address you signed up with.');
          }
          try {
            const credential = await authSdk.signInWithEmailAndPassword(auth, email, password);
            currentUser = credential.user;
            const profile = await readProfile(credential.user.uid);
            profileToken += 1;
            currentProfile = profile;
            notify();
            return toUser();
          } catch (error) {
            throw new Error(authMessage(error));
          }
        },

        async logout() {
          try {
            await authSdk.signOut(auth);
            currentUser = null;
            currentProfile = null;
            profileToken += 1;
          } catch (error) {
            throw new Error(authMessage(error));
          }
        },

        async sendVerification() {
          if (!currentUser) throw new Error('Please sign in first.');
          if (currentUser.emailVerified) return true;
          try {
            await authSdk.sendEmailVerification(currentUser);
            return true;
          } catch (error) {
            throw new Error(authMessage(error));
          }
        },

        async refreshUser() {
          if (!currentUser) return null;
          try {
            await authSdk.reload(currentUser);
            // Force a fresh ID token so Firestore sees email_verified right
            // away instead of waiting for the old token to expire.
            if (currentUser.emailVerified) {
              try {
                await authSdk.getIdToken(currentUser, true);
              } catch (tokenError) {
                /* the next request will refresh it */
              }
            }
          } catch (error) {
            throw new Error(authMessage(error));
          }
          notify();
          return toUser();
        },

        /* ---- profiles -------------------------------------------------- */

        async getProfile(uid) {
          if (!uid) return null;
          try {
            return await readProfile(uid);
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async getProfileByName(name) {
          try {
            return await readProfileByName(name);
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        /**
         * Fetch only the profiles needed for the posts on screen. Firestore
         * caps an "in" query at 10 values, so requests are chunked. This keeps
         * the free read quota healthy as the community grows.
         */
        async listProfiles(uids) {
          const unique = Array.from(new Set((uids || []).map(String).filter(Boolean)));
          if (!unique.length) return [];
          const chunks = [];
          for (let index = 0; index < unique.length; index += 10) {
            chunks.push(unique.slice(index, index + 10));
          }
          try {
            const groups = await Promise.all(
              chunks.map(async (chunk) => {
                const snapshot = await dbSdk.getDocs(
                  dbSdk.query(
                    dbSdk.collection(db, 'profiles'),
                    dbSdk.where(dbSdk.documentId(), 'in', chunk)
                  )
                );
                return snapshot.docs.map((entry) => packProfile(entry.id, entry.data()));
              })
            );
            return groups.flat();
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async saveProfile(patch) {
          if (!currentUser) throw new Error('Please sign in first.');
          const profile = currentProfile || {};
          const username = String(profile.username || usernameOf(currentUser));
          const key = username.toLowerCase();
          const accent = ACCENTS.indexOf(patch && patch.accent) === -1
            ? (profile.accent || 'violet')
            : patch.accent;

          const record = {
            bio: String(patch && patch.bio != null ? patch.bio : profile.bio || '').slice(0, 280),
            photo: String(patch && patch.photo != null ? patch.photo : profile.photo || ''),
            instagram: String(patch && patch.instagram != null ? patch.instagram : profile.instagram || ''),
            linkedin: String(patch && patch.linkedin != null ? patch.linkedin : profile.linkedin || ''),
            accent,
          };

          if (record.photo && record.photo.length > MAX_PHOTO_CHARS) {
            throw new Error('That profile photo is too large. Please choose a smaller image.');
          }

          try {
            const ref = dbSdk.doc(db, 'profiles', currentUser.uid);
            const snapshot = await dbSdk.getDoc(ref);
            if (!snapshot.exists()) {
              await dbSdk.setDoc(ref, {
                username,
                usernameLower: key,
                postCount: 0,
                ...record,
                createdAt: dbSdk.serverTimestamp(),
                updatedAt: dbSdk.serverTimestamp(),
              });
            } else {
              await dbSdk.updateDoc(ref, {
                ...record,
                username,
                usernameLower: key,
                updatedAt: dbSdk.serverTimestamp(),
              });
            }
            currentProfile = await readProfile(currentUser.uid);
            applyProfile(currentProfile);
            return currentProfile;
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async changeUsername(nextUsername) {
          if (!currentUser) throw new Error('Please sign in first.');
          const clean = String(nextUsername || '').trim();
          if (!USERNAME_RE.test(clean)) {
            throw new Error('Username must be 3-24 characters using letters, numbers, _ or -.');
          }
          if (!currentProfile) throw new Error('Your profile is still loading. Try again in a moment.');

          const oldName = String(currentProfile.username);
          if (oldName.toLowerCase() === clean.toLowerCase() && oldName === clean) {
            return currentProfile;
          }
          const oldKey = String(currentProfile.usernameLower || oldName).toLowerCase();
          const newKey = clean.toLowerCase();

          try {
            if (newKey !== oldKey) {
              const taken = await dbSdk.getDoc(dbSdk.doc(db, 'usernames', newKey));
              if (taken.exists()) {
                throw new Error('That username is already taken. Try another one.');
              }
            }

            const batch = dbSdk.writeBatch(db);
            batch.update(dbSdk.doc(db, 'profiles', currentUser.uid), {
              username: clean,
              usernameLower: newKey,
              updatedAt: dbSdk.serverTimestamp(),
            });
            if (newKey !== oldKey) {
              batch.set(dbSdk.doc(db, 'usernames', newKey), {
                uid: currentUser.uid,
                username: clean,
                createdAt: dbSdk.serverTimestamp(),
              });
              batch.delete(dbSdk.doc(db, 'usernames', oldKey));
            }
            await batch.commit();
          } catch (error) {
            if (error && /already taken/.test(error.message || '')) throw error;
            if (error && error.code === 'permission-denied') {
              throw new Error('That username is already taken, or your rules are out of date. Try another name.');
            }
            throw new Error(dataMessage(error));
          }

          try {
            await authSdk.updateProfile(currentUser, { displayName: clean });
          } catch (error) {
            /* the profile document is authoritative */
          }

          currentProfile = {
            ...currentProfile,
            username: clean,
            usernameLower: newKey,
            updatedAt: new Date().toISOString(),
          };
          applyProfile(currentProfile);
          return currentProfile;
        },

        async changePassword(currentPassword, nextPassword) {
          if (!currentUser) throw new Error('Please sign in first.');
          if (String(nextPassword || '').length < 8) {
            throw new Error('The new password must be at least 8 characters.');
          }
          if (!currentUser.providerData.some((entry) => entry.providerId === 'password')) {
            throw new Error(
              'This account has no Storyforge password. Use “Email me a reset link” to set one.'
            );
          }
          try {
            await reauthenticateWithPassword(currentPassword);
            await authSdk.updatePassword(currentUser, String(nextPassword));
            notify();
            return true;
          } catch (error) {
            throw new Error(authMessage(error));
          }
        },

        async changeEmail(nextEmail, currentPassword) {
          if (!currentUser) throw new Error('Please sign in first.');
          const clean = String(nextEmail || '').trim().toLowerCase();
          if (!EMAIL_RE.test(clean)) throw new Error('Enter a valid email address.');
          if (isSyntheticEmail(clean)) {
            throw new Error('Please use a real email address, not a Storyforge username address.');
          }

          try {
            if (!currentUser.providerData.some((entry) => entry.providerId === 'password')) {
              throw new Error('Please sign in again, then change your email.');
            }
            await reauthenticateWithPassword(currentPassword);
            // Projects with email-enumeration protection refuse a direct
            // updateEmail. verifyBeforeUpdateEmail sends a confirmation link
            // to the new inbox and only switches the address after it is
            // clicked, which is the flow Firebase expects.
            await authSdk.verifyBeforeUpdateEmail(currentUser, clean);
            return clean;
          } catch (error) {
            throw new Error(authMessage(error));
          }
        },

        async sendPasswordReset(email) {
          const clean = String(email || '').trim().toLowerCase();
          if (!EMAIL_RE.test(clean)) throw new Error('Enter the email connected to your account.');
          if (isSyntheticEmail(clean)) {
            throw new Error(
              'That internal Storyforge address cannot receive mail. Sign in with your password, then set a real email in Account settings.'
            );
          }
          try {
            await authSdk.sendPasswordResetEmail(auth, clean);
            return true;
          } catch (error) {
            throw new Error(authMessage(error));
          }
        },

        /* ---- posts ----------------------------------------------------- */

        /**
         * Load one page of posts. Pass an authorUid to fetch that writer's
         * shelf (one equality query, sorted in the browser). Otherwise the
         * newest posts are returned with a cursor for the next page.
         */
        async listPosts(options) {
          const opts = options || {};
          const count = Math.min(Math.max(Number(opts.limit) || PAGE_SIZE, 1), 50);
          try {
            const sorted = (snapshot) => snapshot.docs
              .map((entry) => packPost(entry.id, entry.data()))
              .filter((post) => !post.deletedAt)
              .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

            if (opts.authorUid) {
              // Profile shelves want the whole (capped) shelf. The activity
              // panel only needs the newest few posts, so it asks for a page.
              const cap = opts.activity ? Math.min(Math.max(count, 30), 50) : 200;
              const snapshot = await dbSdk.getDocs(
                dbSdk.query(
                  dbSdk.collection(db, 'posts'),
                  dbSdk.where('authorUid', '==', opts.authorUid),
                  dbSdk.limit(cap)
                )
              );
              return { posts: sorted(snapshot), cursor: null, hasMore: false };
            }

            // A single equality filter avoids needing a composite index while
            // still returning a full section shelf.
            if (opts.section) {
              const snapshot = await dbSdk.getDocs(
                dbSdk.query(
                  dbSdk.collection(db, 'posts'),
                  dbSdk.where('section', '==', String(opts.section)),
                  dbSdk.limit(200)
                )
              );
              return { posts: sorted(snapshot), cursor: null, hasMore: false };
            }

            let request = dbSdk.query(
              dbSdk.collection(db, 'posts'),
              dbSdk.orderBy('createdAt', 'desc')
            );
            if (opts.cursor) request = dbSdk.query(request, dbSdk.startAfter(opts.cursor));
            request = dbSdk.query(request, dbSdk.limit(count));

            const snapshot = await dbSdk.getDocs(request);
            const posts = snapshot.docs
              .map((entry) => packPost(entry.id, entry.data()))
              .filter((post) => !post.deletedAt);
            const last = snapshot.docs[snapshot.docs.length - 1];
            return {
              posts,
              cursor: last ? last.get('createdAt') : null,
              hasMore: snapshot.docs.length === count,
            };
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async getPost(id) {
          if (!id) return null;
          try {
            const snapshot = await dbSdk.getDoc(dbSdk.doc(db, 'posts', id));
            return snapshot.exists() ? packPost(snapshot.id, snapshot.data()) : null;
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async createPost(payload) {
          if (!currentUser) throw new Error('Please sign in first.');
          const author = (currentProfile && currentProfile.username) || usernameOf(currentUser);
          const record = {
            section: String(payload.section || ''),
            title: String(payload.title || '').trim(),
            body: String(payload.body || '').trim(),
            author,
            authorUid: currentUser.uid,
            createdAt: dbSdk.serverTimestamp(),
            votes: {},
            score: 0,
          };

          const game = String(payload.game || '').replace(/\s+/g, ' ').trim().slice(0, 60);
          const instagram = String(payload.instagram || '').trim();
          const linkedin = String(payload.linkedin || '').trim();
          if (game) record.game = game;
          if (instagram) record.instagram = instagram;
          if (linkedin) record.linkedin = linkedin;

          try {
            const ref = dbSdk.doc(dbSdk.collection(db, 'posts'));
            await dbSdk.setDoc(ref, record);
            await adjustPostCount(currentUser.uid, 1);
            return packPost(ref.id, { ...record, createdAt: new Date().toISOString() });
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async editPost(id, patch) {
          if (!currentUser) throw new Error('Please sign in first.');
          if (!id) throw new Error('That post could not be found.');
          const updates = {
            title: String((patch && patch.title) || '').trim(),
            body: String((patch && patch.body) || '').trim(),
            section: String((patch && patch.section) || ''),
            game: String((patch && patch.game) || '').replace(/\s+/g, ' ').trim().slice(0, 60),
            instagram: String((patch && patch.instagram) || ''),
            linkedin: String((patch && patch.linkedin) || ''),
            editedAt: dbSdk.serverTimestamp(),
          };
          try {
            const ref = dbSdk.doc(db, 'posts', id);
            await dbSdk.updateDoc(ref, updates);
            const snapshot = await dbSdk.getDoc(ref);
            return snapshot.exists() ? packPost(snapshot.id, snapshot.data()) : null;
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async vote(section, id, value) {
          if (!currentUser) throw new Error('Please sign in to upvote.');
          const ref = dbSdk.doc(db, 'posts', id);
          try {
            return await dbSdk.runTransaction(db, async (transaction) => {
              const snapshot = await transaction.get(ref);
              if (!snapshot.exists()) throw new Error('That post no longer exists.');
              const data = snapshot.data();
              const votes = { ...(data.votes || {}) };
              if (Number(value) === 0) delete votes[currentUser.uid];
              else votes[currentUser.uid] = 1;
              const score = scoreOfVotes(votes);
              transaction.update(ref, { votes, score });
              return packPost(id, { ...data, votes, score });
            });
          } catch (error) {
            if (error && error.message === 'That post no longer exists.') throw error;
            throw new Error(dataMessage(error));
          }
        },

        /**
         * Permanently delete the post document. The old soft-delete flow left
         * documents in Firestore with a deletedAt timestamp; that made the
         * database keep growing after every delete. Deletion is now real.
         */
        async deletePost(section, id) {
          if (!currentUser) throw new Error('Please sign in first.');
          try {
            const ref = dbSdk.doc(db, 'posts', id);
            const snapshot = await dbSdk.getDoc(ref);
            if (!snapshot.exists()) return true;
            const data = snapshot.data();
            // Remove the conversation with the story so no orphaned comments
            // stay behind in Firestore. A rule may refuse a legacy comment;
            // that must not stop the story itself from being deleted.
            for (let page = 0; page < 10; page += 1) {
              let comments;
              try {
                comments = await dbSdk.getDocs(
                  dbSdk.query(
                    dbSdk.collection(db, 'comments'),
                    dbSdk.where('postId', '==', id),
                    dbSdk.limit(500)
                  )
                );
              } catch (error) {
                break; // the story can still be removed
              }
              if (comments.empty) break;
              for (const entry of comments.docs) {
                try {
                  await dbSdk.deleteDoc(entry.ref);
                } catch (error) {
                  /* keep deleting the rest */
                }
              }
              if (comments.size < 500) break;
            }
            await dbSdk.deleteDoc(ref);
            // A document left behind by the old soft-delete flow was already
            // subtracted from the author's count, so only adjust it once.
            if (!data.deletedAt) await adjustPostCount(data.authorUid, -1);
            return true;
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async countPosts() {
          try {
            const snapshot = await dbSdk.getCountFromServer(dbSdk.collection(db, 'posts'));
            const total = snapshot.data().count;
            // Documents left by the old soft-delete flow stay in Firestore
            // until an owner purges them, so subtract them from the public
            // "Stories" total. The range filter only matches documents that
            // actually have a deletedAt timestamp.
            try {
              const deleted = await dbSdk.getCountFromServer(
                dbSdk.query(
                  dbSdk.collection(db, 'posts'),
                  dbSdk.where('deletedAt', '>', new Date(0))
                )
              );
              return Math.max(0, total - deleted.data().count);
            } catch (error) {
              return total;
            }
          } catch (error) {
            return 0;
          }
        },

        async countProfiles() {
          try {
            const snapshot = await dbSdk.getCountFromServer(dbSdk.collection(db, 'profiles'));
            return snapshot.data().count;
          } catch (error) {
            return 0;
          }
        },

        async countPostsInSection(section) {
          try {
            const snapshot = await dbSdk.getCountFromServer(
              dbSdk.query(
                dbSdk.collection(db, 'posts'),
                dbSdk.where('section', '==', String(section || ''))
              )
            );
            return snapshot.data().count;
          } catch (error) {
            return 0;
          }
        },

        async countPostsByAuthor(uid) {
          if (!uid) return 0;
          try {
            const snapshot = await dbSdk.getCountFromServer(
              dbSdk.query(
                dbSdk.collection(db, 'posts'),
                dbSdk.where('authorUid', '==', uid)
              )
            );
            return snapshot.data().count;
          } catch (error) {
            return 0;
          }
        },

        /* ---- comments -------------------------------------------------- */

        async listComments(postId) {
          if (!postId) return [];
          try {
            const snapshot = await dbSdk.getDocs(
              dbSdk.query(
                dbSdk.collection(db, 'comments'),
                dbSdk.where('postId', '==', postId),
                dbSdk.limit(COMMENT_LIMIT)
              )
            );
            return snapshot.docs
              .map((entry) => packComment(entry.id, entry.data()))
              .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async listCommentsForUser(uid, limit) {
          if (!uid) return [];
          try {
            const snapshot = await dbSdk.getDocs(
              dbSdk.query(
                dbSdk.collection(db, 'comments'),
                dbSdk.where('notifyUids', 'array-contains', String(uid)),
                dbSdk.limit(Math.max(1, Math.min(Number(limit) || 40, 60)))
              )
            );
            return snapshot.docs
              .map((entry) => packComment(entry.id, entry.data()))
              .filter((comment) => !comment.deletedAt)
              .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async addComment(payload) {
          if (!currentUser) throw new Error('Please sign in to join the conversation.');
          const author = (currentProfile && currentProfile.username) || usernameOf(currentUser);
          const postAuthorUid = String((payload && payload.postAuthorUid) || '');
          const parentAuthorUid = String((payload && payload.parentAuthorUid) || '');
          const notifyUids = Array.from(
            new Set([postAuthorUid, parentAuthorUid].filter((uid) => uid && uid !== currentUser.uid))
          );
          const record = {
            postId: String((payload && payload.postId) || ''),
            parentId: (payload && payload.parentId) || null,
            body: String((payload && payload.body) || '').trim(),
            author,
            authorUid: currentUser.uid,
            postAuthorUid,
            parentAuthorUid,
            notifyUids,
            createdAt: dbSdk.serverTimestamp(),
          };
          try {
            const ref = dbSdk.doc(dbSdk.collection(db, 'comments'));
            await dbSdk.setDoc(ref, record);
            return packComment(ref.id, { ...record, createdAt: new Date().toISOString() });
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async editComment(id, body) {
          if (!currentUser) throw new Error('Please sign in first.');
          try {
            const ref = dbSdk.doc(db, 'comments', id);
            await dbSdk.updateDoc(ref, {
              body: String(body || '').trim(),
              editedAt: dbSdk.serverTimestamp(),
            });
            const snapshot = await dbSdk.getDoc(ref);
            return snapshot.exists() ? packComment(snapshot.id, snapshot.data()) : null;
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async deleteComment(id) {
          if (!currentUser) throw new Error('Please sign in first.');
          try {
            await dbSdk.deleteDoc(dbSdk.doc(db, 'comments', id));
          } catch (error) {
            throw new Error(dataMessage(error));
          }
          // Replies to a removed comment would otherwise become invisible
          // orphans. Remove them too when the same account (or an owner) is
          // allowed to; a denied reply must not make the parent delete fail.
          try {
            const replies = await dbSdk.getDocs(
              dbSdk.query(
                dbSdk.collection(db, 'comments'),
                dbSdk.where('parentId', '==', id),
                dbSdk.limit(500)
              )
            );
            for (const reply of replies.docs) {
              try {
                await dbSdk.deleteDoc(reply.ref);
              } catch (error) {
                /* keep the successful parent deletion */
              }
            }
          } catch (error) {
            /* the parent is already gone */
          }
          return true;
        },

        /**
         * One-time cleanup for documents that the old soft-delete flow left
         * behind. Owners can run it from the moderation panel.
         */
        async purgeDeletedContent() {
          if (!currentUser) throw new Error('Please sign in first.');
          const name = String((currentProfile && currentProfile.username) || '').toLowerCase();
          if (name !== 'mearyanxd' && name !== 'pratyaksh0422') {
            throw new Error('Only the owners can purge deleted content.');
          }

          let removed = 0;
          const seen = new Set();
          const drop = async (ref) => {
            if (seen.has(ref.path)) return;
            try {
              await dbSdk.deleteDoc(ref);
              seen.add(ref.path);
              removed += 1;
            } catch (error) {
              /* A rule may refuse one document; keep cleaning the rest. */
            }
          };
          const purge = async (collectionName) => {
            for (let page = 0; page < 20; page += 1) {
              const snapshot = await dbSdk.getDocs(
                dbSdk.query(
                  dbSdk.collection(db, collectionName),
                  dbSdk.where('deletedAt', '>', new Date(0)),
                  dbSdk.limit(100)
                )
              );
              if (snapshot.empty) return;
              for (const entry of snapshot.docs) {
                try {
                  if (collectionName === 'posts' || collectionName === 'comments') {
                    const comments = await dbSdk.getDocs(
                      dbSdk.query(
                        dbSdk.collection(db, 'comments'),
                        collectionName === 'posts'
                          ? dbSdk.where('postId', '==', entry.id)
                          : dbSdk.where('parentId', '==', entry.id),
                        dbSdk.limit(500)
                      )
                    );
                    for (const comment of comments.docs) {
                      await drop(comment.ref);
                    }
                  }
                  await drop(entry.ref);
                } catch (error) {
                  /* A rule may refuse one document; keep cleaning the rest. */
                }
              }
              if (snapshot.size < 100) return;
            }
          };

          try {
            await purge('comments');
            await purge('posts');
            return removed;
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        /* ---- reports / moderation -------------------------------------- */

        async reportContent(payload) {
          if (!currentUser) throw new Error('Please sign in to report something.');
          const author = (currentProfile && currentProfile.username) || usernameOf(currentUser);
          const record = {
            targetType: String((payload && payload.targetType) || 'post'),
            targetId: String((payload && payload.targetId) || ''),
            postId: String((payload && payload.postId) || ''),
            reason: String((payload && payload.reason) || '').trim(),
            details: String((payload && payload.details) || '').trim(),
            reporter: author,
            reporterUid: currentUser.uid,
            status: 'open',
            createdAt: dbSdk.serverTimestamp(),
          };
          try {
            const ref = dbSdk.doc(dbSdk.collection(db, 'reports'));
            await dbSdk.setDoc(ref, record);
            return packReport(ref.id, { ...record, createdAt: new Date().toISOString() });
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async listReports() {
          try {
            const snapshot = await dbSdk.getDocs(
              dbSdk.query(
                dbSdk.collection(db, 'reports'),
                dbSdk.orderBy('createdAt', 'desc'),
                dbSdk.limit(REPORT_LIMIT)
              )
            );
            return snapshot.docs.map((entry) => packReport(entry.id, entry.data()));
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },

        async resolveReport(id, status) {
          if (!currentUser) throw new Error('Please sign in first.');
          const next = status === 'dismissed' ? 'dismissed' : 'resolved';
          try {
            await dbSdk.updateDoc(dbSdk.doc(db, 'reports', id), {
              status: next,
              resolvedAt: dbSdk.serverTimestamp(),
              resolvedBy: (currentProfile && currentProfile.username) || usernameOf(currentUser),
            });
            return true;
          } catch (error) {
            throw new Error(dataMessage(error));
          }
        },
      };

      return api;
    } catch (error) {
      return {
        ok: false,
        reason: 'error',
        error:
          'Firebase could not start. Check firebase-config.js and your connection. ' +
          ((error && error.message) || ''),
      };
    }
  })();
}

window.SFCloudReady = build();
