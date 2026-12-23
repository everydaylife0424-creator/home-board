/* Trial mode and tests: the same interface as the Firestore store, kept in this browser's localStorage. */
import { COLLECTIONS } from "./logic.js";
const KEY = "homepu.demo";

export function localStore() {
  let data;
  try { data = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (_) { data = null; }
  if (!data) data = Object.fromEntries(COLLECTIONS.map(c => [c, {}]));
  const subs = new Set();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (_) {} };
  const emit = col => queueMicrotask(() => subs.forEach(fn => fn(col, structuredClone(data[col]))));
  return {
    kind: "local", user: null,
    subscribe(fn) { subs.add(fn); COLLECTIONS.forEach(c => fn(c, structuredClone(data[c]))); return () => subs.delete(fn); },
    async set(col, id, doc) { data[col][id] = structuredClone(doc); save(); emit(col); },
    async patch(col, id, part) { data[col][id] = { ...(data[col][id] || {}), ...structuredClone(part) }; save(); emit(col); },
    async del(col, id) { delete data[col][id]; save(); emit(col); },
    async batch(ops) { for (const [op, col, id, doc] of ops) op === "del" ? delete data[col][id] : (data[col][id] = structuredClone(doc)); save(); new Set(ops.map(o => o[1])).forEach(emit); },
    async deleteAccount() { localStorage.removeItem(KEY); COLLECTIONS.forEach(c => { data[c] = {}; emit(c); }); return "deleted"; },
    async signOut() {},
  };
}
