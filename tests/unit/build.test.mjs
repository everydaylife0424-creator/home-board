// index.html is built from src/ (node tools/build.mjs). This fails when someone edited index.html directly
// or forgot to rebuild after changing src/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "../../tools/build.mjs";
test("index.html is the build of src/", () => {
  const want = build(), have = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  assert.ok(have === want, "index.html is out of date: edit the files in src/ and run `npm run build`");
});
