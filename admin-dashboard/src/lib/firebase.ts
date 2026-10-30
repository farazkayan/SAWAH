import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);
export const auth = getAuth(app);

import { onAuthStateChanged, User } from 'firebase/auth';

export let firestoreReady = false;

/**
 * Resolved when auth is initialized (even if user is null)
 */
export const authInitialized = new Promise<User | null>((resolve) => {
  onAuthStateChanged(auth, (user) => {
    firestoreReady = true;
    resolve(user);
  });
});

/**
 * Helper to ensure we have a logged in user before proceeding.
 * Throws if after initialization the user is still null.
 */
export async function waitForAuth(): Promise<User> {
  const user = await authInitialized;
  if (!user) {
    throw new Error('Authentication required. Please sign in.');
  }
  return user;
}
