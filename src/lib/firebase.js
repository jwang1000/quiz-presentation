import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';
import { firebaseConfig } from '../firebase.config.js';

export const isConfigured = !!firebaseConfig.apiKey && firebaseConfig.apiKey !== 'REPLACE_ME';

const app = isConfigured ? initializeApp(firebaseConfig) : null;

export const auth = app ? getAuth(app) : null;
export const db = app ? getDatabase(app) : null;
