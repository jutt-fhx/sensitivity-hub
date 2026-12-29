import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { firebaseConfig, isFirebaseConfigured } from './config.js';

let app = null;
// Local testing only: set VITE_USE_EMULATORS=true with a demo- project.
export const EMULATORS = import.meta.env.VITE_USE_EMULATORS === 'true';
let authLinked = false;
let dbLinked = false;

// Lazily initializes Firebase. Returns null when no valid config is present,
// so the site still runs (with sign-in disabled) before Firebase is set up.
export function getFirebaseApp() {
  if (!isFirebaseConfigured) return null;
  if (!app) app = initializeApp(firebaseConfig);
  return app;
}

export function getFirebaseAuth() {
  const instance = getFirebaseApp();
  if (!instance) return null;
  const auth = getAuth(instance);
  if (EMULATORS && !authLinked) { authLinked = true; connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); }
  return auth;
}

// Firestore is loaded on demand so it stays out of the initial bundle until a
// feature actually needs it.
export async function getDb() {
  const instance = getFirebaseApp();
  if (!instance) return null;
  const { getFirestore, connectFirestoreEmulator } = await import('firebase/firestore');
  const db = getFirestore(instance);
  if (EMULATORS && !dbLinked) { dbLinked = true; connectFirestoreEmulator(db, '127.0.0.1', 8089); }
  return db;
}

export { isFirebaseConfigured };
