import { useEffect, useState } from 'react';
import {
  browserSessionPersistence, connectAuthEmulator, getAuth, onAuthStateChanged,
  setPersistence, signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import { app } from './firebase';

// Only the admin page uses this file, so normal shoppers never start a login session.
// Being signed in only shows the admin screen. What protects the data is
// firestore.rules, which lets only the owner's account make changes.

let auth;
const ownerAuth = () => {
  if (!auth) {
    auth = getAuth(app);
    if (process.env.NODE_ENV === 'development' && process.env.REACT_APP_AUTH_EMULATOR) {
      connectAuthEmulator(auth, process.env.REACT_APP_AUTH_EMULATOR, { disableWarnings: true });
    }
  }
  return auth;
};

const LOGIN_ERRORS = {
  'auth/invalid-credential': 'Wrong email or password',
  'auth/wrong-password': 'Wrong email or password',
  'auth/user-not-found': 'Wrong email or password',
  'auth/invalid-email': 'Please enter a valid email address',
  'auth/too-many-requests': 'Too many wrong tries. Please wait a few minutes.',
  'auth/network-request-failed': 'No internet connection. Please try again.',
  'auth/user-disabled': 'This account has been switched off in Firebase.',
  'auth/operation-not-allowed': 'Email login is not switched on in Firebase yet.',
  'auth/configuration-not-found': 'Login is not switched on in Firebase yet.',
};

// Returns '' when the login worked, or a message to show.
export async function loginOwner(email, password) {
  try {
    // Same as before: closing the tab logs the owner out.
    await setPersistence(ownerAuth(), browserSessionPersistence);
    await signInWithEmailAndPassword(ownerAuth(), email.trim(), password);
    return '';
  } catch (err) {
    console.error('Login failed:', err.code);
    return LOGIN_ERRORS[err.code] || 'Login failed. Please try again.';
  }
}

export const logoutOwner = () => signOut(ownerAuth());

// undefined = still checking, null = signed out, object = signed in
export function useOwner() {
  const [user, setUser] = useState(undefined);
  useEffect(() => onAuthStateChanged(ownerAuth(), setUser, () => setUser(null)), []);
  return user;
}
