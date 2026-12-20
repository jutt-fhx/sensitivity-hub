// Firebase WEB app configuration, read from Vite environment variables.
// These are public client identifiers (not secrets). Never add service
// account keys, private keys, or Admin SDK credentials anywhere in this project.
const env = import.meta.env;

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

// True only when the required values exist and are not the .env.example placeholders.
export const isFirebaseConfigured = ['apiKey', 'authDomain', 'projectId', 'appId'].every((key) => {
  const value = firebaseConfig[key];
  return typeof value === 'string' && value.trim() !== '' && !value.startsWith('your-');
});
