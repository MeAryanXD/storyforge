/* ==========================================================================
   Storyforge — front-end app
   Vanilla HTML + CSS + JS. On load it picks a backend: Firebase
   (accounts + Firestore) when firebase-config.js is filled in, the local
   Python server when it answers, otherwise a setup guide. No fake storage.
   ========================================================================== */

import { reviewContent, reviewMessage } from './moderation.js';
import { GAME_ALIASES, POPULAR_GAMES } from './games.js';
import {
  prepareProfilePhoto,
  storeProfilePhoto,
} from './media.js';

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     Constants
     ------------------------------------------------------------------------ */

  const SECTIONS = [
    {
      id: 'poetry',
      name: 'Poetry',
      tagline: 'Verses, fragments & feelings',
      icon: 'feather',
      accent: 'violet',
    },
    {
      id: 'fanfiction',
      name: 'Fan Fiction',
      tagline: 'Fan fiction for game endings',
      icon: 'gamepad',
      accent: 'cyan',
    },
    {
      id: 'stories',
      name: 'Original Stories',
      tagline: 'Stories of your own',
      icon: 'book',
      accent: 'amber',
    },
    {
      id: 'ideas',
      name: 'Creation Ideas',
      tagline: 'Sparks, prompts & concepts',
      icon: 'bulb',
      accent: 'rose',
    },
  ];

  const SECTION_MAP = Object.fromEntries(SECTIONS.map((section) => [section.id, section]));

  const ICONS = {
    feather:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><path d="M16 8 2 22"/><path d="M17.5 15H9"/></svg>',
    gamepad:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258A4 4 0 0 0 17.32 5z"/></svg>',
    book:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    bulb:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg>',
    sparkles:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/><path d="M5 3v4"/><path d="M3 5h4"/><path d="M19 17v4"/><path d="M17 19h4"/></svg>',
    arrowUp:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>',
    arrowRight:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>',
    plus:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    x:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    logout:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>',
    trash:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/></svg>',
    check:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    alert:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>',
    info:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>',
    bookmark:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    users:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    flame:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
    crown:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8l4 3 5-7 5 7 4-3-2 11H5L3 8Z"/><path d="M6 21h12"/></svg>',
    shield:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>',
    instagram:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none"/></svg>',
    linkedin:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 9.5v9"/><path d="M4.5 5.5v.01"/><path d="M9.5 18.5v-9"/><path d="M9.5 13.5c0-2.2 1.8-4 4-4s4 1.8 4 4v5"/></svg>',
    settings:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1Z"/></svg>',
    camera:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg>',
    palette:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21a9 9 0 1 1 9-9c0 2.2-1.8 4-4 4h-1.4a1.7 1.7 0 0 0-1.2 2.9c.4.4.6 1 .6 1.6A1.5 1.5 0 0 1 13.5 22H12Z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="11" cy="7.5" r="1"/><circle cx="15.5" cy="9" r="1"/><circle cx="6.5" cy="15" r="1"/></svg>',
    mail:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    key:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 8.3-8.3"/><path d="m15 4 5 5"/><path d="m17 6 2-2"/></svg>',
    google:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.4-1.66 4.1-5.27 4.1a5.9 5.9 0 0 1 0-11.8c1.64 0 2.74.7 3.37 1.3l2.3-2.22A9.5 9.5 0 1 0 12.17 21.5c5.48 0 9.1-3.85 9.1-9.27 0-.62-.07-1.1-.15-1.57Z"/></svg>',
    share:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4"/><path d="m8.6 13.5 6.8 4"/></svg>',
    bell:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    heart:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21.2l7.8-7.7 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/></svg>',
    arrowDown:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="m5 12 7 7 7-7"/></svg>',
    edit:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    at:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.9 7.9"/></svg>',
    link:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.1 1.1"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.1-1.1"/></svg>',
    lock:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    user:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    arrowLeft:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="m11 18-6-6 6-6"/></svg>',
    search:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    external:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/></svg>',
    image:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>',
  };

  const BRAND_MARK =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><path d="M16 8 2 22"/><path d="M17.5 15H9"/></svg>';

  const GRADIENTS = [
    'linear-gradient(135deg,#8b5cf6,#22d3ee)',
    'linear-gradient(135deg,#fb7185,#f59e0b)',
    'linear-gradient(135deg,#34d399,#22d3ee)',
    'linear-gradient(135deg,#6366f1,#a855f7)',
    'linear-gradient(135deg,#f472b6,#8b5cf6)',
    'linear-gradient(135deg,#f59e0b,#ef4444)',
  ];

  const TOKEN_KEY = 'storyforge.token';
  const usernamePattern = /^[A-Za-z0-9_-]{3,24}$/;
  const FEED_PAGE_SIZE = 12;
  const FEED_CACHE_TTL = 5 * 60 * 1000;

  // Owners. The public profile name is the source of truth, so the badge and
  // Firestore rules stay in sync even if an email changes. Both accounts get
  // the same powers: delete any post/comment, see the moderation queue, and
  // resolve reports. Both carry the owner badge; MeAryanXD is the founder and
  // keeps the extra "Owner & Dev" styling.
  const ADMIN_USERNAMES = ['MeAryanXD', 'pratyaksh0422'];
  const FOUNDER_USERNAME = 'MeAryanXD';

  const BADGE_TIERS = [
    { min: 10, name: 'Inkling', key: 'inkling', icon: 'feather' },
    { min: 50, name: 'Storysmith', key: 'storysmith', icon: 'sparkles' },
    { min: 100, name: 'Loremaster', key: 'loremaster', icon: 'book' },
    { min: 150, name: 'Forge Legend', key: 'legend', icon: 'flame' },
  ];

  const INSTAGRAM_HANDLE = /^[A-Za-z0-9._]{1,30}$/;
  const LINKEDIN_HANDLE = /^[A-Za-z0-9_-]{3,100}$/;

  const PROFILE_ACCENTS = [
    { key: 'violet', name: 'Violet dusk', gradient: 'linear-gradient(135deg,#8b5cf6,#22d3ee)' },
    { key: 'cyan', name: 'Cyan current', gradient: 'linear-gradient(135deg,#22d3ee,#2563eb)' },
    { key: 'amber', name: 'Amber quill', gradient: 'linear-gradient(135deg,#fbbf24,#fb7185)' },
    { key: 'rose', name: 'Rose ink', gradient: 'linear-gradient(135deg,#fb7185,#a855f7)' },
    { key: 'emerald', name: 'Emerald glade', gradient: 'linear-gradient(135deg,#34d399,#0ea5e9)' },
    { key: 'indigo', name: 'Indigo night', gradient: 'linear-gradient(135deg,#6366f1,#a855f7)' },
  ];

  const ACCENT_MAP = Object.fromEntries(PROFILE_ACCENTS.map((entry) => [entry.key, entry]));

  const SYNTHETIC_DOMAIN = '@storyforge.app';
  const BIO_LIMIT = 280;

  const LEGAL_PAGES = {
    terms: {
      eyebrow: 'The fine print',
      title: 'Terms & Conditions',
      updated: '4 December 2026',
      intro:
        'These terms are the agreement between you and Storyforge. By creating an account, posting, voting or otherwise using the site, you accept them. If you do not agree, please do not use the site.',
      sections: [
        {
          h: '1. About Storyforge',
          p: [
            'Storyforge is a small, fan-made writing community with four sections: Poetry, Fan Fiction for Game Endings, Original Stories and Creation Ideas. The site is run by the owner account MeAryanXD.',
            'The service is provided as-is, free of charge. It is not a company, a publisher or a professional moderation service.',
          ],
        },
        {
          h: '2. Who may join',
          p: [
            'You must be at least 13 years old, or older if your country requires parental consent for online services. If you are under the age of majority where you live, use Storyforge only with the involvement of a parent or guardian.',
            'One account per person. Do not create accounts to evade a ban, impersonate someone else, or manipulate votes.',
          ],
        },
        {
          h: '3. Your account',
          p: [
            'You are responsible for keeping your password private and for activity on your account. Storyforge never sees or stores your password in plain text; authentication is handled by Firebase Authentication.',
            'Usernames are first-come. The owner account MeAryanXD is reserved for the site’s developer. Do not attempt to take over, phish or disrupt another writer’s account.',
          ],
        },
        {
          h: '4. Your writing',
          p: [
            'You keep ownership of the words, poems and ideas you publish. By posting, you give Storyforge permission to display your content on the site and to store it in Firebase so other readers can see it.',
            'You confirm that the work is yours, that you have permission to share it, and that any fan work credits the world it belongs to. Do not upload other people’s work as your own.',
            'Posts and profiles are public. Do not include private information you would not want a stranger to read. You are responsible for the Instagram or LinkedIn handles you add to your profile.',
          ],
        },
        {
          h: '5. House rules',
          p: [
            'Be generous. Critique the work, not the writer. Harassment, hate speech, threats, explicit sexual content and spam are not welcome and may be removed.',
            'Put work on the right shelf, tag honestly, and do not use the site to break the law or to share malware, scams or stolen personal data.',
          ],
        },
        {
          h: '6. Moderation and removal',
          p: [
            'The site includes Inkwell, a friendly client-side content filter. It softens some swearing and blocks some explicit, hateful or threatening wording, but it is a help, not a guarantee.',
            'The owner may remove any post or account that breaks these terms, and may delete any post as part of running the community. You may delete your own posts at any time.',
            'If you believe a post or account is harmful, contact the owner account with a link and a short explanation.',
          ],
        },
        {
          h: '7. Third-party services',
          p: [
            'Accounts and data are handled by Firebase Authentication and Cloud Firestore, which are provided by Google. Your use of those services is also subject to Google’s terms and privacy policy.',
            'The site may link to Instagram, LinkedIn or other external sites. Storyforge does not control those sites and is not responsible for their content.',
          ],
        },
        {
          h: '8. Availability and changes',
          p: [
            'Storyforge is provided without warranties of any kind. We do not promise that it will always be available, that data will never be lost, or that every post will be accurate or appropriate.',
            'Features, sections and these terms may change. Material changes will be reflected on this page with a new date. Continuing to use the site after a change means you accept the updated terms.',
          ],
        },
        {
          h: '9. Suspension and ending use',
          p: [
            'You may stop using Storyforge at any time and ask the owner to delete your account. We may suspend or remove accounts that seriously or repeatedly break these terms, or where required by law.',
          ],
        },
        {
          h: '10. Contact',
          p: [
            'For questions about these terms, contact the owner account MeAryanXD on Storyforge. This is a small community project, so replies may take a little time.',
          ],
        },
      ],
      foot:
        'This page is a plain-language template for a small community site. It is not legal advice. If Storyforge grows into something commercial, have a lawyer review it.',
    },
    privacy: {
      eyebrow: 'Your data, explained',
      title: 'Privacy Policy',
      updated: '4 December 2026',
      intro:
        'This policy explains what Storyforge keeps, where it lives, and what other people can see. The short version: your password is handled by Firebase Authentication, your email is not shown on your profile, and the words you publish are public by design.',
      sections: [
        {
          h: '1. What we collect',
          p: [
            'Account data: your username, the email address you sign up with, and a password handled by Firebase Authentication.',
            'Profile data: your bio, profile photo, Instagram or LinkedIn handle, profile accent, and the date you joined. All of this is optional except the username.',
            'Activity data: the posts you publish, the votes you cast, and technical logs kept by Firebase and Google (such as IP address, browser type and timestamps) when you use the service.',
          ],
        },
        {
          h: '2. What is public',
          p: [
            'Your username, bio, profile photo, social handles, join date, posts and vote counts are visible to anyone who visits Storyforge. Do not put private information in your bio or posts.',
            'Your email address is not stored in the public profile database and is not shown to other visitors. It is held by Firebase Authentication so verification and password-reset emails can reach you.',
            'Your password is never visible to Storyforge, the owner, or other visitors. It is sent over HTTPS to Firebase Authentication and stored by Google in hashed form.',
          ],
        },
        {
          h: '3. How we use it',
          p: [
            'To create and secure your account, show your profile and posts, count votes, award badges, send password-reset emails you request, and keep the community free of obvious spam or abuse.',
            'We do not sell your data, use it for advertising, or build advertising profiles. Storyforge has no analytics or tracking pixels of its own.',
          ],
        },
        {
          h: '4. Where it lives',
          p: [
            'Accounts, profiles and posts are stored in Google Cloud Firestore and Firebase Authentication, in the region chosen for the Firebase project. Google processes that data on our behalf under its own terms.',
            'When you sign up, Firebase Authentication sends a verification link to your email address. Clicking that link confirms the address belongs to you. Storyforge only keeps the username and profile you choose in its public database.',
          ],
        },
        {
          h: '5. Cookies and local storage',
          p: [
            'Firebase Authentication stores a session token in your browser so you stay signed in. The site also uses browser storage for small interface choices, such as dismissing a notice. These are not advertising cookies.',
            'Clearing your browser storage signs you out and resets those choices; it does not delete your posts or account.',
          ],
        },
        {
          h: '6. Keeping and deleting data',
          p: [
            'Posts and profile data stay until you delete the post or ask for the account to be removed. Backups and server logs may keep copies for a limited time after deletion.',
            'To delete your account and profile, contact the owner account MeAryanXD. You can remove your bio, photo and social handles yourself at any time from your profile settings.',
          ],
        },
        {
          h: '7. Children',
          p: [
            'Storyforge is not directed at children under 13. If you believe a child under 13 has created an account, contact the owner so it can be removed.',
          ],
        },
        {
          h: '8. Your choices',
          p: [
            'You can edit your username, email, bio, photo and social handles from your account settings. You can delete your own posts. You can sign out at any time.',
            'Depending on where you live, you may also have rights to access, correct, export or delete your personal data. Contact the owner to make a request.',
          ],
        },
        {
          h: '9. Security',
          p: [
            'Passwords are handled by Firebase Authentication; the site never receives them after sign-in. Firestore security rules limit who can create, edit or delete content.',
            'No online service is perfectly secure. Use a unique password, keep your email account secure, and never reuse your Storyforge password elsewhere.',
          ],
        },
        {
          h: '10. Changes and contact',
          p: [
            'If this policy changes, the new version will appear here with a new date. For privacy questions or deletion requests, contact the owner account MeAryanXD on Storyforge.',
          ],
        },
      ],
      foot:
        'This page is a plain-language template for a small community site. It is not legal advice. If Storyforge grows into something commercial, have a lawyer review it.',
    },
  };


  /* ------------------------------------------------------------------------
     State
     ------------------------------------------------------------------------ */

  let routeLoadToken = 0;
  let routeNavToken = 0;
  const prefetching = new Set();

  const state = {
    ready: false,
    backend: 'none',
    backendError: '',
    token: null,
    user: null,
    posts: [],
    postsCursor: null,
    postsHasMore: false,
    loadingMore: false,
    profiles: [],
    profileByUid: {},
    profileByName: {},
    stats: { posts: 0, profiles: 0 },
    statsFetchedAt: 0,
    feedMarkup: '',
    feedCache: new Map(),
    scrollPositions: new Map(),
    activeRouteKey: '',
    profileView: null,
    postViewId: null,
    postView: null,
    replyTo: null,
    activity: null,
    activityUnread: 0,
    activityLoading: false,
    activityError: '',
    activityGeneratedAt: 0,
    page: null,
    section: 'all',
    sort: 'new',
    query: '',
    mine: false,
    loadError: '',
    profilesError: '',
  };

  /* ------------------------------------------------------------------------
     Tiny helpers
     ------------------------------------------------------------------------ */

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => {
      switch (char) {
        case '&': return '&amp;';
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '"': return '&quot;';
        default: return '&#39;';
      }
    });
  }

  const GAME_SUGGESTIONS = 8;

  function foldGame(value) {
    return String(value == null ? '' : value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function cleanGame(value) {
    return String(value == null ? '' : value)
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60);
  }

  function gameAliases(name) {
    const key = cleanGame(name);
    if (!key) return '';
    if (GAME_ALIASES[key]) return GAME_ALIASES[key];
    const found = Object.keys(GAME_ALIASES).find((entry) => foldGame(entry) === foldGame(key));
    return found ? GAME_ALIASES[found] : '';
  }

  function gameHaystack(name) {
    return foldGame(cleanGame(name) + ' ' + gameAliases(name));
  }

  function gameBadgeHtml(game) {
    const value = cleanGame(game);
    if (!value) return '';
    return (
      '<button type="button" class="badge badge-game" data-action="search-game" data-game="' +
        esc(value) + '" title="Search every post linked to ' + esc(value) + '">' +
        ICONS.gamepad + '<span>' + esc(value) + '</span>' +
      '</button>'
    );
  }

  function gamePickerHtml(selected, prefix) {
    const value = cleanGame(selected);
    const id = 'game-options-' + String(prefix || 'pick');
    return (
      '<div class="game-picker" data-game-picker data-empty="' + (value ? 'false' : 'true') + '">' +
        '<div class="game-picker-head">' +
          '<span class="game-picker-label">' + ICONS.gamepad + ' Game / fandom <small>optional</small></span>' +
          '<button type="button" class="game-clear" data-action="game-clear"' + (value ? '' : ' hidden') + '>Clear</button>' +
        '</div>' +
        '<div class="game-combobox">' +
          '<span class="game-combobox-icon" aria-hidden="true">' + ICONS.search + '</span>' +
          '<input type="text" class="game-input" name="game" value="' + esc(value) + '" maxlength="60" placeholder="Search games… e.g. Elden Ring" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="' + id + '" aria-autocomplete="list">' +
        '</div>' +
        '<div class="game-options" id="' + id + '" role="listbox" hidden></div>' +
        '<p class="game-hint">Search ' + POPULAR_GAMES.length + ' popular games, or choose <strong>Other</strong> for anything missing.</p>' +
      '</div>'
    );
  }

  function bindGamePicker(panel, prefix) {
    const picker = panel.querySelector('[data-game-picker]');
    if (!picker) return;
    const input = picker.querySelector('.game-input');
    const options = picker.querySelector('.game-options');
    const clear = picker.querySelector('[data-action="game-clear"]');
    if (!input || !options) return;

    let activeIndex = -1;
    const optionId = (index) => 'game-option-' + String(prefix || 'pick') + '-' + index;

    const matches = () => {
      const query = foldGame(cleanGame(input.value));
      const list = query
        ? POPULAR_GAMES.filter((name) => gameHaystack(name).includes(query))
        : POPULAR_GAMES.slice();
      return {
        query,
        list: list.slice(0, GAME_SUGGESTIONS),
        exact: Boolean(query && POPULAR_GAMES.some((name) => foldGame(name) === query)),
        custom: cleanGame(input.value),
      };
    };

    const close = () => {
      options.hidden = true;
      options.innerHTML = '';
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      activeIndex = -1;
    };

    const setValue = (value) => {
      const clean = cleanGame(value);
      input.value = clean;
      picker.dataset.empty = clean ? 'false' : 'true';
      if (clear) clear.hidden = !clean;
      close();
    };

    const render = () => {
      const state = matches();
      const rows = state.list.map((name, index) => {
        const selected = foldGame(name) === state.query;
        return (
          '<button type="button" class="game-option' + (index === activeIndex ? ' is-active' : '') + '"' +
            ' id="' + optionId(index) + '" role="option" aria-selected="' + selected + '"' +
            ' data-game="' + esc(name) + '">' +
            '<span class="game-option-icon">' + ICONS.gamepad + '</span>' +
            '<span class="game-option-name">' + esc(name) + '</span>' +
            (selected ? '<span class="game-option-tick">' + ICONS.check + '</span>' : '') +
          '</button>'
        );
      }).join('');

      const other = state.custom && !state.exact
        ? '<button type="button" class="game-option game-option-other" role="option" data-game="' +
            esc(state.custom) + '">' +
            '<span class="game-option-icon">' + ICONS.sparkles + '</span>' +
            '<span class="game-option-name">Use “' + esc(state.custom) + '” as Other</span>' +
          '</button>'
        : '<button type="button" class="game-option game-option-other" data-action="game-other">' +
            '<span class="game-option-icon">' + ICONS.sparkles + '</span>' +
            '<span class="game-option-name">Other — type any game name</span>' +
          '</button>';

      options.innerHTML = rows + other;
      options.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      if (activeIndex >= 0 && state.list.length) {
        input.setAttribute('aria-activedescendant', optionId(Math.min(activeIndex, state.list.length - 1)));
      } else {
        input.removeAttribute('aria-activedescendant');
      }
    };

    input.addEventListener('focus', render);
    input.addEventListener('input', () => {
      activeIndex = -1;
      const clean = cleanGame(input.value);
      picker.dataset.empty = clean ? 'false' : 'true';
      if (clear) clear.hidden = !clean;
      render();
    });

    input.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (options.hidden) render();
        const total = Math.min(matches().list.length, GAME_SUGGESTIONS);
        if (!total) return;
        activeIndex = event.key === 'ArrowDown'
          ? (activeIndex + 1) % total
          : (activeIndex - 1 + total) % total;
        render();
        return;
      }

      if (event.key === 'Enter' && !options.hidden) {
        const typed = cleanGame(input.value);
        if (activeIndex < 0 && !typed) return;
        const buttons = Array.from(options.querySelectorAll('[data-game]'));
        const chosen = activeIndex >= 0 ? buttons[activeIndex] : buttons[0];
        if (chosen) {
          event.preventDefault();
          setValue(chosen.dataset.game);
        }
        return;
      }

      if (event.key === 'Escape' && !options.hidden) {
        event.stopPropagation();
        close();
      }
    });

    input.addEventListener('blur', () => {
      window.setTimeout(() => {
        if (!picker.isConnected) return;
        setValue(input.value);
      }, 160);
    });

    if (clear) {
      clear.addEventListener('click', (event) => {
        event.preventDefault();
        setValue('');
        input.focus();
      });
    }

    options.addEventListener('mousedown', (event) => event.preventDefault());
    options.addEventListener('click', (event) => {
      const pick = event.target.closest('[data-game]');
      if (pick) {
        event.preventDefault();
        setValue(pick.dataset.game);
        input.focus();
        return;
      }
      const other = event.target.closest('[data-action="game-other"]');
      if (other) {
        event.preventDefault();
        input.value = '';
        input.placeholder = 'Type the game name, then press Enter';
        picker.dataset.empty = 'true';
        if (clear) clear.hidden = true;
        input.focus();
      }
    });
  }

  const initial = (name) => String(name || '?').trim().charAt(0) || '?';

  function gradientFor(name) {
    const text = String(name || '');
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) {
      hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
    }
    return GRADIENTS[hash % GRADIENTS.length];
  }

  function isOwnerName(name) {
    const key = String(name || '').trim().toLowerCase();
    return ADMIN_USERNAMES.some((admin) => admin.toLowerCase() === key);
  }

  function isFounderName(name) {
    return String(name || '').trim().toLowerCase() === FOUNDER_USERNAME.toLowerCase();
  }

  function isOwner() {
    return Boolean(state.user && isOwnerName(state.user.username));
  }

  function needsVerification() {
    return Boolean(state.user && state.user.needsVerification);
  }

  function isInternalEmail(email) {
    return String(email || '').toLowerCase().endsWith('@storyforge.app');
  }

  function isLegacyAccount() {
    return Boolean(state.user && isInternalEmail(state.user.email));
  }

  function profileForName(name) {
    return state.profileByName[String(name || '').toLowerCase()] || null;
  }

  function profileForUid(uid) {
    return uid ? state.profileByUid[uid] || null : null;
  }

  function profileForPost(post) {
    if (!post) return null;
    return profileForUid(post.authorUid) || profileForName(post.author);
  }

  function displayNameForPost(post) {
    const profile = profileForPost(post);
    return (profile && profile.username) || (post && post.author) || 'writer';
  }

  function postsForProfile(profile) {
    if (!profile) return [];
    const uid = profile.uid && !String(profile.uid).startsWith('local:') ? profile.uid : '';
    const key = String(profile.username || '').toLowerCase();
    return state.posts.filter((post) => {
      if (uid && post.authorUid) return post.authorUid === uid;
      return String(post.author || '').toLowerCase() === key;
    });
  }

  function canDeletePost(post) {
    if (!state.user || !post) return false;
    if (isOwner()) return true;
    if (state.user.uid && post.authorUid) return post.authorUid === state.user.uid;
    return String(post.author || '').toLowerCase() === state.user.username.toLowerCase();
  }

  /** Keep the counters honest the moment a permanent delete succeeds. */
  function forgetPostLocally(post) {
    if (!post || post.deletedAt) return;
    state.posts = state.posts.filter((entry) => entry.id !== post.id);

    const targets = new Set();
    const profile = profileForPost(post);
    if (profile) targets.add(profile);

    const self = state.user && state.user.profile;
    const mine =
      self &&
      ((post.authorUid && post.authorUid === self.uid) ||
        String(post.author || '').toLowerCase() === String(self.username || '').toLowerCase());
    if (mine) targets.add(self);

    targets.forEach((entry) => {
      entry.postCount = Math.max(0, (Number(entry.postCount) || 0) - 1);
    });

    state.stats.posts = Math.max(0, (Number(state.stats.posts) || 0) - 1);
  }

  function postCountFor(name) {
    const key = String(name || '').toLowerCase();
    if (!key) return 0;
    const loaded = state.posts.reduce(
      (total, post) => total + (String(post.author || '').toLowerCase() === key ? 1 : 0),
      0
    );
    const profile = profileForName(name);
    if (profile) {
      const stored = Number(profile.postCount);
      if (Number.isFinite(stored) && stored > loaded) return stored;
    }
    return loaded;
  }

  function badgeForCount(count) {
    let earned = null;
    BADGE_TIERS.forEach((tier) => {
      if (count >= tier.min) earned = tier;
    });
    return earned;
  }

  function ownerBadgeHtml(compact, name) {
    const who = name || (state.user && state.user.username) || FOUNDER_USERNAME;
    const founder = isFounderName(who);
    const label = founder ? (compact ? 'Owner' : 'Owner &amp; Dev') : 'Owner';
    const title = founder
      ? 'Owner &amp; developer of Storyforge'
      : 'Owner of Storyforge — same moderation powers as the founder';
    return (
      '<span class="badge badge-owner' + (compact ? ' badge-compact' : '') +
      '" title="' + title + '">' +
      ICONS.crown + label +
      '</span>'
    );
  }

  function tierBadgeHtml(tier, compact) {
    if (!tier) return '';
    return (
      '<span class="badge badge-tier tier-' + tier.key + (compact ? ' badge-compact' : '') +
      '" title="' + tier.min + '+ posts">' +
      ICONS[tier.icon] + esc(tier.name) +
      '</span>'
    );
  }

  function authorBadgesHtml(name, compact) {
    const parts = [];
    if (isOwnerName(name)) parts.push(ownerBadgeHtml(compact, name));
    const tier = badgeForCount(postCountFor(name));
    if (tier) parts.push(tierBadgeHtml(tier, compact));
    return parts.length ? '<span class="author-badges">' + parts.join('') + '</span>' : '';
  }

  function accentGradient(profile, fallbackName) {
    const accent = profile && ACCENT_MAP[profile.accent];
    if (accent) return accent.gradient;
    return gradientFor((profile && profile.username) || fallbackName);
  }

  function avatarHtml(name, size, profile) {
    const entry = profile || profileForName(name);
    const photo = entry && entry.photo;
    return (
      '<span class="avatar avatar-' + size + (photo ? ' has-photo' : '') +
      '" style="--av:' + accentGradient(entry, name) + '">' +
      (photo
        ? '<img src="' + esc(photo) + '" alt="" loading="lazy" decoding="async">'
        : esc(initial((entry && entry.username) || name))) +
      '</span>'
    );
  }

  function avatarButtonHtml(name, size, extraClass) {
    const label = 'View @' + name + '’s profile';
    return (
      '<button type="button" class="avatar-btn ' + (extraClass || '') +
      '" data-action="open-profile" data-username="' + esc(name) +
      '" title="' + esc(label) + '" aria-label="' + esc(label) + '">' +
      avatarHtml(name, size) +
      '</button>'
    );
  }

  function authorButtonHtml(name) {
    return (
      '<button type="button" class="author author-btn" data-action="open-profile" data-username="' +
      esc(name) + '" title="View @' + esc(name) + '’s profile">@' + esc(name) + '</button>'
    );
  }

  function normalizeInstagram(value) {
    let text = String(value == null ? '' : value).trim();
    if (!text) return '';
    text = text
      .replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i, '')
      .replace(/^@/, '')
      .split(/[/?#]/)[0]
      .trim();
    if (
      !INSTAGRAM_HANDLE.test(text) ||
      text.charAt(0) === '.' ||
      text.charAt(text.length - 1) === '.'
    ) {
      return null;
    }
    return text;
  }

  function normalizeLinkedin(value) {
    let text = String(value == null ? '' : value).trim();
    if (!text) return '';
    text = text
      .replace(/^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?(?:www\.)?linkedin\.com\/(?:in\/)?/i, '')
      .replace(/^@/, '')
      .split(/[/?#]/)[0]
      .trim();
    if (!LINKEDIN_HANDLE.test(text)) return null;
    return text;
  }

  function instagramUrl(handle) {
    return 'https://www.instagram.com/' + encodeURIComponent(handle) + '/';
  }

  function linkedinUrl(handle) {
    return 'https://www.linkedin.com/in/' + encodeURIComponent(handle) + '/';
  }

  function contactLinksHtml(profile, post) {
    const instagram = (profile && profile.instagram) || (post && post.instagram) || '';
    const linkedin = (profile && profile.linkedin) || (post && post.linkedin) || '';
    const links = [];
    if (instagram) {
      links.push(
        '<a class="contact-link contact-instagram" data-contact href="' + esc(instagramUrl(instagram)) +
        '" target="_blank" rel="noopener noreferrer" title="Instagram: @' + esc(instagram) +
        '" aria-label="Open @' + esc(instagram) + ' on Instagram">' + ICONS.instagram + '</a>'
      );
    }
    if (linkedin) {
      links.push(
        '<a class="contact-link contact-linkedin" data-contact href="' + esc(linkedinUrl(linkedin)) +
        '" target="_blank" rel="noopener noreferrer" title="LinkedIn: ' + esc(linkedin) +
        '" aria-label="Open ' + esc(linkedin) + ' on LinkedIn">' + ICONS.linkedin + '</a>'
      );
    }
    return links.length ? '<span class="contact-links">' + links.join('') + '</span>' : '';
  }

  const plural = (count, one, many) => count + ' ' + (count === 1 ? one : many);

  function scoreOf(post) {
    if (typeof post.score === 'number') return post.score;
    return Object.values(post.votes || {}).reduce((total, value) => total + Number(value || 0), 0);
  }

  function myVoteFor(post) {
    if (typeof post.myVote === 'number') return post.myVote;
    if (!state.user) return 0;
    const key = state.user.uid || state.user.username;
    return Number((post.votes || {})[key] || 0);
  }

  const excerpt = (body) => {
    const clean = String(body || '').replace(/\s+/g, ' ').trim();
    return clean.length > 230 ? clean.slice(0, 230).replace(/\s+\S*$/, '') + '…' : clean;
  };

  function timeAgo(iso) {
    const timestamp = new Date(iso).getTime();
    if (!Number.isFinite(timestamp)) return '';
    const diff = Math.max(0, Date.now() - timestamp);
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return minutes + 'm ago';
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + 'h ago';
    const days = Math.floor(hours / 24);
    if (days < 30) return days + 'd ago';
    return fullDate(iso);
  }

  function fullDate(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  }

  /* ------------------------------------------------------------------------
     Backends: Firebase (hosted) â†’ local server â†’ setup mode
     ------------------------------------------------------------------------ */

  const SETUP_MESSAGE =
    'Storyforge has no database yet. Add your Firebase config to firebase-config.js — see README.md.';

  let cloud = null;

  function normalizeLocalPost(post) {
    const votes = post.votes && typeof post.votes === 'object' ? post.votes : {};
    const score = Object.keys(votes).reduce((total, key) => total + Number(votes[key] || 0), 0);
    return {
      ...post,
      score,
      myVote: state.user ? Number(votes[state.user.username] || 0) : 0,
    };
  }

  async function api(path, options) {
    const config = options || {};
    const headers = { 'Content-Type': 'application/json' };
    if (state.token) headers.Authorization = 'Bearer ' + state.token;

    let response;
    try {
      response = await fetch(path, {
        ...config,
        headers: { ...headers, ...(config.headers || {}) },
        cache: 'no-store',
      });
    } catch (error) {
      throw new Error('Cannot reach the server. Is server.py running?');
    }

    let data = {};
    try {
      data = await response.json();
    } catch (error) {
      data = {};
    }

    if (!response.ok) {
      if (response.status === 401 && state.user) {
        state.user = null;
        state.token = null;
        localStorage.removeItem(TOKEN_KEY);
      }
      throw new Error(data.error || 'Request failed (' + response.status + ').');
    }
    return data;
  }

  async function probeLocalServer() {
    if (window.location.protocol === 'file:') return false;
    try {
      const response = await fetch('api/health', { cache: 'no-store' });
      const type = response.headers.get('content-type') || '';
      if (!response.ok || !type.includes('application/json')) return false;
      const data = await response.json();
      return Boolean(data && data.ok);
    } catch (error) {
      return false;
    }
  }

  async function chooseBackend() {
    let candidate = null;
    if (window.SFCloudReady) {
      try {
        candidate = await window.SFCloudReady;
      } catch (error) {
        state.backendError = error.message || 'Firebase could not start.';
      }
    }

    if (candidate && candidate.ok) {
      cloud = candidate;
      state.backend = 'firebase';
      await Promise.race([
        cloud.ready,
        new Promise((resolve) => window.setTimeout(resolve, 8000)),
      ]);
      state.user = cloud.user();
      return;
    }

    if (candidate && candidate.reason === 'error') {
      state.backendError = candidate.error || 'Firebase could not start.';
    }

    if (await probeLocalServer()) {
      state.backend = 'local';
      return;
    }

    state.backend = 'none';
  }

  const Store = {
    async signup(username, email, password) {
      if (state.backend === 'firebase') {
        const user = await cloud.signup(username, email, password);
        state.user = user;
        return user;
      }
      if (state.backend === 'local') {
        const data = await api('api/signup', {
          method: 'POST',
          body: JSON.stringify({ username, password }),
        });
        state.token = data.token;
        localStorage.setItem(TOKEN_KEY, data.token);
        state.user = { username: data.username };
        return data;
      }
      throw new Error(SETUP_MESSAGE);
    },

    async login(username, password) {
      if (state.backend === 'firebase') {
        const user = await cloud.login(username, password);
        state.user = user;
        return user;
      }
      if (state.backend === 'local') {
        const data = await api('api/login', {
          method: 'POST',
          body: JSON.stringify({ username, password }),
        });
        state.token = data.token;
        localStorage.setItem(TOKEN_KEY, data.token);
        state.user = { username: data.username };
        return data;
      }
      throw new Error(SETUP_MESSAGE);
    },

    async logout() {
      if (state.backend === 'firebase') {
        await cloud.logout();
      } else if (state.backend === 'local') {
        try {
          await api('api/logout', { method: 'POST' });
        } catch (error) {
          /* logging out locally is fine even if the server call failed */
        }
        localStorage.removeItem(TOKEN_KEY);
        state.token = null;
      }
      state.user = null;
      state.posts.forEach((post) => {
        post.myVote = 0;
      });
    },

    async listPosts(options) {
      const opts = options || {};
      if (state.backend === 'firebase') {
        const result = await cloud.listPosts(opts);
        return {
          posts: Array.isArray(result.posts) ? result.posts : [],
          cursor: result.cursor || null,
          hasMore: Boolean(result.hasMore),
        };
      }
      if (state.backend === 'local') {
        const data = await api('api/posts');
        const posts = Array.isArray(data.posts) ? data.posts : [];
        return { posts: posts.map(normalizeLocalPost), cursor: null, hasMore: false };
      }
      return { posts: [], cursor: null, hasMore: false };
    },

    async getPost(id) {
      if (state.backend === 'firebase') return cloud.getPost(id);
      const post = state.posts.find((entry) => entry.id === id);
      return post || null;
    },

    async getProfile(uid) {
      if (state.backend === 'firebase') return cloud.getProfile(uid);
      return profileForUid(uid);
    },

    async getProfileByName(name) {
      if (state.backend === 'firebase') return cloud.getProfileByName(name);
      return profileForName(name);
    },

    async listProfiles(uids) {
      if (state.backend === 'firebase') return cloud.listProfiles(uids);
      return [];
    },

    async stats() {
      if (state.backend === 'firebase') {
        const [posts, profiles] = await Promise.all([
          cloud.countPosts(),
          cloud.countProfiles(),
        ]);
        return { posts, profiles };
      }
      return {
        posts: state.posts.length,
        profiles: new Set(state.posts.map((post) => post.author)).size,
      };
    },

    async editPost(id, patch) {
      if (state.backend === 'firebase') return cloud.editPost(id, patch);
      throw new Error('Editing posts needs the Firebase backend.');
    },

    async listComments(postId) {
      if (state.backend === 'firebase') return cloud.listComments(postId);
      return [];
    },

    async listCommentsForUser(uid, limit) {
      if (state.backend === 'firebase') return cloud.listCommentsForUser(uid, limit);
      return [];
    },

    async addComment(payload) {
      if (state.backend === 'firebase') return cloud.addComment(payload);
      throw new Error('Comments need the Firebase backend.');
    },

    async editComment(id, body) {
      if (state.backend === 'firebase') return cloud.editComment(id, body);
      throw new Error('Comments need the Firebase backend.');
    },

    async deleteComment(id) {
      if (state.backend === 'firebase') return cloud.deleteComment(id);
      throw new Error('Comments need the Firebase backend.');
    },

    async purgeDeletedContent() {
      if (state.backend === 'firebase') return cloud.purgeDeletedContent();
      throw new Error('Purging needs the Firebase backend.');
    },

    async reportContent(payload) {
      if (state.backend === 'firebase') return cloud.reportContent(payload);
      throw new Error('Reporting needs the Firebase backend.');
    },

    async listReports() {
      if (state.backend === 'firebase') return cloud.listReports();
      return [];
    },

    async resolveReport(id, status) {
      if (state.backend === 'firebase') return cloud.resolveReport(id, status);
      throw new Error('Moderation needs the Firebase backend.');
    },

    async createPost(payload) {
      if (state.backend === 'firebase') return cloud.createPost(payload);
      if (state.backend === 'local') {
        const data = await api('api/posts', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        return normalizeLocalPost(data.post);
      }
      throw new Error(SETUP_MESSAGE);
    },

    async vote(section, id, value) {
      if (state.backend === 'firebase') return cloud.vote(section, id, value);
      if (state.backend === 'local') {
        const data = await api('api/vote', {
          method: 'POST',
          body: JSON.stringify({ section, id, value }),
        });
        return normalizeLocalPost(data.post);
      }
      throw new Error(SETUP_MESSAGE);
    },

    async deletePost(section, id) {
      if (state.backend === 'firebase') return cloud.deletePost(section, id);
      if (state.backend === 'local') {
        await api('api/posts', {
          method: 'DELETE',
          body: JSON.stringify({ section, id }),
        });
        return true;
      }
      throw new Error(SETUP_MESSAGE);
    },

    async sendVerification() {
      if (state.backend === 'firebase') return cloud.sendVerification();
      throw new Error('Email verification needs the Firebase backend.');
    },

    async refreshUser() {
      if (state.backend === 'firebase') {
        const user = await cloud.refreshUser();
        if (user) state.user = user;
        return user;
      }
      return state.user;
    },

    async saveProfile(patch) {
      if (state.backend === 'firebase') return cloud.saveProfile(patch);
      throw new Error('Profiles and profile photos are stored by Firebase. Add your Firebase config to use them.');
    },

    async changeUsername(username) {
      if (state.backend === 'firebase') return cloud.changeUsername(username);
      throw new Error('Username changes need the Firebase backend.');
    },

    async changePassword(currentPassword, nextPassword) {
      if (state.backend === 'firebase') return cloud.changePassword(currentPassword, nextPassword);
      throw new Error('Password changes need the Firebase backend.');
    },

    async changeEmail(email, password) {
      if (state.backend === 'firebase') return cloud.changeEmail(email, password);
      throw new Error('Email changes need the Firebase backend.');
    },

    async sendPasswordReset(email) {
      if (state.backend === 'firebase') return cloud.sendPasswordReset(email);
      throw new Error('Password reset emails need the Firebase backend.');
    },
  };

  async function restoreSession() {
    if (state.backend === 'firebase') {
      state.user = cloud.user();
      return;
    }
    if (state.backend !== 'local') return;

    state.token = localStorage.getItem(TOKEN_KEY);
    if (!state.token) return;
    try {
      const data = await api('api/session');
      state.user = { username: data.username };
    } catch (error) {
      state.token = null;
      localStorage.removeItem(TOKEN_KEY);
    }
  }

  function mergeProfiles(list) {
    const incoming = Array.isArray(list) ? list : [];
    if (!incoming.length) return;
    const byUid = { ...state.profileByUid };
    const byName = { ...state.profileByName };
    const byKey = new Map();
    state.profiles.forEach((profile) => {
      if (profile && profile.username) byKey.set(profile.uid || profile.username.toLowerCase(), profile);
    });
    incoming.forEach((profile) => {
      if (!profile || !profile.username) return;
      byName[String(profile.username).toLowerCase()] = profile;
      if (profile.uid) {
        byUid[profile.uid] = profile;
        byKey.set(profile.uid, profile);
      } else {
        byKey.set('name:' + profile.username.toLowerCase(), profile);
      }
    });
    state.profiles = Array.from(byKey.values());
    state.profileByUid = byUid;
    state.profileByName = byName;
  }

  function derivedProfilesFromPosts() {
    const map = new Map();
    state.posts.forEach((post) => {
      const key = String(post.author || '').toLowerCase();
      if (!key || map.has(key)) return;
      map.set(key, {
        uid: post.authorUid || 'local:' + key,
        username: post.author,
        bio: '',
        photo: '',
        instagram: post.instagram || '',
        linkedin: post.linkedin || '',
        accent: 'violet',
        createdAt: post.createdAt,
      });
    });
    return Array.from(map.values());
  }

  /** Fetch only the profiles referenced by the posts on screen. */
  async function loadProfiles(uids) {
    const wanted = Array.from(new Set((uids || []).filter(Boolean)));
    if (!wanted.length) return;
    try {
      mergeProfiles(await Store.listProfiles(wanted));
      state.profilesError = '';
    } catch (error) {
      state.profilesError = error.message;
    }
  }

  async function ensureProfile(name) {
    const clean = String(name || '').trim();
    if (!clean) return null;
    const existing = profileForName(clean);
    if (existing) return existing;
    if (state.backend !== 'firebase') return null;
    try {
      const profile = await Store.getProfileByName(clean);
      if (profile) {
        mergeProfiles([profile]);
        return profile;
      }
    } catch (error) {
      state.profilesError = error.message;
    }
    return null;
  }

  async function ensureProfilesForPosts(posts) {
    const uids = (posts || [])
      .map((post) => post.authorUid)
      .filter((uid) => uid && !profileForUid(uid));
    if (uids.length) await loadProfiles(uids);
    if (state.user) {
      if (!profileForName(state.user.username) && state.user.profile) {
        mergeProfiles([state.user.profile]);
      }
    }
    if (!state.profiles.length) mergeProfiles(derivedProfilesFromPosts());
  }

  /** Which posts belong on the current route. */
  function feedScope() {
    if (state.profileView) {
      const profile = activeProfile();
      return { authorUid: profile && profile.uid && !String(profile.uid).startsWith('local:') ? profile.uid : '' };
    }
    if (state.mine && state.user) return { authorUid: state.user.uid || '' };
    if (state.section !== 'all') return { section: state.section };
    return {};
  }

  function feedCacheKey() {
    if (state.profileView) {
      const name = state.profileView === 'me'
        ? ((state.user && state.user.username) || 'me')
        : state.profileView;
      return 'profile:' + String(name).toLowerCase();
    }
    if (state.mine) {
      return 'mine:' + (state.user ? (state.user.uid || state.user.username) : 'guest');
    }
    if (state.section !== 'all') return 'section:' + state.section;
    return 'all';
  }

  function rememberFeed(key, posts, cursor, hasMore) {
    state.feedCache.set(key, {
      posts: posts.slice(),
      cursor: cursor || null,
      hasMore: Boolean(hasMore),
      savedAt: Date.now(),
    });
  }

  function applyCachedFeed(entry) {
    state.posts = entry.posts.slice();
    state.postsCursor = entry.cursor || null;
    state.postsHasMore = Boolean(entry.hasMore);
  }

  /** Keep cached shelves in sync after a vote or an edit. */
  function updateCachedPost(post) {
    if (!post || !post.id) return;
    state.feedCache.forEach((entry) => {
      const index = entry.posts.findIndex((item) => item.id === post.id);
      if (index !== -1) entry.posts[index] = { ...entry.posts[index], ...post };
    });
  }

  function removeCachedPost(id) {
    state.feedCache.forEach((entry) => {
      entry.posts = entry.posts.filter((post) => post.id !== id);
    });
  }

  function invalidateFeedCache() {
    state.feedCache.clear();
  }

  async function loadPosts(options) {
    const opts = options || {};
    const append = Boolean(opts.append) && Boolean(state.postsCursor) && !opts.reset;
    const scope = feedScope();
    const key = feedCacheKey();
    const result = await Store.listPosts({
      limit: FEED_PAGE_SIZE,
      cursor: append ? state.postsCursor : null,
      authorUid: scope.authorUid || null,
      section: scope.section || null,
    });

    // A newer route started while this request was in flight. Drop the stale
    // answer instead of letting it overwrite the shelf the user is on.
    if (opts.token && opts.token !== routeLoadToken) return false;

    let nextPosts = result.posts;
    if (append) {
      const seen = new Set(state.posts.map((post) => post.id));
      nextPosts = state.posts.concat(result.posts.filter((post) => !seen.has(post.id)));
    }

    state.posts = nextPosts;
    state.postsCursor = result.cursor || null;
    state.postsHasMore = Boolean(result.hasMore) && !scope.authorUid && !scope.section;
    await ensureProfilesForPosts(result.posts);
    rememberFeed(key, nextPosts, state.postsCursor, state.postsHasMore);
    return true;
  }

  async function loadStats(options) {
    const force = Boolean(options && options.force);
    const now = Date.now();
    // Stats are decorative. Reuse a recent answer instead of reading Firestore
    // again on every navigation.
    if (!force && state.statsFetchedAt && now - state.statsFetchedAt < 120000) return false;
    try {
      const stats = await Store.stats();
      const next = {
        posts: Number(stats.posts) || 0,
        profiles: Number(stats.profiles) || 0,
      };
      const changed = next.posts !== state.stats.posts || next.profiles !== state.stats.profiles;
      state.stats = next;
      state.statsFetchedAt = now;
      return changed;
    } catch (error) {
      /* stats are decorative; never block the feed */
      return false;
    }
  }

  /** Warm one section shelf in the background. De-duplicates in-flight work. */
  function prefetchSection(id) {
    if (!id || id === 'all' || state.backend === 'none') return;
    const key = 'section:' + id;
    if (state.feedCache.has(key) || prefetching.has(key)) return;
    prefetching.add(key);
    Store.listPosts({
      limit: FEED_PAGE_SIZE,
      cursor: null,
      authorUid: null,
      section: id,
    })
      .then(async (result) => {
        if (!result || state.feedCache.has(key)) return;
        await ensureProfilesForPosts(result.posts);
        if (state.feedCache.has(key)) return;
        rememberFeed(key, result.posts, null, false);
      })
      .catch(() => {
        /* prefetch is an optimisation; ignore failures */
      })
      .then(() => prefetching.delete(key));
  }

  /** Hovering or focusing a shelf warms it before the click lands. */
  function onSectionIntent(event) {
    const target = event.target;
    const button = target && target.closest && target.closest('[data-action="section"]');
    if (!button) return;
    prefetchSection(button.dataset.section);
  }

  /** Warm the other section shelves so the first switch feels immediate. */
  function prefetchSections() {
    if (state.backend === 'none') return;
    const connection = navigator.connection;
    if (connection && (connection.saveData || /(^|-)2g$/.test(connection.effectiveType || ''))) return;

    const run = () => SECTIONS.forEach((section) => prefetchSection(section.id));
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(run, { timeout: 2500 });
    } else {
      window.setTimeout(run, 800);
    }
  }

  async function loadRouteData() {
    const token = ++routeLoadToken;
    if (state.backend === 'none') {
      state.posts = [];
      return;
    }
    try {
      if (state.mine && !state.user) {
        state.posts = [];
        return;
      }
      if (state.profileView === 'me' && !state.user) {
        state.posts = [];
        return;
      }
      if (state.profileView) {
        const name = state.profileView === 'me'
          ? (state.user && state.user.username)
          : state.profileView;
        if (name) await ensureProfile(name);
        if (token !== routeLoadToken) return;
      }
      if (state.postViewId) {
        await loadPostView(state.postViewId);
        if (token !== routeLoadToken) return;
      } else {
        const cached = state.feedCache.get(feedCacheKey());
        if (cached) {
          // Paint the remembered shelf straight away, then revalidate quietly
          // if it has aged. The page never waits on the network twice.
          applyCachedFeed(cached);
          state.loadError = '';
          if (Date.now() - cached.savedAt < FEED_CACHE_TTL) return;
          loadPosts({ reset: true, token })
            .then((applied) => {
              if (!applied || token !== routeLoadToken) return;
              render();
            })
            .catch(() => {
              /* keep the cached shelf if the refresh fails */
            });
          return;
        }
        const applied = await loadPosts({ reset: true, token });
        if (!applied || token !== routeLoadToken) return;
      }
      state.loadError = '';
    } catch (error) {
      if (token !== routeLoadToken) return;
      state.posts = [];
      state.loadError = error.message;
    }
  }

  async function boot() {
    bindEvents();
    parseRoute();
    state.activeRouteKey = currentRouteKey();
    await chooseBackend();
    await restoreSession();

    if (state.user && state.user.profile) mergeProfiles([state.user.profile]);

    if (state.backend !== 'none') {
      try {
        await loadRouteData();
      } catch (error) {
        state.loadError = error.message;
      }
    }

    state.ready = true;

    // Paint once with the route data we just loaded. Stats then update their
    // own small surfaces instead of triggering a second full render.
    render();

    if (state.backend === 'firebase' && cloud) {
      cloud.onChange((user) => {
        const previousUid = state.user && state.user.uid;
        const nextUid = user && user.uid;
        state.user = user;
        if (user && user.profile) mergeProfiles([user.profile]);
        if (previousUid === nextUid) {
          render();
          return;
        }
        clearActivity();
        invalidateFeedCache();
        loadRouteData()
          .then(() => {
            render();
            scheduleActivityBadge();
          })
          .catch((error) => toast(error.message || 'Could not refresh the feed.', 'error'));
      });
    }

    if (state.backend !== 'none') {
      loadStats().then((changed) => {
        if (changed) renderStatsSurfaces();
      });
    }

    scheduleActivityBadge();
    document.body.classList.remove('is-loading');
    document.dispatchEvent(new Event('storyforge:ready'));
    prefetchSections();
  }

  /* ------------------------------------------------------------------------
     Filtering
     ------------------------------------------------------------------------ */

  function activeProfileName() {
    if (!state.profileView) return null;
    if (state.profileView === 'me') return state.user ? state.user.username : 'me';
    return state.profileView;
  }

  function activeProfile() {
    const name = activeProfileName();
    if (!name || name === 'me') return null;
    const profile = profileForName(name);
    if (profile) return profile;
    const hasPosts = state.posts.some(
      (post) => String(post.author || '').toLowerCase() === name.toLowerCase()
    );
    if (!hasPosts) return null;
    return {
      uid: '',
      username: name,
      bio: '',
      photo: '',
      instagram: '',
      linkedin: '',
      accent: 'violet',
      createdAt: '',
    };
  }

  function visiblePosts() {
    const query = foldGame(state.query.trim());
    let list = state.posts.slice();
    const active = activeProfileName();

    if (active) {
      const profile = activeProfile();
      list = profile ? postsForProfile(profile) : [];
    } else if (state.section !== 'all') {
      list = list.filter((post) => post.section === state.section);
    }

    if (state.mine && state.user && !active) {
      list = list.filter((post) => {
        if (state.user.uid && post.authorUid) return post.authorUid === state.user.uid;
        return String(post.author).toLowerCase() === state.user.username.toLowerCase();
      });
    }

    if (query) {
      list = list.filter((post) => {
        const section = SECTION_MAP[post.section];
        const profile = profileForPost(post);
        return foldGame([
          post.title,
          post.body,
          post.author,
          post.game || '',
          post.game ? gameHaystack(post.game) : '',
          profile ? profile.username : '',
          profile ? profile.bio : '',
          section ? section.name : '',
        ].join(' ')).includes(query);
      });
    }

    if (state.sort === 'top') {
      list.sort((a, b) => scoreOf(b) - scoreOf(a) || new Date(b.createdAt) - new Date(a.createdAt));
    } else {
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    return list;
  }

  /* ------------------------------------------------------------------------
     Rendering
     ------------------------------------------------------------------------ */

  function render() {
    renderHeader();
    renderMobileNav();
    renderHero();
    renderSectionBar();
    renderProfileView();
    renderPage();
    renderPostView();
    renderFeed();
    renderSidebar();
    renderStatusBanner();

    let title = 'Storyforge — a home for imagined worlds';
    let description = 'Storyforge is a community for poetry, reimagined game endings, original stories and creation ideas. Join, write, and find your people.';
    if (state.page && LEGAL_PAGES[state.page]) {
      title = LEGAL_PAGES[state.page].title + ' — Storyforge';
      description = LEGAL_PAGES[state.page].intro;
    } else if (state.postViewId) {
      const view = state.postView;
      if (view && view.post) {
        title = view.post.title + ' — Storyforge';
        description = excerpt(view.post.body) || description;
      } else {
        title = 'Story — Storyforge';
      }
    } else if (state.profileView) {
      const name = activeProfileName();
      title = name && name !== 'me'
        ? '@' + name + ' — Storyforge'
        : 'My profile — Storyforge';
      const profile = activeProfile();
      if (profile && profile.bio) description = profile.bio;
    } else if (state.mine) {
      title = 'My shelf — Storyforge';
    } else if (state.section !== 'all') {
      title = SECTION_MAP[state.section].name + ' — Storyforge';
      description = SECTION_MAP[state.section].tagline + '. ' + description;
    }

    document.title = title;
    setMeta(title, description);
  }

  /** Refresh only the small surfaces that show community totals. */
  function renderStatsSurfaces() {
    renderHero();
    renderSidebar();
  }

  function setMeta(title, description) {
    const set = (selector, attribute, value) => {
      const element = document.querySelector(selector);
      if (element) element.setAttribute(attribute, value);
    };
    const short = String(description || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    const url = window.location.origin + window.location.pathname + window.location.hash;
    set('meta[name="description"]', 'content', short);
    set('meta[property="og:title"]', 'content', title);
    set('meta[property="og:description"]', 'content', short);
    set('meta[property="og:url"]', 'content', url);
    set('meta[property="og:type"]', 'content', state.postViewId ? 'article' : 'website');
    set('meta[name="twitter:title"]', 'content', title);
    set('meta[name="twitter:description"]', 'content', short);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.setAttribute('href', url);
  }

  function renderStatusBanner() {
    const banner = $('#status-banner');
    if (!banner) return;

    let message = '';
    let tone = 'warn';
    if (state.backend === 'none') {
      message =
        '<strong>No database connected.</strong> Accounts and posts need a free Firebase project. ' +
        '<button type="button" class="banner-link" data-action="setup">Open the setup guide</button>';
    } else if (needsVerification()) {
      message =
        '<strong>Verify your email to publish.</strong> We sent a link to ' + esc(state.user.email || 'your inbox') + '. ' +
        '<button type="button" class="banner-link" data-action="verify-email">Resend or check</button>';
    } else if (state.backendError) {
      message = '<strong>Database problem.</strong> ' + esc(state.backendError);
      tone = 'error';
    } else if (isLegacyAccount()) {
      message =
        '<strong>Add a real email to your account.</strong> It still uses an old internal address, so verification and password-reset mail cannot reach you. ' +
        '<button type="button" class="banner-link" data-action="account">Open account settings</button>';
      tone = 'warn';
    }

    const dismissed = sessionStorage.getItem('storyforge.banner.dismissed') === '1';
    const show = Boolean(message) && !(dismissed && state.backend !== 'none');
    banner.hidden = !show;
    banner.dataset.tone = tone;
    if (!show) return;

    const text = banner.querySelector('.banner-text');
    if (text) text.innerHTML = message;
    const close = banner.querySelector('.demo-close');
    if (close) close.hidden = state.backend === 'none';
  }

  function renderHeader() {
    const area = $('#auth-area');
    if (!area) return;

    if (state.user) {
      const name = state.user.username;
      const profile = profileForName(name) || state.user.profile;
      area.innerHTML =
        '<div class="user-chip">' +
        avatarButtonHtml(name, 'sm', 'header-avatar') +
        '<button type="button" class="user-name user-name-btn" data-action="open-profile" data-username="' + esc(name) + '" title="Your profile">@' + esc(name) + '</button>' +
        authorBadgesHtml(name, true) +
        notificationButtonHtml() +
        '<button type="button" class="icon-btn" data-action="account" title="Profile &amp; account settings" aria-label="Profile and account settings">' + ICONS.settings + '</button>' +
        '<button type="button" class="icon-btn" data-action="logout" title="Log out" aria-label="Log out">' + ICONS.logout + '</button>' +
        '</div>';
    } else {
      area.innerHTML =
        '<button type="button" class="btn btn-ghost" data-action="login">Log in</button>' +
        '<button type="button" class="btn btn-primary" data-action="signup"><span>Join<span class="hide-sm"> the forge</span></span></button>';
    }

    const activeNav = state.page
      ? 'legal'
      : state.profileView
        ? 'profile'
        : state.mine
          ? 'mine'
          : 'feed';
    $$('.nav-link').forEach((link) => {
      const nav = link.dataset.nav;
      if (!nav) return;
      link.classList.toggle('is-active', nav === activeNav);
    });

    $$('.mobile-nav-link').forEach((link) => {
      const nav = link.dataset.nav;
      if (!nav) return;
      link.classList.toggle('is-active', nav === activeNav);
    });
    updateActivityDots();
  }

  function renderMobileNav() {
    const activeNav = state.page
      ? 'legal'
      : state.profileView
        ? 'profile'
        : state.mine
          ? 'mine'
          : 'feed';
    $$('.mobile-nav-link').forEach((link) => {
      const nav = link.dataset.nav;
      if (!nav) return;
      link.classList.toggle('is-active', nav === activeNav);
    });
    updateActivityDots();
  }

  /* ------------------------------------------------------------------------
     Activity: replies to you and upvotes on your posts
     ------------------------------------------------------------------------ */

  const ACTIVITY_SEEN_KEY = 'storyforge.activity.seen';
  const ACTIVITY_BADGE_KEY = 'storyforge.activity.badge';
  const ACTIVITY_CACHE_MS = 3 * 60 * 1000;
  const ACTIVITY_BADGE_MS = 5 * 60 * 1000;
  const ACTIVITY_POST_LIMIT = 12;
  const ACTIVITY_REPLY_LIMIT = 40;

  function readStoredJson(storage, key) {
    try {
      return JSON.parse(storage.getItem(key) || 'null');
    } catch (error) {
      return null;
    }
  }

  function writeStoredJson(storage, key, value) {
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch (error) {
      /* private mode or a full quota — the UI still works without the cache */
    }
  }

  function activitySeenFor(uid) {
    const all = readStoredJson(localStorage, ACTIVITY_SEEN_KEY) || {};
    return all[uid] || { repliesAt: 0, upvotes: 0 };
  }

  function latestCommentTime(comments) {
    return (comments || []).reduce((latest, comment) => {
      const time = new Date(comment.createdAt || 0).getTime();
      return Number.isFinite(time) && time > latest ? time : latest;
    }, 0);
  }

  function setActivityUnread(count) {
    state.activityUnread = Math.max(0, Number(count) || 0);
    updateActivityDots();
  }

  function updateActivityDots() {
    const unread = state.activityUnread;
    const bell = $('#notify-btn');
    if (bell) {
      bell.classList.toggle('has-unread', unread > 0);
      bell.setAttribute(
        'aria-label',
        unread > 0 ? 'Activity, ' + unread + ' unread' : 'Activity — replies and upvotes'
      );
      let dot = bell.querySelector('.notify-dot');
      if (unread > 0) {
        if (!dot) {
          dot = document.createElement('span');
          dot.className = 'notify-dot';
          dot.setAttribute('aria-hidden', 'true');
          bell.appendChild(dot);
        }
        dot.textContent = unread > 9 ? '9+' : String(unread);
      } else if (dot) {
        dot.remove();
      }
    }

    const mobileDot = $('#mobile-activity-dot');
    if (mobileDot) {
      mobileDot.hidden = unread === 0;
      mobileDot.textContent = unread > 9 ? '9+' : String(unread);
    }
  }

  function notificationButtonHtml() {
    const unread = state.activityUnread;
    return (
      '<button type="button" id="notify-btn" class="icon-btn notify-btn' +
        (unread > 0 ? ' has-unread' : '') +
        '" data-action="notifications" title="Activity — replies and upvotes" aria-label="' +
        (unread > 0 ? 'Activity, ' + unread + ' unread' : 'Activity — replies and upvotes') +
        '">' + ICONS.bell +
        (unread > 0
          ? '<span class="notify-dot" aria-hidden="true">' + (unread > 9 ? '9+' : unread) + '</span>'
          : '') +
      '</button>'
    );
  }

  /**
   * A cheap, deferred badge check. It only asks for comments that mention the
   * signed-in writer, so opening the site does not fetch every post again.
   * The result is cached in sessionStorage for five minutes.
   */
  async function refreshActivityBadge(force) {
    if (!state.user || state.backend !== 'firebase') {
      setActivityUnread(0);
      return;
    }
    const uid = state.user.uid;
    const cacheKey = ACTIVITY_BADGE_KEY + '.' + uid;
    const cached = readStoredJson(sessionStorage, cacheKey);
    if (!force && cached && Date.now() - Number(cached.checkedAt || 0) < ACTIVITY_BADGE_MS) {
      setActivityUnread(Number(cached.newCount) || 0);
      return;
    }
    try {
      const replies = await Store.listCommentsForUser(uid, 20);
      if (!state.user || state.user.uid !== uid) return;
      const seen = activitySeenFor(uid);
      const cutoff = Number(seen.repliesAt) || 0;
      const count = (replies || []).filter(
        (comment) => !comment.deletedAt && new Date(comment.createdAt || 0).getTime() > cutoff
      ).length;
      writeStoredJson(sessionStorage, cacheKey, {
        checkedAt: Date.now(),
        latestAt: latestCommentTime(replies),
        newCount: count,
      });
      setActivityUnread(count);
    } catch (error) {
      /* A badge is a nicety; never block the page on it. */
    }
  }

  function scheduleActivityBadge() {
    if (!state.user || state.backend !== 'firebase') {
      setActivityUnread(0);
      return;
    }
    const run = () => {
      refreshActivityBadge().catch(() => {});
    };
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(run, { timeout: 5000 });
    } else {
      window.setTimeout(run, 2200);
    }
  }

  function clearActivity() {
    state.activity = null;
    state.activityGeneratedAt = 0;
    state.activityError = '';
    setActivityUnread(0);
    if (state.user) {
      try {
        sessionStorage.removeItem(ACTIVITY_BADGE_KEY + '.' + state.user.uid);
      } catch (error) {
        /* ignore */
      }
    }
  }

  async function loadActivity(options) {
    const opts = options || {};
    if (!state.user) return null;
    if (!opts.force && state.activity &&
        Date.now() - state.activityGeneratedAt < ACTIVITY_CACHE_MS) {
      return state.activity;
    }

    const uid = state.user.uid;
    const username = state.user.username;
    const [mine, replies] = await Promise.all([
      state.backend === 'firebase'
        ? Store.listPosts({ authorUid: uid, limit: ACTIVITY_POST_LIMIT, activity: true })
        : Promise.resolve({
            posts: state.posts.filter((post) => post.authorUid === uid ||
              String(post.author || '').toLowerCase() === String(username).toLowerCase()),
          }),
      state.backend === 'firebase'
        ? Store.listCommentsForUser(uid, ACTIVITY_REPLY_LIMIT)
        : Promise.resolve([]),
    ]);

    const myPosts = ((mine && mine.posts) || []).filter((post) => !post.deletedAt);
    const replyList = (replies || [])
      .filter((comment) => !comment.deletedAt && comment.authorUid !== uid)
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    const voteKeys = [];
    myPosts.forEach((post) => {
      Object.keys(post.votes || {}).forEach((key) => {
        if (post.votes[key] && key !== uid && key !== username) voteKeys.push(key);
      });
    });
    const uniqueVoteKeys = Array.from(new Set(voteKeys));
    if (uniqueVoteKeys.length) {
      try {
        await loadProfiles(uniqueVoteKeys);
      } catch (error) {
        /* profiles are nice to have, votes still render */
      }
    }

    const upvoteGroups = myPosts
      .map((post) => {
        const voters = Object.keys(post.votes || {})
          .filter((key) => post.votes[key] && key !== uid && key !== username)
          .map((key) => {
            const profile = profileForUid(key) || profileForName(key);
            return { key, name: (profile && profile.username) || '' };
          });
        return { post, voters };
      })
      .filter((group) => group.voters.length)
      .sort((a, b) => new Date(b.post.createdAt || 0) - new Date(a.post.createdAt || 0));

    const totalUpvotes = upvoteGroups.reduce((total, group) => total + group.voters.length, 0);
    const data = {
      myPosts,
      replies: replyList,
      upvoteGroups,
      totalUpvotes,
      generatedAt: Date.now(),
    };
    state.activity = data;
    state.activityGeneratedAt = data.generatedAt;
    state.activityError = '';
    return data;
  }

  function markActivitySeen(uid, data) {
    const all = readStoredJson(localStorage, ACTIVITY_SEEN_KEY) || {};
    all[uid] = {
      repliesAt: latestCommentTime(data.replies || []),
      upvotes: data.totalUpvotes || 0,
      seenAt: Date.now(),
    };
    writeStoredJson(localStorage, ACTIVITY_SEEN_KEY, all);
    writeStoredJson(sessionStorage, ACTIVITY_BADGE_KEY + '.' + uid, {
      checkedAt: Date.now(),
      latestAt: all[uid].repliesAt,
      newCount: 0,
    });
  }

  function activityPostTitle(postId, data) {
    const collection = [
      ...(data.myPosts || []),
      ...state.posts,
      state.postView && state.postView.post ? state.postView.post : null,
    ].filter(Boolean);
    const post = collection.find((entry) => entry.id === postId);
    return post ? post.title : '';
  }

  function voterNamesHtml(voters) {
    if (!voters.length) return '';
    const shown = voters.slice(0, 6);
    return shown.map((voter) => (
      voter.name
        ? '<span class="activity-voter">' + avatarButtonHtml(voter.name, 'xs') +
            authorButtonHtml(voter.name) + '</span>'
        : '<span class="activity-voter activity-reader">' + ICONS.user + 'A reader</span>'
    )).join('') +
      (voters.length > shown.length
        ? '<span class="activity-more">+' + (voters.length - shown.length) + ' more</span>'
        : '');
  }

  function activityPanelHtml(data, seenBefore) {
    const replies = data.replies || [];
    const groups = data.upvoteGroups || [];
    const replyCutoff = Number((seenBefore && seenBefore.repliesAt) || 0);
    const newReplies = replies.filter(
      (comment) => new Date(comment.createdAt || 0).getTime() > replyCutoff
    ).length;
    const newUpvotes = Math.max(0, (data.totalUpvotes || 0) - Number((seenBefore && seenBefore.upvotes) || 0));

    const replyItems = replies.length
      ? replies.slice(0, 30).map((comment) => {
          const isNew = new Date(comment.createdAt || 0).getTime() > replyCutoff;
          const title = activityPostTitle(comment.postId, data);
          return (
            '<li class="activity-item' + (isNew ? ' is-new' : '') + '">' +
              avatarButtonHtml(comment.author, 'xs') +
              '<div class="activity-copy">' +
                '<div class="activity-line">' +
                  authorButtonHtml(comment.author) +
                  (isNew ? '<span class="activity-new">New</span>' : '') +
                  '<span class="time">' + timeAgo(comment.createdAt) + '</span>' +
                '</div>' +
                '<p class="activity-excerpt">' + esc(excerpt(comment.body)) + '</p>' +
                '<a class="activity-link" href="#/post/' + esc(comment.postId) +
                  '" data-action="close-modal">' +
                  (title ? 'on “' + esc(title) + '”' : 'Open the story') + ICONS.arrowRight +
                '</a>' +
              '</div>' +
            '</li>'
          );
        }).join('')
      : '<li class="activity-empty">No replies yet. When someone answers your words, they will appear here.</li>';

    const upvoteItems = groups.length
      ? groups.map((group) => (
          '<li class="activity-item">' +
            '<div class="activity-copy activity-copy-wide">' +
              '<div class="activity-line">' +
                '<a class="activity-link strong" href="#/post/' + esc(group.post.id) +
                  '" data-action="close-modal">' + esc(group.post.title) + '</a>' +
                '<span class="time">' + plural(group.voters.length, 'upvote', 'upvotes') + '</span>' +
              '</div>' +
              '<div class="activity-voters">' + voterNamesHtml(group.voters) + '</div>' +
            '</div>' +
          '</li>'
        )).join('')
      : '<li class="activity-empty">No upvotes yet. Share a story and the first one will land here.</li>';

    return (
      '<div class="activity-summary">' +
        '<span class="activity-stat">' + ICONS.bell + '<strong>' + newReplies + '</strong> new ' +
          (newReplies === 1 ? 'reply' : 'replies') + '</span>' +
        '<span class="activity-stat">' + ICONS.heart + '<strong>' + newUpvotes + '</strong> new ' +
          (newUpvotes === 1 ? 'upvote' : 'upvotes') + '</span>' +
      '</div>' +
      '<section class="activity-section">' +
        '<h3 class="activity-title">' + ICONS.at + ' Replies to you' +
          '<span class="activity-count">' + replies.length + '</span></h3>' +
        '<ul class="activity-list">' + replyItems + '</ul>' +
      '</section>' +
      '<section class="activity-section">' +
        '<h3 class="activity-title">' + ICONS.arrowUp + ' Upvotes on your stories' +
          '<span class="activity-count">' + (data.totalUpvotes || 0) + '</span></h3>' +
        '<ul class="activity-list">' + upvoteItems + '</ul>' +
      '</section>'
    );
  }

  async function openNotifications() {
    if (!state.user) {
      openAuth('login', 'Sign in to see who replied or upvoted.');
      return;
    }
    const previousSeen = activitySeenFor(state.user.uid);
    const panel = openModal(
      '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
      '<p class="eyebrow small">Your activity</p>' +
      '<h2>Who noticed your words</h2>' +
      '<p class="modal-sub">Replies to you and upvotes on your stories. Only you can see this.</p>' +
      '<div id="activity-body" class="activity-body">' +
        '<div class="activity-loading">' +
          '<span class="sk sk-line-1"></span><span class="sk sk-line-2"></span><span class="sk sk-line-3"></span>' +
        '</div>' +
      '</div>',
      { className: 'modal-activity' }
    );

    try {
      const data = await loadActivity({ force: true });
      if (!panel.isConnected) return;
      const body = panel.querySelector('#activity-body');
      if (body) body.innerHTML = activityPanelHtml(data, previousSeen);
      markActivitySeen(state.user.uid, data);
      setActivityUnread(0);
    } catch (error) {
      if (!panel.isConnected) return;
      const body = panel.querySelector('#activity-body');
      if (body) {
        body.innerHTML =
          '<p class="comments-error">' + esc(error.message || 'Could not load your activity.') + '</p>';
      }
    }
  }

  async function openPostActivity() {
    const post = state.postView && state.postView.post;
    if (!post) return;
    const uid = state.user && state.user.uid;
    const username = state.user && state.user.username;
    const voterKeys = Object.keys(post.votes || {}).filter(
      (key) => post.votes[key] && key !== uid && key !== username
    );
    if (voterKeys.length) {
      try {
        await loadProfiles(voterKeys);
      } catch (error) {
        /* names fall back to "A reader" */
      }
    }
    const voters = voterKeys.map((key) => {
      const profile = profileForUid(key) || profileForName(key);
      return { key, name: (profile && profile.username) || '' };
    });
    const comments = ((state.postView.comments || []).filter((comment) => !comment.deletedAt))
      .slice()
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    openModal(
      '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
      '<p class="eyebrow small">Post activity</p>' +
      '<h2>Who lifted this story</h2>' +
      '<p class="modal-sub">Every upvote and reply on “' + esc(post.title) + '”.</p>' +
      '<div class="activity-summary">' +
        '<span class="activity-stat">' + ICONS.arrowUp + '<strong>' + voters.length + '</strong> ' +
          (voters.length === 1 ? 'upvote' : 'upvotes') + '</span>' +
        '<span class="activity-stat">' + ICONS.at + '<strong>' + comments.length + '</strong> ' +
          (comments.length === 1 ? 'reply' : 'replies') + '</span>' +
      '</div>' +
      '<section class="activity-section">' +
        '<h3 class="activity-title">' + ICONS.arrowUp + ' Upvoted by</h3>' +
        '<div class="activity-voters activity-voters-wrap">' +
          (voters.length ? voterNamesHtml(voters) : '<span class="activity-empty-inline">No upvotes yet. Be the first.</span>') +
        '</div>' +
      '</section>' +
      '<section class="activity-section">' +
        '<h3 class="activity-title">' + ICONS.at + ' Replies</h3>' +
        (comments.length
          ? '<ul class="activity-list">' + comments.slice(0, 30).map((comment) => (
              '<li class="activity-item">' +
                avatarButtonHtml(comment.author, 'xs') +
                '<div class="activity-copy">' +
                  '<div class="activity-line">' + authorButtonHtml(comment.author) +
                    '<span class="time">' + timeAgo(comment.createdAt) + '</span></div>' +
                  '<p class="activity-excerpt">' + esc(excerpt(comment.body)) + '</p>' +
                '</div>' +
              '</li>'
            )).join('') + '</ul>'
          : '<p class="activity-empty">No replies yet. Start the conversation below.</p>') +
      '</section>',
      { className: 'modal-activity' }
    );
  }

  function renderHero() {
    const hero = $('#hero');
    if (!hero) return;
    const show =
      !state.profileView && !state.page && !state.mine && !state.postViewId &&
      state.section === 'all' && !state.query.trim();
    hero.hidden = !show;
    if (!show) return;

    const voices = new Set(
      state.posts.map((post) => post.authorUid || String(post.author).toLowerCase())
    ).size;
    const upvotes = state.posts.reduce((total, post) => total + scoreOf(post), 0);
    const stats = $('#hero-stats');
    if (stats) {
      const totalPosts = Math.max(state.stats.posts || 0, state.posts.length);
      const totalVoices = Math.max(state.stats.profiles || 0, voices);
      stats.innerHTML =
        '<div><dt>Stories</dt><dd>' + totalPosts + '</dd></div>' +
        '<div><dt>Voices</dt><dd>' + totalVoices + '</dd></div>' +
        '<div><dt>Upvotes</dt><dd>' + upvotes + '</dd></div>';
    }
  }

  function renderSectionBar() {
    const bar = $('#section-bar');
    if (!bar) return;

    const wrap = bar.closest('.section-bar-wrap');
    const hide = Boolean(state.profileView || state.page || state.postViewId);
    if (wrap) wrap.hidden = hide;
    if (hide) {
      bar.innerHTML = '';
      return;
    }

    const counts = {};
    SECTIONS.forEach((section) => {
      counts[section.id] = 0;
    });
    state.posts.forEach((post) => {
      if (Object.prototype.hasOwnProperty.call(counts, post.section)) counts[post.section] += 1;
    });

    let html =
      '<button type="button" class="pill ' +
      (state.section === 'all' && !state.mine ? 'is-active' : '') +
      '" data-action="section" data-section="all" aria-pressed="' + (state.section === 'all' && !state.mine) + '">' +
      ICONS.sparkles + '<span>All stories</span><span class="pill-count">' +
        Math.max(state.stats.posts || 0, state.posts.length) + '</span></button>';

    html += SECTIONS.map((section) => {
      const active = state.section === section.id && !state.mine;
      return (
        '<button type="button" class="pill ' + (active ? 'is-active' : '') + '" data-action="section" data-section="' + section.id + '" aria-pressed="' + active + '">' +
        ICONS[section.icon] + '<span>' + esc(section.name) + '</span><span class="pill-count">' + counts[section.id] + '</span>' +
        '</button>'
      );
    }).join('');

    if (state.user) {
      const mineCount = visibleMineCount();
      html +=
        '<button type="button" class="pill ' + (state.mine ? 'is-active' : '') + '" data-action="mine" aria-pressed="' + state.mine + '">' +
        ICONS.bookmark + '<span>My shelf</span><span class="pill-count">' + mineCount + '</span></button>';
    }

    bar.innerHTML = html;
  }

  function visibleMineCount() {
    if (!state.user) return 0;
    return state.posts.filter((post) => {
      if (state.user.uid && post.authorUid) return post.authorUid === state.user.uid;
      return String(post.author || '').toLowerCase() === state.user.username.toLowerCase();
    }).length;
  }

  function postCard(post, index) {
    const section = SECTION_MAP[post.section] || SECTIONS[0];
    const score = scoreOf(post);
    const mineVote = myVoteFor(post);
    const deletable = canDeletePost(post);
    const author = displayNameForPost(post);
    const authorProfile = profileForPost(post);
    const deleteLabel = isOwner() && !isOwnerName(author) ? 'Delete as owner' : 'Delete';

    return (
      '<article class="post-card accent-' + section.accent + '" data-action="open-post" data-id="' + esc(post.id) + '" tabindex="0" role="button" aria-label="Open ' + esc(post.title) + '" style="animation-delay:' + Math.min(index * 35, 210) + 'ms">' +
        '<div class="vote-col">' +
          '<button type="button" class="vote-btn ' + (mineVote === 1 ? 'is-voted' : '') + '" data-action="vote" data-id="' + esc(post.id) + '" data-section="' + esc(post.section) + '" aria-label="Upvote this post" aria-pressed="' + (mineVote === 1) + '">' + ICONS.arrowUp + '</button>' +
          '<span class="score" aria-label="' + score + ' upvotes">' + score + '</span>' +
        '</div>' +
        '<div class="post-body">' +
          '<div class="post-meta">' +
            '<span class="badge badge-' + section.accent + '">' + ICONS[section.icon] + esc(section.name) + '</span>' +
            gameBadgeHtml(post.game) +
            '<span class="meta-dot"></span>' +
            '<span class="time">' + timeAgo(post.createdAt) + '</span>' +
          '</div>' +
          '<h3 class="post-title">' + esc(post.title) + '</h3>' +
          '<p class="post-excerpt">' + esc(excerpt(post.body)) + '</p>' +
          '<footer class="post-foot">' +
            avatarButtonHtml(author, 'xs') +
            authorButtonHtml(author) +
            authorBadgesHtml(author) +
            contactLinksHtml(authorProfile, post) +
            '<span class="read-more">Read ' + ICONS.arrowRight + '</span>' +
            (deletable
              ? '<button type="button" class="card-delete" data-action="delete-post" data-compact="1" data-id="' + esc(post.id) + '" data-section="' + esc(post.section) + '" data-label="' + esc(deleteLabel) + '" title="' + esc(deleteLabel) + '" aria-label="' + esc(deleteLabel) + '">' + ICONS.trash + '</button>'
              : '') +
          '</footer>' +
        '</div>' +
      '</article>'
    );
  }

  function skeletonCard() {
    return (
      '<div class="skeleton">' +
        '<div class="sk sk-vote"></div>' +
        '<div class="sk-lines"><div class="sk sk-line-1"></div><div class="sk sk-line-2"></div><div class="sk sk-line-3"></div></div>' +
      '</div>'
    );
  }

  function emptyState() {
    const query = state.query.trim();
    let title = 'The forge is quiet';
    let text = 'No stories have landed here yet. Be the first to light the fire.';
    let action = '<button type="button" class="btn btn-primary" data-action="compose">Write the first post</button>';

    if (query) {
      title = 'Nothing matches that search';
      text = 'No titles, lines, writers or games matched “' + esc(query) + '”. Try a shorter search.';
      action = '<button type="button" class="btn btn-ghost" data-action="clear-search">Clear search</button>';
    } else if (state.profileView) {
      const profile = activeProfile();
      const self = profile && state.user && (
        (profile.uid && state.user.uid === profile.uid) ||
        profile.username.toLowerCase() === state.user.username.toLowerCase()
      );
      title = self ? 'Your page is still blank' : 'No stories yet';
      text = self
        ? 'You have not published anything yet. The first line is the hardest — and the most fun.'
        : '@' + (profile ? profile.username : 'this writer') + ' has not published a piece yet.';
      action = self
        ? '<button type="button" class="btn btn-primary" data-action="compose">Write your first post</button>'
        : '<a class="btn btn-ghost" href="#/">Back to the feed</a>';
    } else if (state.mine) {
      title = 'Your shelf is waiting';
      text = 'You have not shared anything yet. Put a piece of your world out there.';
      action = '<button type="button" class="btn btn-primary" data-action="compose">Write a post</button>';
    } else if (state.section !== 'all') {
      const section = SECTION_MAP[state.section];
      title = 'No ' + section.name.toLowerCase() + ' yet';
      text = 'This shelf is empty for now. Start it with something only you could write.';
      action = '<button type="button" class="btn btn-primary" data-action="compose">Post in ' + esc(section.name) + '</button>';
    }

    return (
      '<div class="empty">' +
        '<span class="empty-icon">' + ICONS.feather + '</span>' +
        '<h3>' + title + '</h3>' +
        '<p>' + text + '</p>' +
        action +
      '</div>'
    );
  }

  function profileSocialHtml(profile) {
    const links = [];
    if (profile.instagram) {
      links.push(
        '<a class="profile-social social-instagram" href="' + esc(instagramUrl(profile.instagram)) +
        '" target="_blank" rel="noopener noreferrer" title="Instagram">' + ICONS.instagram +
        '<span>@' + esc(profile.instagram) + '</span></a>'
      );
    }
    if (profile.linkedin) {
      links.push(
        '<a class="profile-social social-linkedin" href="' + esc(linkedinUrl(profile.linkedin)) +
        '" target="_blank" rel="noopener noreferrer" title="LinkedIn">' + ICONS.linkedin +
        '<span>' + esc(profile.linkedin) + '</span></a>'
      );
    }
    return links.length ? '<div class="profile-socials">' + links.join('') + '</div>' : '';
  }

  function profileBannerHtml(profile, count) {
    const owner = isOwnerName(profile.username);
    const founder = isFounderName(profile.username);
    const tier = badgeForCount(count);

    if (owner) {
      return (
        '<div class="profile-banner banner-owner" aria-label="Owner banner">' +
          '<span class="banner-icon">' + ICONS.crown + '</span>' +
          '<span class="banner-copy"><strong>' + (founder ? 'Owner &amp; Dev' : 'Owner') +
            '</strong><span>' + (founder ? 'Keeper of the forge' : 'Co-keeper of the forge') + '</span></span>' +
          '<span class="banner-tag">Storyforge</span>' +
        '</div>'
      );
    }

    if (!tier) return '';

    const taglines = {
      inkling: 'First words in the forge',
      storysmith: 'Worlds are taking shape',
      loremaster: 'Keeper of many tales',
      legend: 'The anvil remembers',
    };

    return (
      '<div class="profile-banner banner-' + tier.key + '" aria-label="' + esc(tier.name) + ' banner">' +
        '<span class="banner-icon">' + ICONS[tier.icon] + '</span>' +
        '<span class="banner-copy"><strong>' + esc(tier.name) + '</strong><span>' +
          esc(taglines[tier.key] || 'A voice in the forge') + '</span></span>' +
        '<span class="banner-tag">' + tier.min + '+ stories</span>' +
      '</div>'
    );
  }

  function profileBadgeCard(profile, count) {
    const tier = badgeForCount(count);
    const next = BADGE_TIERS.find((entry) => count < entry.min) || null;
    const previousMin = tier ? tier.min : 0;
    const span = next ? next.min - previousMin : 1;
    const progress = next
      ? Math.max(0, Math.min(100, Math.round(((count - previousMin) / span) * 100)))
      : 100;
    const owner = isOwnerName(profile.username);

    const current =
      (owner ? ownerBadgeHtml(false, profile.username) : '') +
      (tier
        ? tierBadgeHtml(tier)
        : '<span class="chase-none">No writing badge yet</span>');

    const copy = next
      ? plural(Math.max(0, next.min - count), 'post', 'posts') +
        ' to go until ' + next.name + '. ' +
        (count ? 'You have ' + plural(count, 'post', 'posts') + '.' : 'Every legend starts at one.')
      : 'Every writing badge has been earned. The forge will remember.';

    const ladder = BADGE_TIERS.map((entry) => {
      const earned = count >= entry.min;
      const isNext = Boolean(next && next.min === entry.min);
      return (
        '<li class="' + (earned ? 'is-earned ' : '') + (isNext ? 'is-next' : '') + '">' +
          '<span class="chase-dot">' + ICONS[entry.icon] + '</span>' +
          '<span class="chase-name">' + esc(entry.name) + '</span>' +
          '<span class="chase-min">' + entry.min + '+</span>' +
        '</li>'
      );
    }).join('');

    return (
      '<section class="profile-badge-card panel">' +
        '<div class="profile-badge-head">' +
          '<div><p class="eyebrow small">Badge progress</p><h2 class="panel-title">' +
            (next ? 'Next stop: ' + esc(next.name) : 'All badges earned') + '</h2></div>' +
          '<span class="profile-count-badge">' + ICONS.shield + count + '</span>' +
        '</div>' +
        '<div class="chase-current">' + current + '</div>' +
        '<div class="chase-bar" role="img" aria-label="' + progress + '% toward the next badge"><span style="width:' + progress + '%"></span></div>' +
        '<p class="chase-copy">' + esc(copy) + '</p>' +
        '<ul class="chase-tiers">' + ladder + '</ul>' +
      '</section>'
    );
  }

  function renderProfileView() {
    const view = $('#profile-view');
    if (!view) return;

    if (!state.profileView) {
      view.hidden = true;
      view.innerHTML = '';
      return;
    }

    view.hidden = false;
    const name = activeProfileName();

    if (name === 'me' && !state.user) {
      view.innerHTML =
        '<div class="empty profile-missing">' +
          '<span class="empty-icon">' + ICONS.user + '</span>' +
          '<h3>Your profile lives here</h3>' +
          '<p>Log in to see your badges, edit your bio and photo, and manage your account.</p>' +
          '<div class="empty-actions">' +
            '<button type="button" class="btn btn-primary" data-action="login">Log in</button>' +
            '<button type="button" class="btn btn-ghost" data-action="signup">Join the forge</button>' +
          '</div>' +
        '</div>';
      return;
    }

    const profile = activeProfile();
    if (!profile) {
      view.innerHTML =
        '<div class="empty profile-missing">' +
          '<span class="empty-icon">' + ICONS.at + '</span>' +
          '<h3>No writer named @' + esc(name || '') + '</h3>' +
          '<p>That page does not exist yet. The username may have changed, or the account may have been removed.</p>' +
          '<a class="btn btn-ghost" href="#/">Back to the feed</a>' +
        '</div>';
      return;
    }

    const self = Boolean(
      state.user &&
      ((profile.uid && state.user.uid === profile.uid) ||
        profile.username.toLowerCase() === state.user.username.toLowerCase())
    );
    const posts = postsForProfile(profile);
    const count = Math.max(posts.length, Number(profile.postCount) || 0);
    const upvotes = posts.reduce((total, post) => total + scoreOf(post), 0);
    const tier = badgeForCount(count);
    const owner = isOwnerName(profile.username);
    const accentKey = ACCENT_MAP[profile.accent] ? profile.accent : 'violet';
    const bio = profile.bio || (self
      ? 'Your bio is still blank. Tell readers what kind of worlds you like to build.'
      : 'This writer has not added a bio yet.');
    const joined = profile.createdAt ? fullDate(profile.createdAt) : '';
    const badges =
      (owner ? ownerBadgeHtml(false, profile.username) : '') +
      (tier ? tierBadgeHtml(tier) : '') +
      (!owner && !tier ? '<span class="badge badge-muted">New voice</span>' : '');

    view.innerHTML =
      '<section class="profile-hero accent-' + accentKey + '" style="--profile-grad:' +
        accentGradient(profile, profile.username) + '">' +
        '<div class="profile-cover" aria-hidden="true"><span class="profile-glow"></span></div>' +
        profileBannerHtml(profile, count) +
        '<div class="profile-inner">' +
          '<div class="profile-avatar-col">' + avatarHtml(profile.username, 'xl', profile) + '</div>' +
          '<div class="profile-copy">' +
            '<div class="profile-name-row"><h1>@' + esc(profile.username) + '</h1>' +
              '<span class="author-badges">' + badges + '</span></div>' +
            '<p class="profile-bio">' + esc(bio) + '</p>' +
            '<div class="profile-meta">' +
              '<span>' + ICONS.feather + plural(count, 'post', 'posts') + '</span>' +
              '<span>' + ICONS.arrowUp + upvotes + ' upvotes</span>' +
              (joined ? '<span>' + ICONS.sparkles + 'Joined ' + esc(joined) + '</span>' : '') +
            '</div>' +
            profileSocialHtml(profile) +
            '<div class="profile-actions">' +
              (self
                ? '<button type="button" class="btn btn-primary" data-action="edit-profile">' + ICONS.edit + ' Edit profile</button>' +
                  '<button type="button" class="btn btn-ghost" data-action="account">' + ICONS.settings + ' Account &amp; security</button>'
                : '') +
              '<button type="button" class="btn btn-ghost" data-action="share-profile" data-username="' +
                esc(profile.username) + '">' + ICONS.share + ' Share</button>' +
              '<a class="btn btn-ghost" href="#/">' + ICONS.arrowLeft + ' Feed</a>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +
      profileBadgeCard(profile, count);
  }

  function renderPage() {
    const view = $('#page-view');
    const layout = $('.layout');
    if (!view) return;

    const show = Boolean(state.page && LEGAL_PAGES[state.page]);
    view.hidden = !show;
    if (layout) layout.hidden = show || Boolean(state.postViewId);
    if (!show) {
      view.innerHTML = '';
      return;
    }

    const doc = LEGAL_PAGES[state.page];
    const sections = doc.sections.map((section) =>
      '<section class="legal-section">' +
        '<h2>' + esc(section.h) + '</h2>' +
        section.p.map((paragraph) => '<p>' + esc(paragraph) + '</p>').join('') +
      '</section>'
    ).join('');

    view.innerHTML =
      '<article class="legal">' +
        '<a class="legal-back" href="#/">' + ICONS.arrowLeft + ' Back to Storyforge</a>' +
        '<p class="eyebrow small">' + esc(doc.eyebrow) + '</p>' +
        '<h1>' + esc(doc.title) + '</h1>' +
        '<p class="legal-updated">Last updated: ' + esc(doc.updated) + '</p>' +
        '<p class="legal-intro">' + esc(doc.intro) + '</p>' +
        sections +
        '<p class="legal-foot">' + esc(doc.foot) + '</p>' +
        '<div class="legal-nav">' +
          '<a class="btn btn-ghost" href="#/' + (state.page === 'terms' ? 'privacy' : 'terms') + '">' +
            (state.page === 'terms' ? 'Read the Privacy Policy' : 'Read the Terms & Conditions') +
          '</a>' +
          '<a class="btn btn-primary" href="#/">Back to the forge</a>' +
        '</div>' +
      '</article>';
  }

  /* ------------------------------------------------------------------------
     Post page, comments and moderation
     ------------------------------------------------------------------------ */

  async function loadPostView(id) {
    if (state.backend === 'local' && !state.posts.length) {
      try {
        await loadPosts({ reset: true });
      } catch (error) {
        /* the local server may not be running; the normal error path handles it */
      }
    }
    const cached = state.posts.find((entry) => entry.id === id);
    const view = state.postView && state.postView.id === id
      ? state.postView
      : { id, loading: true, post: cached || null, comments: [], commentsError: '', error: '' };
    state.postView = view;
    if (cached) view.post = cached;
    view.loading = !view.post;
    view.error = '';

    try {
      if (!view.post) {
        const post = await Store.getPost(id);
        if (!post) {
          view.error = 'not-found';
          view.loading = false;
          return;
        }
        view.post = post;
      }
      view.loading = false;
      if (view.post.deletedAt) {
        view.error = 'deleted';
        return;
      }
      try {
        view.comments = await Store.listComments(id);
        view.commentsError = '';
      } catch (error) {
        view.comments = [];
        view.commentsError = error.message;
      }
      await ensureProfilesForComments(view.comments);
      await ensureProfilesForPosts([view.post]);
    } catch (error) {
      view.error = error.message;
      view.loading = false;
    }
  }

  async function ensureProfilesForComments(comments) {
    const uids = (comments || [])
      .map((comment) => comment.authorUid)
      .filter((uid) => uid && !profileForUid(uid));
    if (uids.length) await loadProfiles(uids);
    const stubs = (comments || [])
      .filter((comment) => !profileForName(comment.author))
      .map((comment) => ({
        uid: comment.authorUid || '',
        username: comment.author,
        bio: '',
        photo: '',
        instagram: '',
        linkedin: '',
        accent: 'violet',
        createdAt: '',
      }));
    if (stubs.length) mergeProfiles(stubs);
  }

  function canModerateComment() {
    return isOwner();
  }

  function commentFormHtml(postId) {
    if (!state.user) {
      return (
        '<div class="comment-gate">' +
          '<p>Join the conversation — log in to leave a reply.</p>' +
          '<button type="button" class="btn btn-primary" data-action="login">Log in</button>' +
        '</div>'
      );
    }
    if (needsVerification()) {
      return (
        '<div class="comment-gate">' +
          '<p>Verify your email to comment and keep the conversation kind.</p>' +
          '<button type="button" class="btn btn-primary" data-action="verify-email">Verify email</button>' +
        '</div>'
      );
    }
    const replyTarget = state.replyTo
      ? (state.postView.comments || []).find((comment) => comment.id === state.replyTo)
      : null;
    return (
      '<form class="comment-form" id="comment-form" data-post="' + esc(postId) + '" data-parent="' +
        esc(replyTarget ? (replyTarget.parentId || replyTarget.id) : '') + '" novalidate>' +
        (replyTarget
          ? '<div class="replying">Replying to @' + esc(replyTarget.author) +
            ' <button type="button" class="link-btn" data-action="cancel-reply">Cancel</button></div>'
          : '') +
        '<label class="sr-only" for="comment-body">Your comment</label>' +
        '<textarea id="comment-body" name="body" rows="3" maxlength="2000" placeholder="Add to the conversation…" required></textarea>' +
        '<div class="comment-form-foot">' +
          '<span class="comment-hint">' + ICONS.shield + ' Be generous. Inkwell reads along.</span>' +
          '<button type="submit" class="btn btn-primary">Comment</button>' +
        '</div>' +
        '<p class="form-error" id="comment-error" role="alert"></p>' +
      '</form>'
    );
  }

  function commentItemHtml(comment, replies, postId) {
    const self = Boolean(
      state.user &&
      ((comment.authorUid && comment.authorUid === state.user.uid) ||
        String(comment.author).toLowerCase() === state.user.username.toLowerCase())
    );
    const canEdit = self;
    const canDelete = self || canModerateComment();
    const actions =
      '<div class="comment-actions">' +
        (state.user
          ? '<button type="button" class="link-btn" data-action="reply-to" data-id="' + esc(comment.id) + '">Reply</button>'
          : '') +
        (canEdit
          ? '<button type="button" class="link-btn" data-action="edit-comment" data-id="' + esc(comment.id) + '">Edit</button>'
          : '') +
        (canDelete
          ? '<button type="button" class="link-btn danger" data-action="delete-comment" data-id="' + esc(comment.id) + '">Delete</button>'
          : '') +
        (state.user && !self
          ? '<button type="button" class="link-btn" data-action="report-comment" data-id="' + esc(comment.id) +
            '" data-post="' + esc(postId) + '" data-author="' + esc(comment.author) + '">Report</button>'
          : '') +
      '</div>';
    return (
      '<article class="comment" id="comment-' + esc(comment.id) + '">' +
        avatarButtonHtml(comment.author, 'xs') +
        '<div class="comment-main">' +
          '<div class="comment-head">' +
            authorButtonHtml(comment.author) +
            authorBadgesHtml(comment.author, true) +
            '<span class="time">' + timeAgo(comment.createdAt) + '</span>' +
            (comment.editedAt ? '<span class="comment-edited">edited</span>' : '') +
          '</div>' +
          '<div class="comment-body">' + esc(comment.body) + '</div>' +
          actions +
          (replies ? '<div class="comment-replies">' + replies + '</div>' : '') +
        '</div>' +
      '</article>'
    );
  }

  function commentsHtml(postId) {
    const comments = (state.postView.comments || []).filter((comment) => !comment.deletedAt);
    const top = comments.filter((comment) => !comment.parentId);
    const repliesByParent = new Map();
    comments.forEach((comment) => {
      if (!comment.parentId) return;
      const list = repliesByParent.get(comment.parentId) || [];
      list.push(comment);
      repliesByParent.set(comment.parentId, list);
    });
    const list = top.map((comment) => {
      const replies = (repliesByParent.get(comment.id) || [])
        .map((reply) => commentItemHtml(reply, '', postId))
        .join('');
      return commentItemHtml(comment, replies, postId);
    }).join('');

    return (
      '<section class="comments panel" id="comments" aria-labelledby="comments-title">' +
        '<div class="comments-head"><h2 id="comments-title">Conversation</h2>' +
          '<span class="comment-count">' + plural(comments.length, 'reply', 'replies') + '</span></div>' +
        commentFormHtml(postId) +
        (state.postView.commentsError
          ? '<p class="comments-error">' + esc(state.postView.commentsError) + '</p>'
          : '') +
        '<div class="comment-list">' +
          (list || '<p class="comments-empty">No replies yet. Start the conversation.</p>') +
        '</div>' +
      '</section>'
    );
  }

  function renderPostView() {
    const view = $('#post-view');
    if (!view) return;

    if (!state.postViewId) {
      view.hidden = true;
      view.innerHTML = '';
      return;
    }

    view.hidden = false;
    const pv = state.postView;

    if (!pv || pv.loading) {
      view.innerHTML =
        '<div class="post-page-loading">' +
          '<div class="sk sk-line-1"></div><div class="sk sk-line-2"></div>' +
          '<div class="sk sk-line-3"></div>' +
        '</div>';
      return;
    }

    if (pv.error && pv.error !== 'not-found' && pv.error !== 'deleted' && !pv.post) {
      view.innerHTML =
        '<div class="empty post-missing">' +
          '<span class="empty-icon">' + ICONS.alert + '</span>' +
          '<h3>Could not load this story</h3>' +
          '<p>' + esc(pv.error) + '</p>' +
          '<div class="empty-actions">' +
            '<button type="button" class="btn btn-primary" data-action="retry-post" data-id="' + esc(pv.id) + '">Try again</button>' +
            '<a class="btn btn-ghost" href="#/">Back to the feed</a>' +
          '</div>' +
        '</div>';
      return;
    }

    if (pv.error === 'not-found' || pv.error === 'deleted' || !pv.post) {
      view.innerHTML =
        '<div class="empty post-missing">' +
          '<span class="empty-icon">' + ICONS.at + '</span>' +
          '<h3>' + (pv.error === 'deleted' ? 'This story was removed' : 'We could not find that story') + '</h3>' +
          '<p>' + (pv.error === 'deleted'
            ? 'The author or a moderator deleted it. The rest of the forge is still here.'
            : 'The link may be old or mistyped. Head back and find another world.') + '</p>' +
          '<a class="btn btn-primary" href="#/">Back to the feed</a>' +
        '</div>';
      return;
    }

    const post = pv.post;
    const section = SECTION_MAP[post.section] || SECTIONS[0];
    const author = displayNameForPost(post);
    const score = scoreOf(post);
    const voted = myVoteFor(post);
    const deletable = canDeletePost(post);
    const self = Boolean(
      state.user &&
      ((post.authorUid && post.authorUid === state.user.uid) ||
        String(author).toLowerCase() === state.user.username.toLowerCase())
    );
    const reportable = Boolean(state.user && !self);
    const deleteLabel = isOwner() && !isOwnerName(author) ? 'Delete as owner' : 'Delete';

    view.innerHTML =
      '<article class="post-page">' +
        '<a class="legal-back" href="#/">' + ICONS.arrowLeft + ' Back to the feed</a>' +
        '<div class="post-meta">' +
          '<span class="badge badge-' + section.accent + '">' + ICONS[section.icon] + esc(section.name) + '</span>' +
          gameBadgeHtml(post.game) +
          '<span class="meta-dot"></span>' +
          '<span class="time">' + timeAgo(post.createdAt) + '</span>' +
          (post.editedAt ? '<span class="meta-dot"></span><span class="time">Edited ' + timeAgo(post.editedAt) + '</span>' : '') +
        '</div>' +
        '<h1 class="post-page-title">' + esc(post.title) + '</h1>' +
        '<div class="detail-byline">' +
          avatarButtonHtml(author, 'md') +
          '<div class="byline-copy">' +
            '<div class="author-row">' + authorButtonHtml(author) + authorBadgesHtml(author) +
              contactLinksHtml(profileForPost(post), post) + '</div>' +
            '<div class="time">' + fullDate(post.createdAt) + '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-ghost btn-share" data-action="share-post" data-id="' + esc(post.id) + '">' +
            ICONS.share + '<span>Share</span></button>' +
        '</div>' +
        '<div class="post-page-body">' + esc(post.body) + '</div>' +
        '<div class="detail-actions">' +
          '<button type="button" class="btn ' + (voted === 1 ? 'btn-primary' : 'btn-ghost') + ' vote-label" data-action="vote" data-id="' + esc(post.id) + '" data-section="' + esc(post.section) + '" aria-pressed="' + (voted === 1) + '">' +
            ICONS.arrowUp + '<span>' + (voted === 1 ? 'Upvoted' : 'Upvote') + '</span><span>' + score + '</span>' +
          '</button>' +
          '<button type="button" class="btn btn-ghost btn-activity" data-action="post-activity" data-id="' + esc(post.id) + '" title="See who upvoted and replied">' +
            ICONS.bell + '<span>Activity</span><span class="activity-count">' +
              (score + (pv.comments || []).filter((comment) => !comment.deletedAt).length) + '</span>' +
          '</button>' +
          '<span class="spacer"></span>' +
          (deletable
            ? '<button type="button" class="btn btn-ghost" data-action="edit-post" data-id="' + esc(post.id) + '">' + ICONS.edit + ' Edit</button>' +
              '<button type="button" class="btn btn-danger" data-action="delete-post" data-id="' + esc(post.id) + '" data-section="' + esc(post.section) + '" data-label="' + esc(deleteLabel) + '" data-return="1">' + ICONS.trash + ' ' + esc(deleteLabel) + '</button>'
            : '') +
          (reportable
            ? '<button type="button" class="btn btn-ghost" data-action="report-post" data-id="' + esc(post.id) + '" data-author="' + esc(author) + '">' + ICONS.alert + ' Report</button>'
            : '') +
        '</div>' +
      '</article>' +
      commentsHtml(post.id);

    bindCommentForm(view);
  }

  function bindCommentForm(view) {
    const form = view.querySelector('#comment-form');
    if (!form) return;
    const errorBox = form.querySelector('#comment-error');
    const textarea = form.querySelector('textarea[name="body"]');
    if (state.replyTo && textarea) {
      window.setTimeout(() => { try { textarea.focus(); } catch (error) { /* ignore */ } }, 60);
    }
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const body = String(textarea.value || '').trim();
      if (!body) return;
      const scan = reviewContent({ body });
      if (scan.blocked) {
        errorBox.textContent = reviewMessage(scan);
        errorBox.classList.add('is-visible');
        return;
      }
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      submit.classList.add('is-busy');
      try {
        const replyTarget = state.replyTo ? findComment(state.replyTo) : null;
        const post = state.postView && state.postView.post;
        await Store.addComment({
          postId: form.dataset.post,
          parentId: form.dataset.parent || null,
          postAuthorUid: (post && post.authorUid) || '',
          parentAuthorUid: (replyTarget && replyTarget.authorUid) || '',
          body: scan.cleanBody.trim(),
        });
        state.replyTo = null;
        await loadPostView(state.postViewId);
        renderPostView();
        toast(scan.changed ? 'Reply posted. Inkwell softened it a little.' : 'Reply posted.', 'success');
      } catch (error) {
        errorBox.textContent = error.message || 'Could not post that reply.';
        errorBox.classList.add('is-visible');
      } finally {
        submit.disabled = false;
        submit.classList.remove('is-busy');
      }
    });
  }

  function openEditPost(post) {
    if (!post) return;
    const panel = openModal(
      '<form class="form" id="post-edit-form" novalidate>' +
        '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
        '<p class="eyebrow small">Edit post</p>' +
        '<h2>Refine your words</h2>' +
        '<p class="modal-sub">Votes stay with the post. Inkwell checks the new version before it goes live.</p>' +
        '<label>Section' +
          '<select name="section">' +
            SECTIONS.map((section) => '<option value="' + section.id + '"' + (section.id === post.section ? ' selected' : '') + '>' + esc(section.name) + '</option>').join('') +
          '</select>' +
        '</label>' +
        gamePickerHtml(post.game, 'edit') +
        '<label>Title<input name="title" minlength="3" maxlength="120" value="' + esc(post.title) + '" required></label>' +
        '<label>Your writing<textarea name="body" minlength="10" maxlength="20000" rows="10" required>' + esc(post.body) + '</textarea></label>' +
        '<p class="form-error" id="post-edit-error" role="alert"></p>' +
        '<button type="submit" class="btn btn-primary btn-block">' + ICONS.check + ' Save changes</button>' +
      '</form>',
      { className: 'modal-compose' }
    );

    const form = panel.querySelector('#post-edit-form');
    const errorBox = panel.querySelector('#post-edit-error');
    bindGamePicker(form, 'edit');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const title = String(data.get('title') || '').trim();
      const body = String(data.get('body') || '').trim();
      const section = String(data.get('section') || '');
      const game = cleanGame(data.get('game'));
      const scan = reviewContent({ title, body });
      if (scan.blocked) {
        errorBox.textContent = reviewMessage(scan);
        errorBox.classList.add('is-visible');
        return;
      }
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      submit.classList.add('is-busy');
      try {
        const updated = await Store.editPost(post.id, {
          title: scan.cleanTitle.trim(),
          body: scan.cleanBody.trim(),
          section,
          game,
        });
        const index = state.posts.findIndex((entry) => entry.id === post.id);
        if (index !== -1) state.posts[index] = { ...state.posts[index], ...(updated || {}) };
        if (state.postView && state.postView.post && state.postView.post.id === post.id) {
          state.postView.post = { ...state.postView.post, ...(updated || {}) };
        }
        if (post.section !== section) invalidateFeedCache();
        else updateCachedPost(updated);
        closeModal();
        render();
        toast(scan.changed ? 'Post updated. Inkwell softened a word or two.' : 'Post updated.', 'success');
      } catch (error) {
        errorBox.textContent = error.message || 'Could not save those changes.';
        errorBox.classList.add('is-visible');
      } finally {
        submit.disabled = false;
        submit.classList.remove('is-busy');
      }
    });
  }

  function openCommentEditor(comment) {
    if (!comment) return;
    const panel = openModal(
      '<form class="form" id="comment-edit-form" novalidate>' +
        '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
        '<p class="eyebrow small">Edit reply</p>' +
        '<h2>Adjust your reply</h2>' +
        '<label>Reply<textarea name="body" rows="5" maxlength="2000" required>' + esc(comment.body) + '</textarea></label>' +
        '<p class="form-error" id="comment-edit-error" role="alert"></p>' +
        '<button type="submit" class="btn btn-primary btn-block">' + ICONS.check + ' Save reply</button>' +
      '</form>'
    );
    const form = panel.querySelector('#comment-edit-form');
    const errorBox = panel.querySelector('#comment-edit-error');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const body = String(new FormData(form).get('body') || '').trim();
      const scan = reviewContent({ body });
      if (scan.blocked) {
        errorBox.textContent = reviewMessage(scan);
        errorBox.classList.add('is-visible');
        return;
      }
      try {
        const updated = await Store.editComment(comment.id, scan.cleanBody.trim());
        const list = state.postView.comments || [];
        const index = list.findIndex((entry) => entry.id === comment.id);
        if (index !== -1 && updated) list[index] = updated;
        closeModal();
        renderPostView();
        toast('Reply updated.', 'success');
      } catch (error) {
        errorBox.textContent = error.message || 'Could not edit that reply.';
        errorBox.classList.add('is-visible');
      }
    });
  }

  async function handleDeleteComment(button) {
    const id = button.dataset.id;
    if (!button.dataset.armed) {
      button.dataset.armed = '1';
      button.textContent = 'Confirm?';
      window.setTimeout(() => {
        if (button.isConnected) {
          delete button.dataset.armed;
          button.textContent = 'Delete';
        }
      }, 4000);
      return;
    }
    try {
      await Store.deleteComment(id);
      state.postView.comments = (state.postView.comments || []).filter((comment) => comment.id !== id);
      renderPostView();
      toast('Reply removed permanently.', 'success');
    } catch (error) {
      toast(error.message || 'Could not delete that reply.', 'error');
    }
  }

  function openReportModal(type, targetId, postId, author) {
    if (!state.user) {
      openAuth('login', 'Sign in to report content to the moderators.');
      return;
    }
    if (needsVerification()) {
      openVerifyEmail();
      return;
    }
    const panel = openModal(
      '<form class="form" id="report-form" novalidate>' +
        '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
        '<p class="eyebrow small">Report</p>' +
        '<h2>Tell the moderators</h2>' +
        '<p class="modal-sub">Reporting a ' + esc(type) + (author ? ' by @' + esc(author) : '') +
          '. Reports are private — only the admins can read them.</p>' +
        '<label>Reason' +
          '<select name="reason">' +
            ['Harassment or bullying', 'Hate speech', 'Explicit content', 'Spam or scam', 'Something else']
              .map((reason) => '<option value="' + esc(reason) + '">' + esc(reason) + '</option>').join('') +
          '</select>' +
        '</label>' +
        '<label>Details <span class="label-note">optional</span>' +
          '<textarea name="details" rows="3" maxlength="500" placeholder="Anything that helps us understand."></textarea>' +
        '</label>' +
        '<p class="form-error" id="report-error" role="alert"></p>' +
        '<button type="submit" class="btn btn-primary btn-block">' + ICONS.shield + ' Send report</button>' +
      '</form>'
    );
    const form = panel.querySelector('#report-form');
    const errorBox = panel.querySelector('#report-error');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      submit.classList.add('is-busy');
      try {
        await Store.reportContent({
          targetType: type,
          targetId,
          postId: postId || (type === 'post' ? targetId : ''),
          reason: String(data.get('reason') || ''),
          details: String(data.get('details') || ''),
        });
        closeModal();
        toast('Report sent. Thank you for looking out for the community.', 'success');
      } catch (error) {
        errorBox.textContent = error.message || 'Could not send that report.';
        errorBox.classList.add('is-visible');
      } finally {
        submit.disabled = false;
        submit.classList.remove('is-busy');
      }
    });
  }

  function reportCardHtml(report) {
    const link = report.postId
      ? '#/post/' + encodeURIComponent(report.postId)
      : '';
    const statusClass = report.status === 'open' ? 'is-open' : report.status;
    return (
      '<article class="report-card ' + statusClass + '">' +
        '<div class="report-head">' +
          '<span class="badge badge-muted">' + esc(report.targetType) + '</span>' +
          '<strong>' + esc(report.reason) + '</strong>' +
          '<span class="time">' + timeAgo(report.createdAt) + '</span>' +
        '</div>' +
        (report.details ? '<p class="report-details">' + esc(report.details) + '</p>' : '') +
        '<p class="report-meta">Reported by @' + esc(report.reporter) + ' · status: ' + esc(report.status) + '</p>' +
        '<div class="report-actions">' +
          (link ? '<a class="btn btn-ghost btn-sm" href="' + link + '">Open post</a>' : '') +
          (report.status === 'open'
            ? '<button type="button" class="btn btn-primary btn-sm" data-action="resolve-report" data-id="' + esc(report.id) + '" data-status="resolved">Resolve</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-action="resolve-report" data-id="' + esc(report.id) + '" data-status="dismissed">Dismiss</button>'
            : '') +
        '</div>' +
      '</article>'
    );
  }

  async function openModerationQueue() {
    if (!isOwner()) return;
    const panel = openModal(
      '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
      '<p class="eyebrow small">Admin</p>' +
      '<h2>Moderation queue</h2>' +
      '<p class="modal-sub">Reports from the community. Only ' + esc(ADMIN_USERNAMES.join(' and ')) + ' can see this.</p>' +
      '<div id="moderation-list" class="moderation-list"><p class="comments-empty">Loading reports…</p></div>',
      { className: 'modal-moderation' }
    );
    const list = panel.querySelector('#moderation-list');
    try {
      const reports = await Store.listReports();
      if (!reports.length) {
        list.innerHTML = '<p class="comments-empty">Nothing reported. The forge is calm.</p>';
        return;
      }
      reports.sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1));
      list.innerHTML = reports.map(reportCardHtml).join('');
    } catch (error) {
      list.innerHTML = '<p class="comments-error">' + esc(error.message) + '</p>';
    }
  }

  async function sharePost(id) {
    const url = window.location.origin + window.location.pathname + '#/post/' + encodeURIComponent(id);
    try {
      if (navigator.share) {
        await navigator.share({ title: 'A story on Storyforge', url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        toast('Story link copied.', 'success');
      } else {
        toast(url, 'info');
      }
    } catch (error) {
      /* user cancelled */
    }
  }

  async function loadMorePosts() {
    if (state.loadingMore || !state.postsHasMore) return;
    state.loadingMore = true;
    renderFeed();
    try {
      await loadPosts({ append: true });
    } catch (error) {
      toast(error.message || 'Could not load more stories.', 'error');
    } finally {
      state.loadingMore = false;
      renderFeed();
      renderSidebar();
    }
  }

  function renderFeed() {
    const feed = $('#feed');
    if (!feed) return;

    // Avoid rebuilding identical cards. Replacing innerHTML restarts every
    // card animation, which is what made navigation feel like a double load.
    const paint = (markup) => {
      if (state.feedMarkup === markup) return;
      state.feedMarkup = markup;
      feed.innerHTML = markup;
    };

    if (state.postViewId) {
      paint('');
      return;
    }

    const list = visiblePosts();
    const title = $('#feed-title');
    const sub = $('#feed-sub');
    const profileName = activeProfileName();
    const profile = profileName ? activeProfile() : null;

    if (state.backend === 'none') {
      if (title) title.textContent = 'Connect the forge';
      if (sub) sub.textContent = 'One setup step left before stories can be saved.';
      paint(setupCard());
      return;
    }

    if (state.mine && !state.user) {
      if (title) title.textContent = 'Your shelf';
      if (sub) sub.textContent = 'Log in to keep your stories together.';
      paint(
        '<div class="empty">' +
          '<span class="empty-icon">' + ICONS.bookmark + '</span>' +
          '<h3>Your shelf is private until you sign in</h3>' +
          '<p>Log in to see the posts you have shared, or join the forge and start a shelf.</p>' +
          '<div class="empty-actions">' +
            '<button type="button" class="btn btn-primary" data-action="login">Log in</button>' +
            '<button type="button" class="btn btn-ghost" data-action="signup">Join the forge</button>' +
          '</div>' +
        '</div>'
      );
      return;
    }

    if (profileName && !profile) {
      if (title) title.textContent = profileName === 'me' ? 'My profile' : 'Writer not found';
      if (sub) sub.textContent = profileName === 'me'
        ? 'Sign in to open your Storyforge profile.'
        : 'No writer named @' + profileName + ' has published here.';
      paint('');
      return;
    }

    const heading = profile
      ? 'Stories by @' + profile.username
      : state.mine
        ? 'Your shelf'
        : state.section !== 'all'
          ? SECTION_MAP[state.section].name
          : 'Fresh from the community';
    if (title) title.textContent = heading;

    if (sub) {
      const count = list.length;
      let text = count + (count === 1 ? ' piece' : ' pieces');
      if (profile) {
        text = plural(count, 'post', 'posts') + ' on this page';
      } else if (state.mine) {
        text = count + (count === 1 ? ' post' : ' posts') + ' you have shared';
      } else if (state.section !== 'all') {
        text += ' in ' + SECTION_MAP[state.section].name;
      } else if (state.postsHasMore) {
        text = count + '+ pieces loaded';
      }
      if (state.query.trim()) text += ' · matching “' + state.query.trim() + '”';
      if (state.loadError) text = state.loadError;
      sub.textContent = text;
    }

    $$('#sort-toggle button').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.sort === state.sort));
    });

    if (!state.ready) {
      paint(skeletonCard() + skeletonCard() + skeletonCard());
      return;
    }

    if (state.loadError && !state.posts.length) {
      paint(
        '<div class="empty">' +
          '<span class="empty-icon">' + ICONS.alert + '</span>' +
          '<h3>Could not load the feed</h3>' +
          '<p>' + esc(state.loadError) + '</p>' +
          '<button type="button" class="btn btn-ghost" data-action="retry">Try again</button>' +
        '</div>'
      );
      return;
    }

    if (!list.length) {
      paint(emptyState());
      return;
    }

    paint(
      list.map(postCard).join('') +
        (state.postsHasMore && !state.query.trim()
          ? '<div class="load-more-wrap"><button type="button" class="btn btn-ghost load-more" data-action="load-more"' +
            (state.loadingMore ? ' disabled aria-busy="true"' : '') + '>' +
            (state.loadingMore ? 'Loading more…' : 'Load more stories') + '</button></div>'
          : '')
    );
  }

  function badgeChasePanel() {
    const user = state.user;
    const count = user ? postCountFor(user.username) : 0;
    const tier = badgeForCount(count);
    const next = BADGE_TIERS.find((entry) => count < entry.min) || null;
    const previousMin = tier ? tier.min : 0;
    const span = next ? next.min - previousMin : 1;
    const progress = next
      ? Math.max(0, Math.min(100, Math.round(((count - previousMin) / span) * 100)))
      : 100;
    const owner = Boolean(user && isOwnerName(user.username));

    const current = user
      ? (owner ? ownerBadgeHtml(false, user.username) : '') +
        (tier ? tierBadgeHtml(tier) : '<span class="chase-none">No writing badge yet</span>')
      : '<span class="chase-none">Log in to start your climb</span>';

    let copy;
    if (!user) {
      copy = 'Badges unlock at 10, 50, 100 and 150 posts. Join and publish your first piece to begin.';
    } else if (owner) {
      copy = 'Founder status is permanent. ' +
        (next
          ? 'Your next writing badge is ' + next.name + ' at ' + next.min + ' posts.'
          : 'You have every writing badge already.');
    } else if (next) {
      copy = plural(Math.max(0, next.min - count), 'post', 'posts') +
        ' to go until ' + next.name + '. You have ' + plural(count, 'post', 'posts') + '.';
    } else {
      copy = 'You have earned every writing badge. The forge will remember.';
    }

    const ladder = BADGE_TIERS.map((entry) => {
      const earned = count >= entry.min;
      const isNext = Boolean(next && next.min === entry.min);
      return (
        '<li class="' + (earned ? 'is-earned ' : '') + (isNext ? 'is-next' : '') + '">' +
          '<span class="chase-dot">' + ICONS[entry.icon] + '</span>' +
          '<span class="chase-name">' + esc(entry.name) + '</span>' +
          '<span class="chase-min">' + entry.min + '+</span>' +
        '</li>'
      );
    }).join('');

    return (
      '<section class="panel badge-chase">' +
        '<div class="panel-head"><h2 class="panel-title">Badge chase</h2>' + ICONS.shield + '</div>' +
        '<div class="chase-current">' + current + '</div>' +
        '<div class="chase-bar" role="img" aria-label="' + progress + '% toward the next badge"><span style="width:' + progress + '%"></span></div>' +
        '<p class="chase-copy">' + copy + '</p>' +
        '<ul class="chase-tiers">' + ladder + '</ul>' +
      '</section>'
    );
  }

  function renderSidebar() {
    const sidebar = $('#sidebar');
    if (!sidebar) return;

    const voicesByKey = new Map();
    state.posts.forEach((post) => {
      const profile = profileForPost(post);
      const key = post.authorUid || 'name:' + String(post.author || '').toLowerCase();
      const entry = voicesByKey.get(key) || {
        name: (profile && profile.username) || post.author,
        profile,
        score: 0,
        posts: 0,
      };
      entry.score += scoreOf(post);
      entry.posts += 1;
      voicesByKey.set(key, entry);
    });
    const top = Array.from(voicesByKey.values())
      .sort((a, b) => b.score - a.score || b.posts - a.posts)
      .slice(0, 3);

    const totalVotes = state.posts.reduce((total, post) => total + scoreOf(post), 0);
    const totalVoices = voicesByKey.size;

    const voices = top.length
      ? top
          .map(
            (voice, index) =>
              '<li>' +
                '<span class="rank">' + (index + 1) + '</span>' +
                avatarButtonHtml(voice.name, 'xs') +
                authorButtonHtml(voice.name) +
                authorBadgesHtml(voice.name, true) +
                '<span class="voice-score">' + ICONS.arrowUp + voice.score + '</span>' +
              '</li>'
          )
          .join('')
      : '<li class="voice-name">No voices yet — yours could be first.</li>';

    const cta = state.user
      ? '<div class="sidebar-cta">' +
          '<h3>Keep the ink flowing, @' + esc(state.user.username) + '.</h3>' +
          '<p>The next chapter is always one blank page away.</p>' +
          '<div class="cta-actions">' +
            '<button type="button" class="btn btn-primary" data-action="compose">Write something new</button>' +
            '<button type="button" class="btn btn-ghost" data-action="open-profile" data-username="' +
              esc(state.user.username) + '">Your profile</button>' +
          '</div>' +
        '</div>'
      : '<div class="sidebar-cta">' +
          '<h3>New around here?</h3>' +
          '<p>Make an account, pick a section, and leave a little of your world behind.</p>' +
          '<button type="button" class="btn btn-primary" data-action="signup">Join the forge</button>' +
        '</div>';

    sidebar.innerHTML =
      '<section class="panel">' +
        '<div class="panel-head"><h2 class="panel-title">Community pulse</h2>' + ICONS.flame + '</div>' +
        '<dl class="pulse-grid">' +
          '<div><dd>' + Math.max(state.stats.posts || 0, state.posts.length) + '</dd><dt>Stories</dt></div>' +
          '<div><dd>' + Math.max(state.stats.profiles || 0, totalVoices) + '</dd><dt>Voices</dt></div>' +
          '<div><dd>' + totalVotes + '</dd><dt>Upvotes</dt></div>' +
        '</dl>' +
      '</section>' +
      '<section class="panel">' +
        '<div class="panel-head"><h2 class="panel-title">Voices to follow</h2>' + ICONS.users + '</div>' +
        '<ul class="voices">' + voices + '</ul>' +
      '</section>' +
      (state.profileView ? '' : badgeChasePanel()) +
      (isOwner()
        ? '<section class="panel moderation-panel">' +
            '<div class="panel-head"><h2 class="panel-title">Moderation</h2>' + ICONS.shield + '</div>' +
            '<p class="moderation-copy">Review reports from the community. You can resolve, dismiss or remove the content.</p>' +
            '<div class="panel-actions">' +
              '<button type="button" class="btn btn-ghost btn-block" data-action="moderation">Open queue</button>' +
              '<button type="button" class="btn btn-ghost btn-block btn-sm" data-action="purge-deleted" title="Permanently remove posts and comments left behind by the old soft-delete flow">Purge old deleted content</button>' +
            '</div>' +
          '</section>'
        : '') +
      '<section class="panel">' +
        '<div class="panel-head"><h2 class="panel-title">House rules</h2></div>' +
        '<ol class="rules">' +
          '<li><span><strong>Be generous.</strong> Critique the work, never the writer.</span></li>' +
          '<li><span><strong>Credit your sources.</strong> Fan work belongs to its original world.</span></li>' +
          '<li><span><strong>Tag honestly.</strong> Put the right piece on the right shelf.</span></li>' +
        '</ol>' +
      '</section>' +
      cta;
  }

  /* ------------------------------------------------------------------------
     Routing
     ------------------------------------------------------------------------ */

  function currentRouteKey() {
    const hash = window.location.hash;
    return hash && hash.indexOf('#/') === 0 ? hash : '#/';
  }

  function parseRoute() {
    const raw = window.location.hash;
    if (!raw || raw.indexOf('#/') !== 0) return;
    const path = raw.slice(2);

    state.mine = false;
    state.section = 'all';
    state.profileView = null;
    state.postViewId = null;
    state.replyTo = null;
    state.page = null;

    if (path.indexOf('post/') === 0) {
      let id = path.slice(5);
      try {
        id = decodeURIComponent(id);
      } catch (error) {
        id = path.slice(5);
      }
      if (id) {
        state.postViewId = id;
        if (!state.postView || state.postView.id !== id) {
          state.postView = { id, loading: true, post: null, comments: [], error: '' };
        }
        return;
      }
    }

    state.postView = null;

    if (path === 'terms' || path === 'privacy') {
      state.page = path;
      return;
    }

    if (path === 'mine') {
      state.mine = true;
      return;
    }

    if (path === 'me') {
      state.profileView = 'me';
      return;
    }

    if (path.indexOf('u/') === 0) {
      let name = path.slice(2);
      try {
        name = decodeURIComponent(name);
      } catch (error) {
        name = path.slice(2);
      }
      if (name) {
        state.profileView = name;
        return;
      }
    }

    if (path.indexOf('s/') === 0) {
      const id = path.slice(2);
      if (SECTION_MAP[id]) {
        state.section = id;
        return;
      }
    }
  }

  async function onRouteChange() {
    if (window.location.hash.indexOf('#/') !== 0) return;
    const navToken = ++routeNavToken;

    // Remember where the route we are leaving was, then restore the position
    // for the route we are entering. New routes start at the top.
    const previousKey = state.activeRouteKey || currentRouteKey();
    state.scrollPositions.set(previousKey, window.scrollY);

    parseRoute();
    closeModal();
    if (state.ready) {
      await loadRouteData();
      if (navToken !== routeNavToken) return;
      render();
      loadStats().then((changed) => {
        if (changed) renderStatsSurfaces();
      });
    }

    const nextKey = currentRouteKey();
    state.activeRouteKey = nextKey;
    const top = state.scrollPositions.has(nextKey) ? state.scrollPositions.get(nextKey) : 0;
    window.requestAnimationFrame(() => {
      if (state.activeRouteKey !== nextKey) return;
      window.scrollTo({ top, behavior: 'instant' });
    });
  }

  function openProfile(username) {
    const clean = String(username || '').trim();
    if (!clean) return;
    const target = clean.toLowerCase() === 'me' ? 'me' : clean;
    const hash = '#/u/' + encodeURIComponent(target);
    if (window.location.hash === hash) {
      state.profileView = target;
      state.page = null;
      state.mine = false;
      state.section = 'all';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.location.hash = hash;
    }
  }

  function goToSection(id) {
    state.profileView = null;
    state.page = null;
    const hash = id === 'all' ? '#/' : '#/s/' + id;
    if (window.location.hash === hash) {
      state.section = id;
      state.mine = false;
      render();
    } else {
      window.location.hash = hash;
    }
  }

  /* ------------------------------------------------------------------------
     Modals
     ------------------------------------------------------------------------ */

  function openModal(html, options) {
    const config = options || {};
    const root = $('#modal-root');
    root.innerHTML =
      '<div class="overlay"><div class="modal ' + (config.className || '') + '" role="dialog" aria-modal="true" tabindex="-1">' +
      html +
      '</div></div>';

    const overlay = root.firstElementChild;
    const panel = overlay.firstElementChild;

    // Close on a real backdrop tap only. A tap that starts inside the sheet and
    // ends on the backdrop (common when the phone keyboard shifts the layout)
    // must never dismiss the form mid-typing, and neither should a scrollbar drag.
    if (config.dismissible !== false) {
      const openedAt = (window.performance && performance.now) ? performance.now() : Date.now();
      let downOnOverlay = false;
      let downX = 0;
      let downY = 0;
      overlay.addEventListener('pointerdown', (event) => {
        downOnOverlay = event.target === overlay;
        downX = event.clientX;
        downY = event.clientY;
      });
      overlay.addEventListener('click', (event) => {
        // A drag that starts on a field and ends on the dim area reports the
        // overlay as its click target; only a press that began there counts.
        if (!downOnOverlay || event.target !== overlay) return;
        if (Math.abs(event.clientX - downX) > 8 || Math.abs(event.clientY - downY) > 8) return;
        const now = (window.performance && performance.now) ? performance.now() : Date.now();
        if (now - openedAt < 250) return; // ignore the tail of a double-click
        closeModal();
      });
    }

    document.body.classList.add('modal-open');
    const focusTarget = panel.querySelector('input, textarea, select, button:not(.modal-x)') || panel;
    window.setTimeout(() => {
      try {
        focusTarget.focus({ preventScroll: true });
      } catch (error) {
        /* ignore */
      }
    }, 50);

    return panel;
  }

  function closeModal() {
    const root = $('#modal-root');
    if (root) root.innerHTML = '';
    document.body.classList.remove('modal-open');
  }

  function setupCard() {
    return (
      '<div class="empty setup-card">' +
        '<span class="empty-icon">' + ICONS.info + '</span>' +
        '<h3>Connect the forge</h3>' +
        '<p>GitHub Pages can host the site, but it cannot hold accounts or stories. Storyforge uses a free Firebase project for that — and no password ever lands in your repository.</p>' +
        '<button type="button" class="btn btn-primary" data-action="setup">Open the setup guide</button>' +
      '</div>'
    );
  }

  function openSetup() {
    openModal(
      '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
      '<p class="eyebrow small">One-time setup</p>' +
      '<h2>Give the forge a database</h2>' +
      '<p class="modal-sub">Five minutes, free, no card. After this the site works on GitHub Pages exactly like it works locally.</p>' +
      '<ol class="about-list">' +
        '<li><span class="about-num">1</span><div><h4>Create a Firebase project</h4><p>Go to <b>console.firebase.google.com</b>, choose <b>Add project</b>, and stay on the free Spark plan.</p></div></li>' +
        '<li><span class="about-num">2</span><div><h4>Register a web app</h4><p>Project settings â†’ Your apps â†’ Web. Copy the <code>firebaseConfig</code> object into <code>firebase-config.js</code>.</p></div></li>' +
        '<li><span class="about-num">3</span><div><h4>Enable sign-in</h4><p>Authentication â†’ Sign-in method â†’ Email/Password â†’ Enable.</p></div></li>' +
        '<li><span class="about-num">4</span><div><h4>Create Firestore and paste the rules</h4><p>Firestore Database â†’ Create database. Then paste <code>firestore.rules</code> from this folder into the Rules tab and publish.</p></div></li>' +
        '<li><span class="about-num">5</span><div><h4>Allow your GitHub Pages domain</h4><p>Authentication â†’ Settings â†’ Authorized domains â†’ add <code>&lt;you&gt;.github.io</code>.</p></div></li>' +
        '<li><span class="about-num">6</span><div><h4>Claim the owner name</h4><p>Register <code>MeAryanXD</code> immediately. That account gets the owner badge and may delete any post. Usernames are first-come.</p></div></li>' +
      '</ol>' +
      '<p class="about-foot">The full walkthrough lives in <code>README.md</code>. Until the config is filled in, this site deliberately refuses to pretend it saved anything.</p>',
      { className: 'modal-about' }
    );
  }

  function openAbout() {
    openModal(
      '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
      '<p class="eyebrow small">The house rules</p>' +
      '<h2>Be the kind of reader you want to find.</h2>' +
      '<p class="modal-sub">Storyforge is a small, fan-made community for four kinds of writing. Keep it a place people are glad to post in.</p>' +
      '<ol class="about-list">' +
        '<li><span class="about-num">1</span><div><h4>Critique the work, not the writer</h4><p>Honest thoughts are welcome. Cruelty is not. If a piece is not for you, scroll on.</p></div></li>' +
        '<li><span class="about-num">2</span><div><h4>Fan work is a love letter</h4><p>Always credit the game, book or world your ending belongs to. Do not pass fan work off as canon.</p></div></li>' +
        '<li><span class="about-num">3</span><div><h4>Put it on the right shelf</h4><p>Poetry, fan fiction, original stories, creation ideas. Pick the section that fits and tag the vibe in your title.</p></div></li>' +
        '<li><span class="about-num">4</span><div><h4>No harassment, spam or stolen work</h4><p>Post only what you wrote or have permission to share. Accounts that hurt people get removed.</p></div></li>' +
      '</ol>' +
      '<p class="about-foot">Built as a fan project with plain HTML, CSS and JavaScript. Accounts and stories are stored in Firebase — never in this repository — and passwords are handled by Firebase Authentication.</p>',
      { className: 'modal-about' }
    );
  }

  // In-memory only, so a mis-tap never makes the writer retype the whole form.
  const authDraft = { username: '', email: '', password: '', confirmPassword: '' };

  function openAuth(mode, note) {
    if (state.backend === 'none') {
      openSetup();
      return;
    }
    const view = mode === 'signup' ? 'signup' : 'login';
    const panel = openModal(
      '<form class="form" id="auth-form" data-mode="' + view + '" novalidate>' +
        '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
        '<div class="auth-head">' +
          '<span class="brand-mark">' + BRAND_MARK + '</span>' +
          '<h2>' + (view === 'login' ? 'Welcome back' : 'Join the forge') + '</h2>' +
          '<p class="modal-sub">' + (view === 'login' ? 'Pick up where you left off.' : 'Make a name for yourself. Literally.') + '</p>' +
        '</div>' +
        '<div class="tabs" role="tablist">' +
          '<button type="button" class="tab ' + (view === 'login' ? 'is-active' : '') + '" data-action="auth-tab" data-mode="login" role="tab" aria-selected="' + (view === 'login') + '">Log in</button>' +
          '<button type="button" class="tab ' + (view === 'signup' ? 'is-active' : '') + '" data-action="auth-tab" data-mode="signup" role="tab" aria-selected="' + (view === 'signup') + '">Sign up</button>' +
        '</div>' +
        (note ? '<p class="form-note">' + esc(note) + '</p>' : '') +
        (view === 'signup'
          ? '<label class="checkline">' +
              '<input type="checkbox" name="terms" value="yes">' +
              '<span>I have read and agree to the ' +
                '<a href="#/terms" target="_blank" rel="noopener">Terms &amp; Conditions</a> and ' +
                '<a href="#/privacy" target="_blank" rel="noopener">Privacy Policy</a>.' +
              '</span>' +
            '</label>'
          : '') +
        (view === 'signup'
          ? '<label>Username' +
              '<input name="username" autocomplete="username" minlength="3" maxlength="24" pattern="[A-Za-z0-9_\\-]{3,24}" placeholder="e.g. midnight_ink" required>' +
            '</label>' +
            '<label>Email address' +
              '<input type="email" name="email" autocomplete="email" placeholder="you@example.com" required>' +
            '</label>'
          : '<label>Email address' +
              '<input type="email" name="username" autocomplete="email" placeholder="you@example.com" required>' +
            '</label>') +
        '<label>Password' +
          '<input type="password" name="password" autocomplete="' + (view === 'login' ? 'current-password' : 'new-password') + '" minlength="' + (view === 'login' ? '1' : '8') + '" maxlength="128" placeholder="' + (view === 'login' ? 'Your password' : 'At least 8 characters') + '" required>' +
        '</label>' +
        (view === 'signup'
          ? '<label>Retype password' +
              '<input type="password" name="confirmPassword" autocomplete="new-password" minlength="8" maxlength="128" placeholder="Retype your password" required>' +
            '</label>'
          : '') +
        (view === 'login'
          ? '<button type="button" class="link-btn" id="forgot-password">Forgot your password?</button>'
          : '') +
        '<p class="form-error" id="auth-error" role="alert"></p>' +
        '<button type="submit" class="btn btn-primary btn-block">' + (view === 'login' ? 'Log in' : 'Create account') + '</button>' +
        '<p class="fine">' +
          (view === 'login'
            ? 'Use the email address you signed up with. Older accounts can still enter their username.'
            : 'We will email you a verification link. You can set up your profile right away and publish once your email is confirmed.') +
        '</p>' +
      '</form>',
      { className: 'modal-auth' }
    );

    const form = panel.querySelector('#auth-form');
    const errorBox = panel.querySelector('#auth-error');

    // Restore anything typed if the sheet was dismissed or the tab was switched.
    if (view === 'signup') {
      if (authDraft.username) form.elements.username.value = authDraft.username;
      if (authDraft.email) form.elements.email.value = authDraft.email;
      if (form.elements.confirmPassword && authDraft.confirmPassword) {
        form.elements.confirmPassword.value = authDraft.confirmPassword;
      }
    } else if (authDraft.email) {
      form.elements.username.value = authDraft.email;
    }
    if (authDraft.password) form.elements.password.value = authDraft.password;

    form.addEventListener('input', (event) => {
      if (errorBox.classList.contains('is-visible')) errorBox.classList.remove('is-visible');
      const name = event.target && event.target.name;
      if (!name) return;
      if (name === 'username') {
        if (view === 'login') authDraft.email = event.target.value;
        else authDraft.username = event.target.value;
      } else if (name === 'email') {
        authDraft.email = event.target.value;
      } else if (name === 'password') {
        authDraft.password = event.target.value;
      } else if (name === 'confirmPassword') {
        authDraft.confirmPassword = event.target.value;
      }
    });

    // Enter steps to the next row instead of sending a half-finished form.
    // Only the last row — or the submit button itself — actually submits.
    const textFields = () => Array.from(form.elements).filter((field) =>
      field.tagName === 'INPUT' &&
      !field.disabled &&
      ['checkbox', 'radio', 'file', 'hidden', 'submit', 'button', 'reset', 'image'].indexOf(field.type) === -1
    );

    form.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
      const field = event.target;
      if (!field || field.tagName !== 'INPUT') return;

      const list = textFields();
      const index = list.indexOf(field);
      if (index === -1) return;

      event.preventDefault();
      const next = list[index + 1];
      if (next) {
        next.focus();
        try {
          next.setSelectionRange(next.value.length, next.value.length);
        } catch (error) {
          /* email inputs do not expose a selection range */
        }
        return;
      }

      const submit = form.querySelector('button[type="submit"]');
      if (!submit) return;
      if (typeof form.requestSubmit === 'function') form.requestSubmit(submit);
      else submit.click();
    });

    const showError = (message) => {
      errorBox.textContent = message;
      errorBox.classList.add('is-visible');
      errorBox.classList.remove('is-visible');
      // force a reflow so the shake animation can replay
      void errorBox.offsetWidth;
      errorBox.classList.add('is-visible');
    };

    async function afterAuth(isSignup, user) {
      closeModal();
      authDraft.username = '';
      authDraft.email = '';
      authDraft.password = '';
      authDraft.confirmPassword = '';
      try {
        await loadRouteData();
        render();
        loadStats({ force: Boolean(isSignup) }).then((changed) => {
          if (changed) renderStatsSurfaces();
        });
      } catch (error) {
        /* the feed can still render with what we have */
      }
      if (isSignup) {
        toast(
          user && user.email
            ? 'Welcome, @' + user.username + '. Check ' + user.email + ' for your verification link.'
            : 'Welcome, @' + user.username + '. Make this page yours.',
          'success'
        );
        openProfile(user.username);
      } else {
        toast('Welcome back, @' + user.username + '.', 'success');
      }
      window.setTimeout(() => {
        if (!state.profileView) {
          const btn = $('#compose-btn');
          if (btn) btn.classList.add('is-pulse');
          window.setTimeout(() => btn && btn.classList.remove('is-pulse'), 900);
        }
      }, 200);
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const identifier = String(data.get('username') || '').trim();
      const email = String(data.get('email') || '').trim();
      const password = String(data.get('password') || '');
      const confirmPassword = String(data.get('confirmPassword') || '');
      const submit = form.querySelector('button[type="submit"]');

      errorBox.classList.remove('is-visible');

      if (view === 'signup') {
        if (!usernamePattern.test(identifier)) {
          showError('Username must be 3-24 characters using letters, numbers, _ or -.');
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          showError('Enter a valid email address so we can send your verification link.');
          return;
        }
        if (password.length < 8) {
          showError('Password must be at least 8 characters.');
          return;
        }
        if (confirmPassword !== password) {
          showError('Those passwords do not match. Please retype them.');
          return;
        }
        const terms = form.querySelector('input[name="terms"]');
        if (!terms || !terms.checked) {
          showError('Please confirm that you have read the Terms & Conditions and Privacy Policy.');
          return;
        }
      } else if (identifier.indexOf('@') === -1 && !usernamePattern.test(identifier)) {
        showError('Enter the email address you signed up with.');
        return;
      }
      if (!password) {
        showError('Please enter your password.');
        return;
      }

      submit.classList.add('is-busy');
      submit.disabled = true;
      try {
        const user = view === 'signup'
          ? await Store.signup(identifier, email, password)
          : await Store.login(identifier, password);
        await afterAuth(view === 'signup', user || state.user);
      } catch (error) {
        showError(error.message || 'Something went wrong. Try again.');
      } finally {
        submit.classList.remove('is-busy');
        submit.disabled = false;
      }
    });

    const forgot = panel.querySelector('#forgot-password');
    if (forgot) {
      forgot.addEventListener('click', () => {
        openResetPassword(state.user && state.user.email ? state.user.email : '');
      });
    }
  }

  function currentProfile() {
    if (!state.user) return null;
    return profileForName(state.user.username) || state.user.profile || null;
  }

  function openProfileEditor() {
    if (!state.user) {
      openAuth('login', 'Log in to edit your profile.');
      return;
    }
    if (state.backend !== 'firebase' || !cloud) {
      toast('Profile editing and photos are stored by Firebase. Add your Firebase config first.', 'error');
      return;
    }

    const profile = currentProfile() || {
      username: state.user.username,
      bio: '',
      photo: '',
      instagram: '',
      linkedin: '',
      accent: 'violet',
    };
    let photoValue = profile.photo || '';
    let photoBlob = null;
    let photoDirty = false;

    const panel = openModal(
      '<form class="form profile-form" id="profile-form" novalidate>' +
        '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
        '<p class="eyebrow small">Your profile</p>' +
        '<h2>Make this page feel like you</h2>' +
        '<p class="modal-sub">Your photo, bio and social links travel with your name on every post. You only set them once.</p>' +
        '<div class="photo-editor">' +
          '<div class="photo-preview" id="photo-preview"></div>' +
          '<div class="photo-actions">' +
            '<label class="btn btn-ghost photo-pick">' + ICONS.camera + ' Upload photo' +
              '<input type="file" id="photo-input" accept="image/*" hidden>' +
            '</label>' +
            '<button type="button" class="btn btn-ghost" id="photo-remove">Remove</button>' +
            '<p class="photo-hint">Cropped square and resized in your browser. Stored in your profile document — no paid storage bucket needed.</p>' +
          '</div>' +
        '</div>' +
        '<label>Bio <span class="label-note">up to ' + BIO_LIMIT + ' characters</span>' +
          '<textarea name="bio" id="bio-input" maxlength="' + BIO_LIMIT + '" rows="4" placeholder="What do you write? What worlds do you love?">' + esc(profile.bio || '') + '</textarea>' +
        '</label>' +
        '<div class="form-foot"><span id="bio-count">0 / ' + BIO_LIMIT + '</span><span>Inkwell checks this too</span></div>' +
        '<div class="scan-card" id="bio-scan" data-tone="idle">' +
          '<span class="scan-icon">' + ICONS.shield + '</span>' +
          '<div><strong class="scan-title">Inkwell is reading along</strong><p class="scan-copy">No swearing, slurs or explicit content in your bio.</p></div>' +
        '</div>' +
        '<fieldset class="contact-fields">' +
          '<legend class="contact-head">Social links <span>optional</span></legend>' +
          '<div class="contact-grid">' +
            '<label class="contact-field"><span>' + ICONS.instagram + ' Instagram</span>' +
              '<input name="instagram" maxlength="120" value="' + esc(profile.instagram || '') + '" placeholder="@yourhandle" autocomplete="off" spellcheck="false">' +
            '</label>' +
            '<label class="contact-field"><span>' + ICONS.linkedin + ' LinkedIn</span>' +
              '<input name="linkedin" maxlength="140" value="' + esc(profile.linkedin || '') + '" placeholder="your-name" autocomplete="off" spellcheck="false">' +
            '</label>' +
          '</div>' +
          '<p class="contact-hint">Shown as small clickable icons beside your name everywhere you post. Leave blank to hide them.</p>' +
        '</fieldset>' +
        '<fieldset class="accent-picker">' +
          '<legend>Profile appearance</legend>' +
          '<div class="accent-grid">' +
            PROFILE_ACCENTS.map((accent) =>
              '<label class="accent-option" style="--swatch:' + accent.gradient + '">' +
                '<input type="radio" name="accent" value="' + accent.key + '"' +
                  ((profile.accent || 'violet') === accent.key ? ' checked' : '') + '>' +
                '<span class="accent-swatch"></span>' +
                '<span class="accent-name">' + esc(accent.name) + '</span>' +
              '</label>'
            ).join('') +
          '</div>' +
        '</fieldset>' +
        '<p class="form-error" id="profile-error" role="alert"></p>' +
        '<button type="submit" class="btn btn-primary btn-block">' + ICONS.check + ' Save profile</button>' +
      '</form>',
      { className: 'modal-profile' }
    );

    const form = panel.querySelector('#profile-form');
    const errorBox = panel.querySelector('#profile-error');
    const photoPreview = panel.querySelector('#photo-preview');
    const photoInput = panel.querySelector('#photo-input');
    const photoRemove = panel.querySelector('#photo-remove');
    const bioInput = panel.querySelector('#bio-input');
    const bioCount = panel.querySelector('#bio-count');
    const bioScan = panel.querySelector('#bio-scan');
    const bioScanTitle = bioScan.querySelector('.scan-title');
    const bioScanCopy = bioScan.querySelector('.scan-copy');

    const showError = (message) => {
      errorBox.textContent = message;
      errorBox.classList.add('is-visible');
    };

    const paintPreview = () => {
      photoPreview.innerHTML = avatarHtml(profile.username, 'xl', { ...profile, photo: photoValue });
    };

    const paintBio = () => {
      bioCount.textContent = bioInput.value.length + ' / ' + BIO_LIMIT;
      const result = reviewContent({ body: bioInput.value, surface: 'bio' });
      if (!bioInput.value.trim()) {
        bioScan.dataset.tone = 'idle';
        bioScanTitle.textContent = 'Inkwell is reading along';
        bioScanCopy.textContent = 'No swearing, slurs or explicit content in your bio.';
        return;
      }
      bioScan.dataset.tone = result.blocked ? 'block' : result.changed ? 'warn' : 'ok';
      bioScanTitle.textContent = result.blocked
        ? 'Inkwell paused this bio'
        : result.changed
          ? 'Inkwell will soften the sharp edges'
          : 'Inkwell approves';
      bioScanCopy.textContent = reviewMessage(result);
    };

    paintPreview();
    paintBio();
    bioInput.addEventListener('input', paintBio);

    photoInput.addEventListener('change', async () => {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;
      errorBox.classList.remove('is-visible');
      try {
        const prepared = await prepareProfilePhoto(file);
        photoValue = prepared.dataUrl;
        photoBlob = prepared.blob;
        photoDirty = true;
        paintPreview();
      } catch (error) {
        showError(error.message || 'Could not use that image.');
      } finally {
        photoInput.value = '';
      }
    });

    photoRemove.addEventListener('click', () => {
      photoValue = '';
      photoBlob = null;
      photoDirty = true;
      paintPreview();
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      errorBox.classList.remove('is-visible');
      const data = new FormData(form);

      const scan = reviewContent({ body: bioInput.value, surface: 'bio' });
      paintBio();
      if (scan.blocked) {
        showError(reviewMessage(scan));
        return;
      }

      const instagram = normalizeInstagram(data.get('instagram'));
      if (instagram === null) {
        showError('That Instagram handle does not look right. Use letters, numbers, dots or underscores.');
        return;
      }
      const linkedin = normalizeLinkedin(data.get('linkedin'));
      if (linkedin === null) {
        showError('That LinkedIn name does not look right. Use letters, numbers, _ or -, or paste a profile URL.');
        return;
      }

      const submit = form.querySelector('button[type="submit"]');
      submit.classList.add('is-busy');
      submit.disabled = true;
      try {
        let savedPhoto = photoValue;
        if (photoDirty && photoValue && state.user) {
          const stored = await storeProfilePhoto({
            uid: state.user.uid,
            dataUrl: photoValue,
            blob: photoBlob,
          });
          savedPhoto = stored.url || '';
          if (stored.warning) toast(stored.warning, 'info');
        }
        await Store.saveProfile({
          bio: scan.cleanBody.trim(),
          photo: savedPhoto,
          instagram: instagram || '',
          linkedin: linkedin || '',
          accent: String(data.get('accent') || 'violet'),
        });
        await ensureProfile(state.user.username);
        closeModal();
        toast(
          scan.changed
            ? 'Profile saved. Inkwell softened ' + plural(scan.mildCount, 'word', 'words') + ' in your bio.'
            : 'Profile saved. Your page is looking good.',
          'success'
        );
        render();
      } catch (error) {
        showError(error.message || 'Could not save your profile.');
      } finally {
        submit.classList.remove('is-busy');
        submit.disabled = false;
      }
    });
  }

  function openVerifyEmail() {
    if (state.backend === 'none') {
      openSetup();
      return;
    }
    if (!state.user) {
      openAuth('login', 'Log in to verify your email.');
      return;
    }

    const email = state.user.email || '';
    const panel = openModal(
      '<div class="settings">' +
        '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
        '<p class="eyebrow small">One small step</p>' +
        '<h2>Verify your email</h2>' +
        '<p class="modal-sub">' +
          (email
            ? 'We sent a verification link to <strong>' + esc(email) + '</strong>. Open it, then come back and tap “I’ve verified”.'
            : 'Add an email address to your account, then verify it before publishing.') +
        '</p>' +
        '<p class="form-note">You can browse and set up your profile while you wait. Publishing unlocks after verification. Check your spam folder if the message has not arrived.</p>' +
        '<p class="form-error" id="verify-error" role="alert"></p>' +
        '<div class="settings-foot">' +
          '<button type="button" class="btn btn-primary" id="verify-resend">' + ICONS.mail + ' Resend email</button>' +
          '<button type="button" class="btn btn-ghost" id="verify-check">' + ICONS.check + ' I’ve verified</button>' +
        '</div>' +
      '</div>',
      { className: 'modal-settings' }
    );

    const errorBox = panel.querySelector('#verify-error');
    const showError = (message) => {
      errorBox.textContent = message;
      errorBox.classList.add('is-visible');
    };
    const busy = (button, on) => {
      if (!button) return;
      button.classList.toggle('is-busy', on);
      button.disabled = on;
    };

    const resend = panel.querySelector('#verify-resend');
    resend.addEventListener('click', async () => {
      errorBox.classList.remove('is-visible');
      busy(resend, true);
      try {
        await Store.sendVerification();
        toast('Verification email sent to ' + (email || 'your inbox') + '.', 'success');
      } catch (error) {
        showError(error.message || 'Could not send that email. Try again in a minute.');
      } finally {
        busy(resend, false);
      }
    });

    const check = panel.querySelector('#verify-check');
    check.addEventListener('click', async () => {
      errorBox.classList.remove('is-visible');
      busy(check, true);
      try {
        const user = await Store.refreshUser();
        if (user && !user.needsVerification) {
          closeModal();
          toast('Email verified. You can publish now.', 'success');
          render();
        } else {
          showError('Not verified yet. Open the link in your inbox, then try again.');
        }
      } catch (error) {
        showError(error.message || 'Could not check verification. Try again.');
      } finally {
        busy(check, false);
      }
    });
  }

  function openResetPassword(prefill) {
    if (state.backend === 'none') {
      openSetup();
      return;
    }
    const panel = openModal(
      '<form class="form" id="reset-form" novalidate>' +
        '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
        '<p class="eyebrow small">Password help</p>' +
        '<h2>Reset your password</h2>' +
        '<p class="modal-sub">Enter the email address you signed up with. We will ask Firebase to send a reset link.</p>' +
        '<label>Email address' +
          '<input type="email" name="email" autocomplete="email" value="' + esc(prefill || '') + '" placeholder="you@example.com" required>' +
        '</label>' +
        '<p class="form-note">Older accounts created before email signup used an internal address that cannot receive mail. If that is your account, sign in with your username and password, then add a real email under Account &amp; security.</p>' +
        '<p class="form-error" id="reset-error" role="alert"></p>' +
        '<p class="reset-success" id="reset-success" role="status" hidden>If that exact address is on an account, a reset link is on its way. Give it a minute and check spam or junk too. Older username-only accounts need a real email added first.</p>' +
        '<button type="submit" class="btn btn-primary btn-block">' + ICONS.mail + ' Send reset link</button>' +
        '<button type="button" class="btn btn-ghost btn-block" data-action="login">Back to log in</button>' +
      '</form>',
      { className: 'modal-auth' }
    );

    const form = panel.querySelector('#reset-form');
    const errorBox = panel.querySelector('#reset-error');
    const success = panel.querySelector('#reset-success');

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      errorBox.classList.remove('is-visible');
      success.hidden = true;
      const email = String(new FormData(form).get('email') || '').trim();
      const submit = form.querySelector('button[type="submit"]');
      submit.classList.add('is-busy');
      submit.disabled = true;
      try {
        await Store.sendPasswordReset(email);
        success.hidden = false;
      } catch (error) {
        errorBox.textContent = error.message || 'Could not send that reset link.';
        errorBox.classList.add('is-visible');
      } finally {
        submit.classList.remove('is-busy');
        submit.disabled = false;
      }
    });
  }

  function openAccountSettings() {
    if (!state.user) {
      openAuth('login', 'Log in to manage your account.');
      return;
    }
    if (state.backend !== 'firebase' || !cloud) {
      toast('Account settings need the Firebase backend.', 'error');
      return;
    }

    const user = state.user;
    const profile = currentProfile() || { username: user.username, photo: '', accent: 'violet' };
    const hasPassword = Boolean(user.hasPassword);
    const accountEmail = user.email || '';
    const legacyEmail = isInternalEmail(accountEmail);
    const emailNote = legacyEmail
      ? 'Legacy internal address: ' + accountEmail + ' (cannot receive mail)'
      : accountEmail
        ? 'Signed-in email: ' + accountEmail + (user.emailVerified ? ' (verified)' : ' (not verified)')
        : 'No email address on this account yet.';

    const panel = openModal(
      '<div class="settings">' +
        '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
        '<p class="eyebrow small">Account &amp; security</p>' +
        '<h2>Your Storyforge account</h2>' +
        '<p class="modal-sub">Everything private lives here. Your bio, photo and social links are on the public profile instead.</p>' +
        '<div class="settings-identity">' +
          avatarHtml(profile.username, 'md', profile) +
          '<div><strong>@' + esc(profile.username) + '</strong><span>' + esc(emailNote) + '</span></div>' +
        '</div>' +
        '<section class="settings-block">' +
          '<h3>' + ICONS.user + ' Username</h3>' +
          '<p>Your name updates everywhere you have posted. Old links to @' + esc(profile.username) + ' will not follow the new name.</p>' +
          '<form id="username-form" class="settings-form" novalidate>' +
            '<label>New username<input name="username" value="' + esc(profile.username) + '" minlength="3" maxlength="24" pattern="[A-Za-z0-9_\\-]{3,24}" required></label>' +
            '<p class="form-error" id="username-error" role="alert"></p>' +
            '<button type="submit" class="btn btn-ghost">Save username</button>' +
          '</form>' +
        '</section>' +
        '<section class="settings-block">' +
          '<h3>' + ICONS.mail + ' Email address</h3>' +
          '<p>' + (legacyEmail
            ? 'This account was created before email signup, so it uses an internal address that cannot receive mail. Add your real email below. Firebase will send a confirmation link to it; click that link to finish the change, then refresh this page and sign in with the new address instead of your username.'
            : accountEmail
              ? 'This is the address you sign in with and where verification and password-reset links are sent. ' +
                (user.emailVerified ? 'It is verified.' : 'It is not verified yet — check your inbox for the link.') +
                ' To change it, enter the new address below. Firebase will send a confirmation link to the new inbox; your current email stays active until you click it. Refresh this page after confirming.'
              : 'Add a real email so you can verify the account and reset your password.') + '</p>' +
          (needsVerification()
            ? '<button type="button" class="btn btn-ghost" data-action="verify-email">' + ICONS.mail + ' Resend or check verification</button>'
            : '') +
          '<form id="email-form" class="settings-form" novalidate>' +
            '<label>New email address<input type="email" name="email" value="' + esc(legacyEmail ? '' : accountEmail) + '" placeholder="' + (legacyEmail ? 'Your real email, e.g. you@outlook.com' : 'you@example.com') + '" autocomplete="email" required></label>' +
            '<label>Current password<input type="password" name="password" autocomplete="current-password" placeholder="Confirm it is you" required></label>' +
            '<p class="form-error" id="email-error" role="alert"></p>' +
            '<button type="submit" class="btn btn-ghost">' + (legacyEmail ? 'Send confirmation link' : 'Change email') + '</button>' +
          '</form>' +
        '</section>' +
        '<section class="settings-block">' +
          '<h3>' + ICONS.lock + ' Password</h3>' +
          (hasPassword
            ? '<p>Changing your password signs out other sessions on some devices. Use at least 8 characters.</p>' +
              '<form id="password-form" class="settings-form" novalidate>' +
                '<label>Current password<input type="password" name="current" autocomplete="current-password" required></label>' +
                '<label>New password<input type="password" name="next" minlength="8" autocomplete="new-password" required></label>' +
                '<label>Confirm new password<input type="password" name="confirm" minlength="8" autocomplete="new-password" required></label>' +
                '<p class="form-error" id="password-error" role="alert"></p>' +
                '<button type="submit" class="btn btn-ghost">Change password</button>' +
              '</form>'
            : '<p>This account has no Storyforge password yet. Use the reset link to set one.</p>' +
              '<button type="button" class="btn btn-ghost" data-action="reset-password">' + ICONS.mail + ' Email me a reset link</button>') +
        '</section>' +
        (isOwner()
          ? '<p class="form-note owner-note">' + ICONS.crown + ' Owner note: changing your username away from MeAryanXD gives up owner permissions. The owner is recognised by the profile name.</p>'
          : '') +
        '<div class="settings-foot">' +
          (isOwner()
            ? '<button type="button" class="btn btn-ghost" data-action="moderation">' + ICONS.shield + ' Moderation queue</button>'
            : '') +
          '<button type="button" class="btn btn-ghost" id="settings-signout">' + ICONS.logout + ' Sign out</button>' +
          '<button type="button" class="btn btn-primary" data-action="edit-profile">' + ICONS.edit + ' Edit public profile</button>' +
        '</div>' +
      '</div>',
      { className: 'modal-settings' }
    );

    const clearError = (id) => {
      const box = panel.querySelector('#' + id);
      if (box) box.classList.remove('is-visible');
    };
    const showError = (id, message) => {
      const box = panel.querySelector('#' + id);
      if (!box) return;
      box.textContent = message;
      box.classList.add('is-visible');
    };
    const busy = (button, on) => {
      if (!button) return;
      button.classList.toggle('is-busy', on);
      button.disabled = on;
    };

    const usernameForm = panel.querySelector('#username-form');
    usernameForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearError('username-error');
      const value = String(new FormData(usernameForm).get('username') || '').trim();
      if (!usernamePattern.test(value)) {
        showError('username-error', 'Username must be 3-24 characters using letters, numbers, _ or -.');
        return;
      }
      if (value === profile.username) {
        showError('username-error', 'That is already your username.');
        return;
      }
      const submit = usernameForm.querySelector('button[type="submit"]');
      busy(submit, true);
      try {
        const saved = await Store.changeUsername(value);
        const refreshed = saved && saved.uid ? await Store.getProfile(saved.uid) : null;
        if (profile.username) delete state.profileByName[profile.username.toLowerCase()];
        mergeProfiles([refreshed || saved]);
        closeModal();
        toast('Username changed to @' + saved.username + '.', 'success');
        if (state.profileView) openProfile(saved.username);
        else render();
      } catch (error) {
        showError('username-error', error.message || 'Could not change that username.');
      } finally {
        busy(submit, false);
      }
    });

    const emailForm = panel.querySelector('#email-form');
    emailForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearError('email-error');
      const data = new FormData(emailForm);
      const email = String(data.get('email') || '').trim();
      const password = String(data.get('password') || '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showError('email-error', 'Enter a valid email address.');
        return;
      }
      if (email.toLowerCase() === accountEmail.toLowerCase()) {
        showError('email-error', 'That is already your email address.');
        return;
      }
      const submit = emailForm.querySelector('button[type="submit"]');
      busy(submit, true);
      try {
        const sentTo = await Store.changeEmail(email, password);
        closeModal();
        toast('Confirmation link sent to ' + sentTo + '. Open it to finish changing your email.', 'success');
        render();
      } catch (error) {
        showError('email-error', error.message || 'Could not save that email.');
      } finally {
        busy(submit, false);
      }
    });

    const passwordForm = panel.querySelector('#password-form');
    if (passwordForm) {
      passwordForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        clearError('password-error');
        const data = new FormData(passwordForm);
        const current = String(data.get('current') || '');
        const next = String(data.get('next') || '');
        const confirm = String(data.get('confirm') || '');
        if (next.length < 8) {
          showError('password-error', 'The new password must be at least 8 characters.');
          return;
        }
        if (next !== confirm) {
          showError('password-error', 'The two new passwords do not match.');
          return;
        }
        const submit = passwordForm.querySelector('button[type="submit"]');
        busy(submit, true);
        try {
          await Store.changePassword(current, next);
          closeModal();
          toast('Password changed. Keep it somewhere safe.', 'success');
          render();
        } catch (error) {
          showError('password-error', error.message || 'Could not change your password.');
        } finally {
          busy(submit, false);
        }
      });
    }

    const resetButton = panel.querySelector('[data-action="reset-password"]');
    if (resetButton) {
      resetButton.addEventListener('click', () => {
        openResetPassword(accountEmail);
      });
    }

    const signout = panel.querySelector('#settings-signout');
    if (signout) {
      signout.addEventListener('click', async () => {
        await Store.logout();
        state.profileView = null;
        state.mine = false;
        closeModal();
        toast('Logged out. Your stories will be here when you return.', 'info');
        if (window.location.hash.indexOf('#/u/') === 0 || window.location.hash === '#/me') {
          window.location.hash = '#/';
        } else {
          render();
        }
      });
    }
  }

  function openCompose(defaultSection) {
    if (state.backend === 'none') {
      openSetup();
      return;
    }
    if (!state.user) {
      openAuth('signup', 'Create an account to share your work with the community.');
      return;
    }
    if (needsVerification()) {
      openVerifyEmail();
      return;
    }

    const initialSection =
      defaultSection && defaultSection !== 'all' ? defaultSection : 'poetry';

    const panel = openModal(
      '<form class="form" id="compose-form" novalidate>' +
        '<button type="button" class="icon-btn modal-x" data-action="close-modal" aria-label="Close">' + ICONS.x + '</button>' +
        '<p class="eyebrow small">New post</p>' +
        '<h2>Share something worth reading</h2>' +
        '<p class="modal-sub">Write it here. Inkwell, the friendly filter bot, reads along and keeps the forge kind.</p>' +
        '<fieldset class="section-picker">' +
          '<legend>Where does it belong?</legend>' +
          SECTIONS.map(
            (section) =>
              '<label class="pick pick-' + section.accent + '">' +
                '<input type="radio" name="section" value="' + section.id + '"' + (section.id === initialSection ? ' checked' : '') + '>' +
                '<span class="pick-icon">' + ICONS[section.icon] + '</span>' +
                '<span class="pick-text"><strong>' + esc(section.name) + '</strong><small>' + esc(section.tagline) + '</small></span>' +
              '</label>'
          ).join('') +
        '</fieldset>' +
        gamePickerHtml('', 'compose') +
        '<label>Title' +
          '<input name="title" minlength="3" maxlength="120" placeholder="Give it a title worth clicking…" required>' +
        '</label>' +
        '<label>Your writing' +
          '<textarea name="body" minlength="10" maxlength="20000" placeholder="Start anywhere. A line, a scene, a whole world…" required></textarea>' +
        '</label>' +
        '<div class="scan-card" id="scan-card" data-tone="idle">' +
          '<span class="scan-icon">' + ICONS.shield + '</span>' +
          '<div><strong class="scan-title">Inkwell is reading along</strong><p class="scan-copy">No swearing, slurs or explicit content will reach the feed.</p></div>' +
        '</div>' +
        '<div class="form-foot"><span id="word-count">0 words</span><span>10-20,000 characters</span></div>' +
        '<p class="contact-hint compose-hint">' + ICONS.sparkles + ' Your Instagram and LinkedIn icons come from your profile, so they are added automatically. <a href="#/me" data-action="open-profile" data-username="me">Edit profile</a></p>' +
        '<p class="form-error" id="compose-error" role="alert"></p>' +
        '<button type="submit" class="btn btn-primary btn-block">' + ICONS.plus + ' Publish</button>' +
      '</form>',
      { className: 'modal-compose' }
    );

    const form = panel.querySelector('#compose-form');
    const errorBox = panel.querySelector('#compose-error');
    const titleInput = form.querySelector('input[name="title"]');
    const textarea = form.querySelector('textarea[name="body"]');
    const counter = panel.querySelector('#word-count');
    const scanCard = panel.querySelector('#scan-card');
    const scanTitle = panel.querySelector('.scan-title');
    const scanCopy = panel.querySelector('.scan-copy');
    bindGamePicker(form, 'compose');

    const updateCount = () => {
      const words = textarea.value.trim() ? textarea.value.trim().split(/\s+/).length : 0;
      counter.textContent = words + (words === 1 ? ' word' : ' words');
    };

    const paintScan = (result) => {
      const empty = !titleInput.value.trim() && !textarea.value.trim();
      let tone = 'idle';
      let heading = 'Inkwell is reading along';
      let message = 'No swearing, slurs or explicit content will reach the feed.';

      if (!empty && result) {
        if (result.blocked) {
          tone = 'block';
          heading = 'Inkwell paused this draft';
        } else if (result.changed) {
          tone = 'warn';
          heading = 'Inkwell will soften the sharp edges';
        } else {
          tone = 'ok';
          heading = 'Inkwell approves';
        }
        message = reviewMessage(result);
      }

      scanCard.dataset.tone = tone;
      scanTitle.textContent = heading;
      scanCopy.textContent = message;
    };

    const refreshDraft = () => {
      updateCount();
      paintScan(reviewContent({ title: titleInput.value, body: textarea.value }));
    };

    titleInput.addEventListener('input', refreshDraft);
    textarea.addEventListener('input', refreshDraft);
    refreshDraft();

    const showError = (message) => {
      errorBox.textContent = message;
      errorBox.classList.add('is-visible');
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const title = String(data.get('title') || '').trim();
      const body = String(data.get('body') || '').trim();
      const section = String(data.get('section') || '');
      const game = cleanGame(data.get('game'));
      const submit = form.querySelector('button[type="submit"]');

      errorBox.classList.remove('is-visible');

      if (!SECTION_MAP[section]) {
        showError('Choose a section for your post.');
        return;
      }

      const scan = reviewContent({ title, body });
      paintScan(scan);
      if (scan.blocked) {
        showError(reviewMessage(scan));
        return;
      }

      const cleanTitle = scan.cleanTitle.trim();
      const cleanBody = scan.cleanBody.trim();
      if (cleanTitle.length < 3) {
        showError('Give your post a title of at least 3 characters.');
        return;
      }
      if (cleanBody.length < 10) {
        showError('Write at least 10 characters before publishing.');
        return;
      }

      submit.classList.add('is-busy');
      submit.disabled = true;

      try {
        const post = await Store.createPost({
          section,
          title: cleanTitle,
          body: cleanBody,
          game,
        });
        closeModal();
        toast(
          'Published to ' + SECTION_MAP[section].name + '.' +
            (scan.changed
              ? ' Inkwell softened ' + plural(scan.mildCount, 'word', 'words') + ' to keep it friendly.'
              : ''),
          'success'
        );
        // Point at the section before fetching so the fresh page is cached
        // under the shelf the writer is about to land on.
        state.query = '';
        const search = $('#search');
        if (search) search.value = '';
        state.section = section;
        state.mine = false;
        state.profileView = null;
        state.page = null;
        invalidateFeedCache();
        await loadPosts({ reset: true });
        // The fresh story is at the top of its shelf, so land there instead of
        // restoring an older scroll position for that section.
        state.scrollPositions.set('#/s/' + section, 0);
        if (window.location.hash !== '#/s/' + section) {
          goToSection(section);
        } else {
          render();
        }
        window.setTimeout(() => {
          const card = $('#feed [data-id="' + post.id + '"]');
          if (card) {
            card.classList.add('is-new');
            window.setTimeout(() => card.classList.remove('is-new'), 2400);
          }
        }, 60);
        window.setTimeout(prefetchSections, 1200);
      } catch (error) {
        showError(error.message || 'Could not publish that. Try again.');
      } finally {
        submit.classList.remove('is-busy');
        submit.disabled = false;
      }
    });
  }

  function openPost(id) {
    if (!id) return;
    const hash = '#/post/' + encodeURIComponent(id);
    if (window.location.hash === hash) {
      loadRouteData().then(render);
    } else {
      window.location.hash = hash;
    }
  }

  function findComment(id) {
    return (state.postView && state.postView.comments || []).find((comment) => comment.id === id) || null;
  }

  /** Update just the vote buttons instead of rebuilding the whole feed. */
  function refreshVoteSurfaces(id) {
    const post = state.posts.find((entry) => entry.id === id) ||
      (state.postView && state.postView.post && state.postView.post.id === id ? state.postView.post : null);
    if (!post) return;

    const voted = myVoteFor(post) === 1;
    const score = scoreOf(post);

    $$('[data-action="vote"]').forEach((button) => {
      if (button.dataset.id !== id) return;
      button.setAttribute('aria-pressed', String(voted));

      if (button.classList.contains('vote-btn')) {
        button.classList.toggle('is-voted', voted);
        const scoreEl = button.parentElement && button.parentElement.querySelector('.score');
        if (scoreEl) {
          scoreEl.textContent = String(score);
          scoreEl.setAttribute('aria-label', score + ' upvotes');
        }
        return;
      }

      button.classList.toggle('btn-primary', voted);
      button.classList.toggle('btn-ghost', !voted);
      const spans = button.querySelectorAll('span');
      if (spans.length) spans[0].textContent = voted ? 'Upvoted' : 'Upvote';
      if (spans.length > 1) spans[spans.length - 1].textContent = String(score);
    });

    $$('.btn-activity').forEach((button) => {
      if (button.dataset.id !== id) return;
      const count = button.querySelector('.activity-count');
      if (count && state.postView && state.postView.post && state.postView.post.id === id) {
        const replies = (state.postView.comments || []).filter((comment) => !comment.deletedAt).length;
        count.textContent = String(score + replies);
      }
    });
  }

  // Votes paint instantly and queue one write at a time per post, so a tap on a
  // phone never waits for Firestore and quick taps can never land out of order.
  const voteJobs = new Map();

  function optimisticVote(post, next) {
    const key = state.user ? state.user.uid || state.user.username : '';
    const votes = { ...(post.votes || {}) };
    if (key) {
      if (next === 1) votes[key] = 1;
      else delete votes[key];
    }
    const score = Object.values(votes).reduce((total, value) => total + Number(value || 0), 0);
    return { votes, score };
  }

  function storeVotePost(id, patch) {
    const index = state.posts.findIndex((entry) => entry.id === id);
    if (index !== -1) state.posts[index] = { ...state.posts[index], ...patch };
    if (state.postView && state.postView.post && state.postView.post.id === id) {
      state.postView.post = { ...state.postView.post, ...patch };
    }
    const current = index !== -1
      ? state.posts[index]
      : (state.postView && state.postView.post);
    if (current && current.id === id) updateCachedPost(current);
    refreshVoteSurfaces(id);
  }

  function handleVote(id, section) {
    const post = state.posts.find((entry) => entry.id === id) ||
      (state.postView && state.postView.post && state.postView.post.id === id ? state.postView.post : null);
    if (!post) return;

    if (!state.user) {
      openAuth('login', 'Sign in to upvote stories and ideas.');
      return;
    }

    const current = myVoteFor(post);
    const next = current === 1 ? 0 : 1;
    const baseline = { votes: { ...(post.votes || {}) }, score: scoreOf(post), myVote: current };

    // Paint the new state immediately; the network catches up in the background.
    const optimistic = optimisticVote(post, next);
    storeVotePost(id, { votes: optimistic.votes, score: optimistic.score, myVote: next });

    const job = voteJobs.get(id);
    if (job) {
      // A write is already in flight. Record the newest desired state and let
      // the running loop send it once the current write settles.
      job.desired = next;
      return;
    }
    voteJobs.set(id, { desired: next, baseline });
    void flushVotes(section, id);
  }

  async function flushVotes(section, id) {
    const job = voteJobs.get(id);
    if (!job) return;
    try {
      while (job.desired !== null) {
        const target = job.desired;
        job.desired = null;
        let updated;
        try {
          updated = await Store.vote(section, id, target);
        } catch (error) {
          if (job.desired !== null) continue; // a newer tap superseded this write
          throw error;
        }
        if (job.desired !== null) continue; // merge only the newest write
        storeVotePost(id, updated);
        renderSidebar();
        renderHero();
        toast(target === 1 ? 'Upvoted. Thanks for the lift.' : 'Upvote removed.', 'success');
      }
    } catch (error) {
      // Put back the last confirmed state if the write was rejected.
      storeVotePost(id, job.baseline);
      toast(error.message || 'Could not register that vote.', 'error');
    } finally {
      voteJobs.delete(id);
    }
  }

  async function handleDelete(button) {
    const id = button.dataset.id;
    const section = button.dataset.section;
    const compact = button.dataset.compact === '1';
    const label = button.dataset.label || 'Delete';
    const restore = () => {
      button.innerHTML = ICONS.trash + (compact ? '' : ' ' + esc(label));
    };

    if (!button.dataset.armed) {
      button.dataset.armed = '1';
      button.classList.add('is-armed');
      button.innerHTML = ICONS.trash + (compact ? ' Confirm?' : ' Click again to confirm');
      window.setTimeout(() => {
        if (!button.isConnected) return;
        delete button.dataset.armed;
        button.classList.remove('is-armed');
        restore();
      }, 4000);
      return;
    }

    const removedPost =
      state.posts.find((post) => post.id === id) ||
      (state.postView && state.postView.post && state.postView.post.id === id
        ? state.postView.post
        : null);
    const wasPostPage = state.postViewId === id;

    try {
      await Store.deletePost(section, id);
      forgetPostLocally(removedPost);
      removeCachedPost(id);
      toast('Post deleted permanently. The shelf is yours again.', 'success');
      if (wasPostPage) {
        window.location.hash = '#/';
        render();
      } else {
        await loadPosts({ reset: true });
        render();
      }
      loadStats({ force: true }).then((changed) => {
        if (changed) renderStatsSurfaces();
      });
    } catch (error) {
      toast(error.message || 'Could not delete that post.', 'error');
    }
  }

  async function handlePurgeDeleted(button) {
    const label = 'Purge old deleted content';
    if (!button.dataset.armed) {
      button.dataset.armed = '1';
      button.classList.add('is-armed');
      button.textContent = 'Click again to purge permanently';
      window.setTimeout(() => {
        if (!button.isConnected) return;
        delete button.dataset.armed;
        button.classList.remove('is-armed');
        button.textContent = label;
      }, 5000);
      return;
    }

    delete button.dataset.armed;
    button.disabled = true;
    button.classList.remove('is-armed');
    button.textContent = 'Purging…';
    try {
      const removed = await Store.purgeDeletedContent();
      toast(
        removed
          ? 'Permanently removed ' + removed + ' deleted item' + (removed === 1 ? '' : 's') + '.'
          : 'Nothing left to purge. The database is already clean.',
        'success'
      );
      invalidateFeedCache();
      await loadPosts({ reset: true });
      await loadStats({ force: true });
      render();
    } catch (error) {
      toast(error.message || 'Could not purge deleted content.', 'error');
      button.disabled = false;
      button.textContent = label;
    }
  }

  /* ------------------------------------------------------------------------
     Toasts
     ------------------------------------------------------------------------ */

  function toast(message, type) {
    const root = $('#toast-root');
    if (!root) return;
    const kind = type || 'info';
    const icon = kind === 'success' ? ICONS.check : kind === 'error' ? ICONS.alert : ICONS.info;

    const element = document.createElement('div');
    element.className = 'toast toast-' + kind;
    element.innerHTML = '<span class="toast-icon">' + icon + '</span><span>' + esc(message) + '</span>';
    root.appendChild(element);

    window.setTimeout(() => {
      element.classList.add('is-out');
      window.setTimeout(() => element.remove(), 320);
    }, 3800);
  }

  /* ------------------------------------------------------------------------
     Events
     ------------------------------------------------------------------------ */

  function bindEvents() {
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('input', onInput);
    window.addEventListener('hashchange', onRouteChange);

    const dismiss = $('#banner-dismiss');
    if (dismiss) {
      dismiss.addEventListener('click', () => {
        sessionStorage.setItem('storyforge.banner.dismissed', '1');
        renderStatusBanner();
      });
    }

    // Warm a shelf as soon as the pointer or keyboard focus reaches its tab.
    const sectionBar = $('#section-bar');
    if (sectionBar) {
      sectionBar.addEventListener('pointerenter', onSectionIntent, true);
      sectionBar.addEventListener('focusin', onSectionIntent);
      sectionBar.addEventListener('touchstart', onSectionIntent, { passive: true });
    }
  }

  async function onClick(event) {
    // Contact icons are real links inside clickable cards. Let the browser
    // follow them instead of opening the post modal too.
    if (event.target.closest('a[data-contact]')) return;

    const trigger = event.target.closest('[data-action]');
    if (!trigger) return;
    const action = trigger.dataset.action;

    try {
      switch (action) {
        case 'section':
          goToSection(trigger.dataset.section);
          break;

        case 'mine':
          if (window.location.hash === '#/mine') {
            state.mine = true;
            state.section = 'all';
            render();
          } else {
            window.location.hash = '#/mine';
          }
          break;

        case 'sort':
          state.sort = trigger.dataset.sort === 'top' ? 'top' : 'new';
          renderFeed();
          break;

        case 'search-game': {
          const game = cleanGame(trigger.dataset.game);
          if (!game) break;
          state.query = game;
          state.section = 'all';
          state.mine = false;
          state.profileView = null;
          state.page = null;
          const search = $('#search');
          if (search) search.value = game;
          if (window.location.hash && window.location.hash !== '#/') {
            window.location.hash = '#/';
          } else {
            render();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          break;
        }

        case 'clear-search': {
          state.query = '';
          const search = $('#search');
          if (search) search.value = '';
          renderFeed();
          renderHero();
          break;
        }

        case 'open-profile':
          openProfile(trigger.dataset.username || 'me');
          break;

        case 'edit-profile':
          openProfileEditor();
          break;

        case 'account':
          openAccountSettings();
          break;

        case 'reset-password':
          openResetPassword(state.user && state.user.email ? state.user.email : '');
          break;

        case 'verify-email':
          openVerifyEmail();
          break;

        case 'share-profile': {
          const username = trigger.dataset.username || (state.user && state.user.username) || '';
          const url = window.location.origin + window.location.pathname + '#/u/' + encodeURIComponent(username);
          try {
            if (navigator.share) {
              await navigator.share({ title: '@' + username + ' on Storyforge', url });
            } else if (navigator.clipboard) {
              await navigator.clipboard.writeText(url);
              toast('Profile link copied. Share it anywhere.', 'success');
            } else {
              toast(url, 'info');
            }
          } catch (error) {
            /* user cancelled the share sheet */
          }
          break;
        }

        case 'compose':
          openCompose(state.section);
          break;

        case 'login':
          openAuth('login');
          break;

        case 'signup':
          openAuth('signup');
          break;

        case 'auth-tab':
          openAuth(trigger.dataset.mode);
          break;

        case 'logout':
          clearActivity();
          await Store.logout();
          state.mine = false;
          toast('Logged out. Your stories will be here when you return.', 'info');
          render();
          break;

        case 'about':
          openAbout();
          break;

        case 'setup':
          openSetup();
          break;

        case 'close-modal':
          closeModal();
          break;

        case 'open-post':
          openPost(trigger.dataset.id);
          break;

        case 'load-more':
          await loadMorePosts();
          break;

        case 'retry-post':
          state.postView = { id: trigger.dataset.id, loading: true, post: null, comments: [], commentsError: '', error: '' };
          await loadPostView(trigger.dataset.id);
          render();
          break;

        case 'share-post':
          await sharePost(trigger.dataset.id);
          break;

        case 'edit-post': {
          const editable = state.posts.find((post) => post.id === trigger.dataset.id) ||
            (state.postView && state.postView.post);
          openEditPost(editable);
          break;
        }

        case 'report-post':
          openReportModal('post', trigger.dataset.id, trigger.dataset.id, trigger.dataset.author || '');
          break;

        case 'report-comment':
          openReportModal('comment', trigger.dataset.id, trigger.dataset.post, trigger.dataset.author || '');
          break;

        case 'reply-to':
          state.replyTo = trigger.dataset.id;
          renderPostView();
          break;

        case 'cancel-reply':
          state.replyTo = null;
          renderPostView();
          break;

        case 'edit-comment':
          openCommentEditor(findComment(trigger.dataset.id));
          break;

        case 'delete-comment':
          await handleDeleteComment(trigger);
          break;

        case 'resolve-report':
          await Store.resolveReport(trigger.dataset.id, trigger.dataset.status);
          toast('Report ' + (trigger.dataset.status === 'dismissed' ? 'dismissed.' : 'resolved.'), 'success');
          await openModerationQueue();
          break;

        case 'moderation':
          await openModerationQueue();
          break;

        case 'notifications':
          await openNotifications();
          break;

        case 'post-activity':
          await openPostActivity();
          break;

        case 'vote':
          await handleVote(trigger.dataset.id, trigger.dataset.section);
          break;

        case 'delete-post':
          await handleDelete(trigger);
          break;

        case 'purge-deleted':
          await handlePurgeDeleted(trigger);
          break;

        case 'retry':
          await retryLoad();
          break;

        default:
          break;
      }
    } catch (error) {
      console.error(error);
      toast(error.message || 'Something went wrong.', 'error');
    }
  }

  function onKeydown(event) {
    if (event.key === 'Escape') {
      const root = $('#modal-root');
      if (root && root.innerHTML) closeModal();
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      if (event.target.closest('a[href]')) return;
      const card = event.target.closest('[data-action="open-post"]');
      if (card && event.target === card) {
        event.preventDefault();
        openPost(card.dataset.id);
      }
    }
  }

  function onInput(event) {
    if (event.target && event.target.id === 'search') {
      state.query = event.target.value;
      renderFeed();
      renderHero();
    }
  }

  async function retryLoad() {
    state.loadError = '';
    try {
      await loadPosts();
      toast('Feed refreshed.', 'success');
    } catch (error) {
      state.loadError = error.message;
      toast(error.message, 'error');
    }
    render();
  }

  /* ------------------------------------------------------------------------
     Go
     ------------------------------------------------------------------------ */

  boot();
})();
