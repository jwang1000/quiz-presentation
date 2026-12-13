// Live session state from the Realtime Database, shared by all views.
//
//   session/
//     status:          'idle' | 'active' | 'ended'   (missing = idle)
//                      idle: not started — nobody can join or answer
//                      active: running; ended: answers locked, final results
//     currentSlide:    number        index into slides (lib/slides.js)
//     currentQuestion: string|null   question id when a question slide is up
//     updatedAt:       server timestamp
//     questions/{qid}/
//       state:      'open' | 'closed' | 'revealed'
//       openedAt:   server timestamp (timer start; speed scoring in step 6)
//       timeLimit:  seconds, or absent for no timer
//       counts:     [n, n, ...] answers per option (published at reveal only,
//                   so participants can't see the split while answering)
//       results:    { uid: { points, ms } } written at reveal (see scoring.js)
//
// Who has answered is in answered/{qid}/{uid} (written by participants with
// their answer), so the presenter can show counts without the host panel open.
//
// Only the host writes here (database rules). Answers are accepted only while
// the question is current, open, and within its time limit (+2s grace) by the
// server's clock.
import { ref, onValue, update, serverTimestamp } from 'firebase/database';
import { db } from './firebase.js';
import { slides } from './slides.js';

export const live = $state({
  ready: false, // first snapshot received
  connected: false, // live connection to Firebase
  everConnected: false,
  // True only after a real drop lasting > 1.5s — avoids flashing
  // "Reconnecting…" while the first connection is still being made.
  showOffline: false,
  error: null,
  session: null,
  serverOffset: 0, // ms to add to Date.now() to get server time
});

let started = false;

// Views call this when they mount; listeners are shared and started once.
export function connect() {
  if (!db || started) return;
  started = true;

  let offlineTimer;
  onValue(ref(db, '.info/connected'), (snap) => {
    live.connected = snap.val() === true;
    clearTimeout(offlineTimer);
    if (live.connected) {
      live.everConnected = true;
      live.showOffline = false;
    } else if (live.everConnected) {
      offlineTimer = setTimeout(() => (live.showOffline = !live.connected), 1500);
    }
  });

  onValue(ref(db, '.info/serverTimeOffset'), (snap) => {
    live.serverOffset = snap.val() ?? 0;
  });

  onValue(
    ref(db, 'session'),
    (snap) => {
      live.session = snap.val();
      live.ready = true;
      live.error = null;
    },
    (err) => {
      live.error = err.message;
      live.ready = true;
    }
  );
}

export function sessionStatus() {
  return live.session?.status ?? 'idle';
}

export function currentIndex() {
  const i = live.session?.currentSlide ?? 0;
  return Math.max(0, Math.min(slides.length - 1, i));
}

// Runtime state for a question id ({} if it has never been opened).
export function questionState(qid) {
  return (qid && live.session?.questions?.[qid]) || {};
}

// --- clock --------------------------------------------------------------------

// A ticking, server-adjusted clock for countdowns.
export const clock = $state({ now: Date.now() });
setInterval(() => {
  clock.now = Date.now() + live.serverOffset;
}, 250);

// The state screens should show: an open question whose timer has run out
// counts as closed even if nobody has written "closed" yet (the host panel
// may not be open). The database rules apply the same cutoff (+2s grace).
export function effectiveState(q) {
  if (q.state === 'open' && q.timeLimit && q.openedAt && clock.now >= q.openedAt + q.timeLimit * 1000) {
    return 'closed';
  }
  return q.state;
}

// Seconds left (ceil, >= 0) for an open timed question; null if untimed/not open.
export function secondsLeft(q) {
  if (q.state !== 'open' || !q.timeLimit || !q.openedAt) return null;
  const ms = q.openedAt + q.timeLimit * 1000 - clock.now;
  return Math.max(0, Math.ceil(ms / 1000));
}

// --- host actions (enforced by database rules) ---------------------------------

// Moves to slide i. Leaving an open question closes it; arriving at a question
// that has never been opened opens it (and starts its timer).
export function setSlide(i) {
  const index = Math.max(0, Math.min(slides.length - 1, i));
  const slide = slides[index];
  const changes = {
    currentSlide: index,
    currentQuestion: slide.type === 'question' ? slide.id : null,
    updatedAt: serverTimestamp(),
  };

  const leaving = live.session?.currentQuestion;
  if (leaving && leaving !== changes.currentQuestion && questionState(leaving).state === 'open') {
    changes[`questions/${leaving}/state`] = 'closed';
  }

  if (slide.type === 'question' && !questionState(slide.id).state) {
    changes[`questions/${slide.id}`] = {
      state: 'open',
      openedAt: serverTimestamp(),
      timeLimit: slide.timeLimit ?? null,
    };
  }

  return update(ref(db, 'session'), changes);
}

export function closeQuestion(qid) {
  return update(ref(db, `session/questions/${qid}`), { state: 'closed' });
}

export function revealQuestion(qid, counts, results) {
  return update(ref(db, `session/questions/${qid}`), {
    state: 'revealed',
    counts,
    results,
  });
}


// --- session lifecycle (host) ----------------------------------------------------

// Go live from slide 1. Clears any question state left from a previous run
// (participants/answers are cleared by reset).
export function startSession() {
  const first = slides[0];
  return update(ref(db, 'session'), {
    status: 'active',
    startedAt: serverTimestamp(),
    endedAt: null,
    currentSlide: 0,
    currentQuestion: first.type === 'question' ? first.id : null,
    // If the deck starts with a question, open it straight away.
    questions:
      first.type === 'question'
        ? { [first.id]: { state: 'open', openedAt: serverTimestamp(), timeLimit: first.timeLimit ?? null } }
        : null,
    updatedAt: serverTimestamp(),
  });
}

// Lock answers and show final results. Data is kept for export.
export function endSession() {
  const changes = { status: 'ended', endedAt: serverTimestamp(), updatedAt: serverTimestamp() };
  const qid = live.session?.currentQuestion;
  if (qid && questionState(qid).state === 'open') changes[`questions/${qid}/state`] = 'closed';
  return update(ref(db, 'session'), changes);
}

// Wipe everything from the run and return to idle (one atomic write).
export function resetSession() {
  return update(ref(db), {
    participants: null,
    answers: null,
    answered: null,
    session: { status: 'idle', currentSlide: 0, updatedAt: serverTimestamp() },
  });
}
