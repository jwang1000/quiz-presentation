// Participants and answers.
//
//   participants/{uid}:      { name, joinedAt }
//   answers/{qid}/{uid}:     { choice, answeredAt }   answeredAt = server time
//   answered/{qid}/{uid}:    true   (who answered, without the choice — readable
//                            by any signed-in user so the presenter can count)
//
// Who can read/write what is enforced in database.rules.json.
import { ref, onValue, set, update, serverTimestamp } from 'firebase/database';
import { db } from './firebase.js';
import { ensureParticipantAuth } from './auth.svelte.js';

export const NAME_MAX = 20;

// --- participants (shared listener, started on demand) ----------------------

export const roster = $state({ ready: false, error: null, list: {} });

let rosterStarted = false;

// Requires being signed in (rules: participants readable by any signed-in user).
export function watchRoster() {
  if (!db || rosterStarted) return;
  rosterStarted = true;
  onValue(
    ref(db, 'participants'),
    (snap) => {
      roster.list = snap.val() ?? {};
      roster.ready = true;
      roster.error = null;
    },
    (err) => {
      // Usually PERMISSION_DENIED: rules not published yet. Allow a retry.
      roster.error = err.message;
      rosterStarted = false;
    }
  );
}

// Joined participants as an array, in the order they joined.
export function joinedPeople() {
  return Object.entries(roster.list)
    .map(([uid, p]) => ({ uid, ...p }))
    .sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0));
}

export function cleanName(name) {
  return name.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX);
}

export function nameTaken(name, exceptUid) {
  const n = cleanName(name).toLowerCase();
  return Object.entries(roster.list).some(
    ([uid, p]) => uid !== exceptUid && p.name?.toLowerCase() === n
  );
}

// Signs in anonymously (if needed) and registers the display name.
export async function joinQuiz(name) {
  const user = await ensureParticipantAuth();
  await set(ref(db, `participants/${user.uid}`), {
    name: cleanName(name),
    joinedAt: serverTimestamp(),
  });
  return user;
}

// --- answers ------------------------------------------------------------------

// Overwrites any previous answer: the last answer counts, and its time is what
// speed scoring uses (step 6).
export function submitAnswer(qid, uid, choice) {
  // One atomic multi-path write: both succeed or neither does.
  return update(ref(db), {
    [`answers/${qid}/${uid}`]: { choice, answeredAt: serverTimestamp() },
    [`answered/${qid}/${uid}`]: true,
  });
}

// Subscribe to a path; returns an unsubscribe function (use inside $effect).
export function watch(path, cb) {
  return onValue(
    ref(db, path),
    (snap) => cb(snap.val()),
    () => cb(null)
  );
}
