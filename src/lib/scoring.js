// Scoring and standings.
//
// A correct answer earns MAX_POINTS if instant, sliding linearly down to
// MIN_POINTS at the end of the question's time window (its timeLimit, or
// UNTIMED_WINDOW_S for untimed questions). Wrong or no answer = 0.
// Elapsed time = answeredAt - openedAt, both Firebase server timestamps.
//
// Points are computed by the host panel at reveal and stored in
//   session/questions/{qid}/results/{uid}: { points, ms }
// so every screen can build the leaderboard without reading raw answers.

export const MAX_POINTS = 1000;
export const MIN_POINTS = 500;
export const UNTIMED_WINDOW_S = 30;

export function scoreAnswer(answer, question, q) {
  const ms = Math.max(0, (answer.answeredAt ?? 0) - (q.openedAt ?? 0));
  if (answer.choice !== question.correct) return { points: 0, ms };
  const windowMs = (q.timeLimit || UNTIMED_WINDOW_S) * 1000;
  const frac = Math.min(1, ms / windowMs);
  return { points: Math.round(MAX_POINTS - (MAX_POINTS - MIN_POINTS) * frac), ms };
}

// answers: { uid: { choice, answeredAt } } for one question; only joined
// participants (present in roster) are scored.
export function scoreQuestion(answers, question, q, roster) {
  const results = {};
  for (const [uid, a] of Object.entries(answers ?? {})) {
    if (roster[uid]) results[uid] = scoreAnswer(a, question, q);
  }
  return results;
}

// Builds the leaderboard from all revealed questions.
// Returns [{ uid, name, score, time, correct, rank }] sorted best first.
// Ties on score are broken by total time on correct answers (lower wins);
// identical score and time share a rank.
export function standings(sessionQuestions, roster) {
  const rows = Object.entries(roster ?? {}).map(([uid, p]) => ({
    uid,
    name: p.name,
    score: 0,
    time: 0,
    correct: 0,
  }));
  const byUid = Object.fromEntries(rows.map((r) => [r.uid, r]));

  for (const q of Object.values(sessionQuestions ?? {})) {
    if (q.state !== 'revealed' || !q.results) continue;
    for (const [uid, r] of Object.entries(q.results)) {
      const row = byUid[uid];
      if (!row || !r.points) continue;
      row.score += r.points;
      row.time += r.ms ?? 0;
      row.correct += 1;
    }
  }

  rows.sort((a, b) => b.score - a.score || a.time - b.time || a.name.localeCompare(b.name));
  rows.forEach((r, i) => {
    const prev = rows[i - 1];
    r.rank = prev && prev.score === r.score && prev.time === r.time ? prev.rank : i + 1;
  });
  return rows;
}
