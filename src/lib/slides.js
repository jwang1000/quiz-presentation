// Loads src/slides.json and validates it so authoring mistakes show up as a
// readable message on screen instead of a blank page.
import raw from '../slides.json';

const TYPES = ['content', 'question', 'leaderboard'];

function validate(list) {
  const errors = [];
  const ids = new Set();

  if (!Array.isArray(list) || list.length === 0) {
    return { slides: [], errors: ['slides.json must be a non-empty array.'] };
  }

  list.forEach((s, i) => {
    const at = `Slide ${i + 1}`;
    if (!TYPES.includes(s.type)) {
      errors.push(`${at}: unknown type "${s.type}" (expected ${TYPES.join(', ')}).`);
      return;
    }
    // Optional on any slide: speaker notes (shown on the host screen only)
    // and an image (path relative to /public, or a full URL).
    if (s.notes != null && typeof s.notes !== 'string') {
      errors.push(`${at}: "notes" must be a string.`);
    }
    if (s.image != null && (typeof s.image !== 'string' || !s.image)) {
      errors.push(`${at}: "image" must be a path like "images/photo.jpg" or a URL.`);
    }
    if (s.image && s.type === 'leaderboard') {
      errors.push(`${at}: leaderboard slides don't support "image".`);
    }
    if (s.type === 'question') {
      if (!s.id) errors.push(`${at}: question needs an "id".`);
      else if (ids.has(s.id)) errors.push(`${at}: duplicate question id "${s.id}".`);
      else ids.add(s.id);

      if (!s.prompt) errors.push(`${at}: question needs a "prompt".`);
      if (!Array.isArray(s.options) || s.options.length < 2 || s.options.length > 4) {
        errors.push(`${at}: question needs 2–4 "options".`);
      } else if (!Number.isInteger(s.correct) || s.correct < 0 || s.correct >= s.options.length) {
        errors.push(`${at}: "correct" must be an option index 0–${s.options.length - 1}.`);
      }
      if (s.timeLimit != null && !(s.timeLimit > 0)) {
        errors.push(`${at}: "timeLimit" must be a positive number of seconds.`);
      }
    }
  });

  return { slides: list, errors };
}

const { slides: authored, errors: slideErrors } = validate(raw);
export { slideErrors };

// Each question is preceded by a generated "intro" slide showing only its
// prompt, so participants can get ready before answers open.
export const slides = authored.flatMap((s) =>
  s.type === 'question'
    ? [
        {
          type: 'intro',
          question: s,
          notes: 'Read the question aloud. Answers open when you go to the next slide.',
        },
        s,
      ]
    : [s]
);

export const questions = slides.filter((s) => s.type === 'question');

export const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

// Resolve a slide image path. Files in /public are served next to index.html,
// so "images/x.png" works both locally and at https://<user>.github.io/<repo>/.
// A leading "/" is stripped because it would point at the domain root on Pages.
export function imageUrl(path) {
  if (/^(https?:|data:)/.test(path)) return path;
  return import.meta.env.BASE_URL + path.replace(/^\/+/, '');
}
