// Reading progress, saved in localStorage. Shape: { completed: {id: iso}, visited: {id: iso}, last: id }

const KEY = 'ail.progress.v1';
const listeners = new Set();

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { completed: v.completed || {}, visited: v.visited || {}, last: v.last || null };
  } catch {
    return { completed: {}, visited: {}, last: null };
  }
}

function write(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: progress just isn't kept */ }
  for (const fn of listeners) fn(state);
}

export function getProgress() { return read(); }

export function isComplete(id) { return Boolean(read().completed[id]); }

export function setComplete(id, done = true) {
  const s = read();
  if (done) s.completed[id] = new Date().toISOString();
  else delete s.completed[id];
  write(s);
}

export function markVisited(id) {
  const s = read();
  if (!s.visited[id]) s.visited[id] = new Date().toISOString();
  s.last = id;
  write(s);
}

export function onProgress(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
