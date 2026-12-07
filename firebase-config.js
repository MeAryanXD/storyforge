/* ==========================================================================
   Storyforge — Firebase configuration
   --------------------------------------------------------------------------
   Paste the config object from your Firebase project here.

   Where to find it:
     Firebase console → Project settings (gear icon) → General
     → Your apps → Web app → SDK setup and configuration → Config

   These values are NOT secrets. Firebase web keys are public by design, and
   they grant nothing on their own: firestore.rules decides who may read and
   write what. Passwords are never stored here — they go to Firebase
   Authentication, which hashes and stores them on Google's servers.

   Until you replace the placeholders below, the site shows a setup notice and
   will not save anything.
   ========================================================================== */

export const firebaseConfig = {
  apiKey: "AIzaSyD6rjeohRe2I8NPQ8Noq6hdqfzieoZ9LP0",
  authDomain: "story-forge-126e7.firebaseapp.com",
  projectId: "story-forge-126e7",
  storageBucket: "story-forge-126e7.firebasestorage.app",
  messagingSenderId: "778617855959",
  appId: "1:778617855959:web:5b14a11b65ccbcbeac7592",
  measurementId: "G-QDBL8B8KQ2"
};

/* --------------------------------------------------------------------------
   Storage switch
   --------------------------------------------------------------------------
   false (default) keeps profile photos inline in the Firestore profile
   document. That works on the free Spark plan with no card.

   true uploads new profile photos to Firebase Storage and saves only the
   public download URL. Firebase Storage now needs the Blaze (pay-as-you-go)
   plan, so only turn this on after you have enabled Storage, published
   storage.rules, and are comfortable with the free monthly allowance.
   If an upload fails, media.js falls back to the inline photo automatically.
   -------------------------------------------------------------------------- */
export const storageEnabled = false;
