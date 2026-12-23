// Firestore security rules, run against the local emulator: npm run test:rules
import { test, before, after, beforeEach } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from "firebase/firestore";

let env;
const task = { title: "讀書", bucket: "warm", done: false, due: null };
before(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-home", firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8085 } });
});
after(() => env.cleanup());
beforeEach(() => env.clearFirestore());
const as = uid => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

test("a person can read and write their own folder", async () => {
  const db = as("amy");
  await assertSucceeds(setDoc(doc(db, "pu/amy/tasks/t1"), task));
  await assertSucceeds(getDoc(doc(db, "pu/amy/tasks/t1")));
  await assertSucceeds(getDocs(collection(db, "pu/amy/tasks")));
  await assertSucceeds(deleteDoc(doc(db, "pu/amy/tasks/t1")));
});

test("nobody can read or write another person's folder", async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), "pu/amy/tasks/t1"), task));
  const bob = as("bob");
  await assertFails(getDoc(doc(bob, "pu/amy/tasks/t1")));
  await assertFails(getDocs(collection(bob, "pu/amy/tasks")));
  await assertFails(setDoc(doc(bob, "pu/amy/tasks/t2"), task));
  await assertFails(deleteDoc(doc(bob, "pu/amy/tasks/t1")));
});

test("signed-out visitors get nothing", async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), "pu/amy/tasks/t1"), task));
  const anon = as(null);
  await assertFails(getDoc(doc(anon, "pu/amy/tasks/t1")));
  await assertFails(setDoc(doc(anon, "pu/amy/tasks/t2"), task));
  await assertFails(getDocs(collection(anon, "pu")));
});

test("Adam's own HOME data stays private and unchanged", async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), "users/adam/settings/main"), { projects: [] }));
  await assertSucceeds(getDoc(doc(as("adam"), "users/adam/settings/main")));
  await assertSucceeds(setDoc(doc(as("adam"), "users/adam/gym/plan"), { any: "shape" }));
  await assertFails(getDoc(doc(as("bob"), "users/adam/settings/main")));
  await assertFails(setDoc(doc(as("bob"), "users/adam/tasks/x"), task));
});

test("only the app's collections are allowed", async () => {
  await assertFails(setDoc(doc(as("amy"), "pu/amy/secrets/x"), { a: 1 }));
  await assertFails(setDoc(doc(as("amy"), "pu/amy/tasks/t1/sub/x"), { a: 1 }));
  await assertFails(setDoc(doc(as("amy"), "elsewhere/x"), { a: 1 }));
});

test("documents must have the right shape and size", async () => {
  const db = as("amy");
  await assertFails(setDoc(doc(db, "pu/amy/tasks/t1"), { ...task, title: "x".repeat(301) }));
  await assertFails(setDoc(doc(db, "pu/amy/tasks/t1"), { ...task, bucket: "other" }));
  await assertFails(setDoc(doc(db, "pu/amy/tasks/t1"), { ...task, due: "tomorrow" }));
  await assertSucceeds(setDoc(doc(db, "pu/amy/tasks/t1"), { ...task, due: "2027-01-05" }));
  await assertFails(setDoc(doc(db, "pu/amy/days/today"), { items: [] }));
  await assertSucceeds(setDoc(doc(db, "pu/amy/days/2027-01-05"), { items: [{ id: "a", t: "x", done: false }] }));
  await assertFails(setDoc(doc(db, "pu/amy/days/2027-01-05"), { items: Array.from({ length: 201 }, (_, i) => ({ id: "a" + i })) }));
  await assertFails(setDoc(doc(db, "pu/amy/settings/other"), { name: "Amy" }));
  await assertSucceeds(setDoc(doc(db, "pu/amy/settings/main"), { name: "Amy", lang: "zh", projects: [] }));
  await assertFails(setDoc(doc(db, "pu/amy/events/e1"), { title: "考試", kind: "party", date: "2027-01-05" }));
  await assertSucceeds(setDoc(doc(db, "pu/amy/events/e1"), { title: "考試", kind: "deadline", date: "2027-01-05" }));
  const many = Object.fromEntries(Array.from({ length: 21 }, (_, i) => ["k" + i, 1]));
  await assertFails(setDoc(doc(db, "pu/amy/tasks/t2"), { ...task, ...many }));
});

test("a person can delete everything of their own (delete account)", async () => {
  const db = as("amy");
  await setDoc(doc(db, "pu/amy/settings/main"), { name: "Amy" });
  await setDoc(doc(db, "pu/amy/days/2027-01-05"), { items: [] });
  for (const p of ["pu/amy/settings/main", "pu/amy/days/2027-01-05"]) await assertSucceeds(deleteDoc(doc(db, p)));
});
