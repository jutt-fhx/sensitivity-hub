import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from '../firebase/app.js';
import { buildProfile, ensureUserProfile } from './userProfile.js';

// status: 'loading' | 'signed-in' | 'signed-out' | 'unconfigured'
let state = { status: isFirebaseConfigured ? 'loading' : 'unconfigured', user: null, profile: null };
const listeners = new Set();

function setState(next) {
  state = next;
  listeners.forEach((listener) => listener(state));
}

export const getAuthState = () => state;

export function subscribeAuth(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function initAuth() {
  const auth = getFirebaseAuth();
  if (!auth) {
    setState({ status: 'unconfigured', user: null, profile: null });
    return;
  }
  onAuthStateChanged(
    auth,
    (user) => {
      setState({ status: user ? 'signed-in' : 'signed-out', user, profile: buildProfile(user) });
      if (user) ensureUserProfile(user).catch(() => {});
    },
    () => setState({ status: 'signed-out', user: null, profile: null }),
  );
}

function requireAuth() {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error('Firebase is not configured yet. Add your values to a .env file (see .env.example).');
  return auth;
}

const ERROR_MESSAGES = {
  'auth/invalid-email': 'That email address does not look right.',
  'auth/missing-password': 'Please enter your password.',
  'auth/weak-password': 'Password is too weak. Use at least 6 characters.',
  'auth/email-already-in-use': 'An account with this email already exists. Try signing in instead.',
  'auth/user-not-found': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
  'auth/popup-blocked': 'Your browser blocked the sign-in popup. Allow popups and try again.',
  'auth/popup-closed-by-user': 'Sign-in was cancelled.',
  'auth/cancelled-popup-request': 'Sign-in was cancelled.',
  'auth/unauthorized-domain': 'This domain is not authorized in Firebase Authentication settings.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled in the Firebase console.',
};

export function friendlyAuthError(error) {
  return ERROR_MESSAGES[error?.code] || error?.message || 'Something went wrong. Please try again.';
}

export async function signInWithGoogle() {
  const auth = requireAuth();
  await signInWithPopup(auth, new GoogleAuthProvider());
}

export async function registerWithEmail({ email, password, displayName }) {
  const auth = requireAuth();
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  const name = displayName?.trim();
  if (name) {
    try {
      await updateProfile(credential.user, { displayName: name });
    } catch {
      // The account exists; a display name failure should not block sign-up.
    }
    setState({ status: 'signed-in', user: credential.user, profile: buildProfile(credential.user) });
  }
}

export async function loginWithEmail({ email, password }) {
  const auth = requireAuth();
  await signInWithEmailAndPassword(auth, email, password);
}

export async function logout() {
  const auth = requireAuth();
  await signOut(auth);
}
