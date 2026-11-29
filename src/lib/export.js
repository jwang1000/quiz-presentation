// CSV export of a session's results (host only — needs to read all answers).
//
// One row per participant, best first:
//   Rank, Name, Total points, Correct, then for each question:
//   "Q1 answer", "Q1 correct", "Q1 points", "Q1 seconds"
// Points come from the scores stored at reveal, so they match the leaderboard;
// unrevealed questions have blank points.
import { ref, get } from 'firebase/database';
import { db } from './firebase.js';
import { questions, OPTION_LETTERS } from './slides.js';
import { standings } from './scoring.js';

function cell(v) {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildCsv(roster, answers, sessionQuestions) {
  const header = ['Rank', 'Name', 'Total points', 'Correct'];
  questions.forEach((_, i) => {
    const n = `Q${i + 1}`;
    header.push(`${n} answer`, `${n} correct`, `${n} points`, `${n} seconds`);
  });

  const rows = standings(sessionQuestions, roster).map((p) => {
    const row = [p.rank, p.name, p.score, p.correct];
    for (const question of questions) {
      const a = answers?.[question.id]?.[p.uid];
      const q = sessionQuestions?.[question.id] ?? {};
      if (!a) {
        row.push('', '', '', '');
        continue;
      }
      const result = q.results?.[p.uid];
      const secs = q.openedAt ? Math.max(0, (a.answeredAt - q.openedAt) / 1000).toFixed(1) : '';
      row.push(
        `${OPTION_LETTERS[a.choice]} — ${question.options[a.choice] ?? '?'}`,
        a.choice === question.correct ? 'yes' : 'no',
        q.state === 'revealed' ? (result?.points ?? 0) : '',
        secs
      );
    }
    return row;
  });

  return [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}

export async function downloadResultsCsv(roster, sessionQuestions) {
  const answers = (await get(ref(db, 'answers'))).val() ?? {};
  const csv = buildCsv(roster, answers, sessionQuestions);

  // BOM so Excel opens UTF-8 names correctly.
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const stamp = new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', '-');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `quiz-results_${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
