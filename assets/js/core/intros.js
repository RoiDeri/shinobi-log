import { INTROS } from '../data/intros.js';

// Intro times for an episode's video: [[start, end], ...] in seconds, or [] if unknown.
// A video that combines several episodes can hold more than one intro.
export const introsFor = (id, map = INTROS) => map[id] || [];

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function introText(intros) {
  if (!intros.length) return '';
  if (intros.length === 1 && intros[0][0] < 15) return `Intro ends at ${clock(intros[0][1])}`;
  return `Intro: ${intros.map(([a, b]) => `${clock(a)}–${clock(b)}`).join(', ')}`;
}
