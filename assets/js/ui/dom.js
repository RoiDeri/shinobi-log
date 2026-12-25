export const el = (id) => document.getElementById(id);
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function say(id, text, isErr = false) {
  const m = el(id);
  m.hidden = !text;
  m.className = 'msg' + (isErr ? ' err' : '');
  m.textContent = text || '';
}
