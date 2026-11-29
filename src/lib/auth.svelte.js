// Auth state shared by all views.
// - Host: email/password account (email fixed in config, page asks for password).
// - Participants: anonymous accounts (step 4).
import {
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { auth } from './firebase.js';
import { HOST_EMAIL } from '../firebase.config.js';

export const authState = $state({
  ready: !auth, // nothing to wait for in local mode
  user: null,
  get isHost() {
    return this.user?.email?.toLowerCase() === HOST_EMAIL.toLowerCase();
  },
});

if (auth) {
  onAuthStateChanged(auth, (user) => {
    authState.user = user;
    authState.ready = true;
  });
}

const FRIENDLY = {
  'auth/invalid-credential': 'Wrong password.',
  'auth/wrong-password': 'Wrong password.',
  'auth/user-not-found': 'Host account not found — create it in the Firebase console.',
  'auth/too-many-requests': 'Too many attempts. Wait a minute and try again.',
  'auth/network-request-failed': 'Network error — check your connection.',
  'auth/operation-not-allowed': 'That sign-in method is not enabled in the Firebase console.',
};

export async function hostLogin(password) {
  try {
    await signInWithEmailAndPassword(auth, HOST_EMAIL, password);
    return null;
  } catch (e) {
    return FRIENDLY[e.code] ?? `Sign-in failed (${e.code ?? e.message}).`;
  }
}

// Participants (and the presenter screen) get an anonymous account. Firebase
// persists it in the browser, so a refresh keeps the same uid — and the same
// score. If the host is already signed in in this browser, that's kept.
export async function ensureParticipantAuth() {
  if (auth.currentUser) return auth.currentUser;
  const { user } = await signInAnonymously(auth);
  return user;
}

export function logout() {
  return signOut(auth);
}
