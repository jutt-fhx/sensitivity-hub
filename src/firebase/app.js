import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { firebaseConfig, isFirebaseConfigured } from './config.js';

let app = null;

// Lazily initializes Firebase. Returns null when no valid config is present,
// so the site still runs (with sign-in disabled) before Firebase is set up.
export function getFirebaseApp() {
  if (!isFirebaseConfigured) return null;
  if (!app) app = initializeApp(firebaseConfig);
  return app;
}

export function getFirebaseAuth() {
  const instance = getFirebaseApp();
  return instance ? getAuth(instance) : null;
}

// Firestore is loaded on demand so it stays out of the initial bundle until a
// feature actually needs it.
export async function getDb() {
  const instance = getFirebaseApp();
  if (!instance) return null;
  const { getFirestore } = await import('firebase/firestore');
  return getFirestore(instance);
}

export { isFirebaseConfigured };
