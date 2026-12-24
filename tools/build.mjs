#!/usr/bin/env node
// Builds index.html (what GitHub Pages serves) from src/: src/index.html is the page shell and every line
// /*@include css/x.css*/ or /*@include js/x.js*/ is replaced by that file. The JS files share one scope
// (the page's single script), so a function in one file can call any function in another, as before.
//   node tools/build.mjs          write index.html
//   node tools/build.mjs --check  fail if index.html is not the build of src/ (CI runs this)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// An ES module from the repo (for example lib/fit.js, which node tests import directly) goes into the page
// as one object: /*@module lib/fit.js as FIT*/ -> const FIT = (() => { ...; return { exported names }; })();
// Its own top-level names stay private, so they can't clash with the page's. It may not import anything.
function inlineModule(path, name) {
  const src = readFileSync(join(ROOT, path), "utf8");
  if (/^\s*import\s/m.test(src)) throw new Error(path + ": modules inlined into the page can't import");
  const names = [];
  const body = src.replace(/^export\s+(?:async\s+)?(const|let|var|function\*?|class)\s+([A-Za-z_$][\w$]*)/gm, (_, kw, n) => { names.push(n); return kw + " " + n; })
    .replace(/^export\s*\{([^}]*)\};?\s*$/gm, (_, list) => { list.split(",").map(x => x.trim()).filter(Boolean).forEach(x => names.push(x)); return ""; });
  if (/^export\s/m.test(body)) throw new Error(path + ": unsupported export form");
  return `const ${name} = (() => {\n${body.replace(/\n$/, "")}\nreturn { ${names.join(", ")} };\n})();`;
}
export function build() {
  const shell = readFileSync(join(ROOT, "src/index.html"), "utf8").split("\n");
  const out = [];
  for (const line of shell) {
    const mod = /^\/\*@module ([\w./-]+) as (\w+)\*\/$/.exec(line);
    if (mod) { out.push(inlineModule(mod[1], mod[2])); continue; }
    const m = /^\/\*@include ([\w./-]+)\*\/$/.exec(line);
    if (!m) { out.push(line); continue; }
    let body = readFileSync(join(ROOT, "src", m[1]), "utf8");
    if (body.endsWith("\n")) body = body.slice(0, -1);
    out.push(body);
  }
  return out.join("\n");
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const html = build(), target = join(ROOT, "index.html");
  if (process.argv.includes("--check")) {
    if (readFileSync(target, "utf8") !== html) { console.error("index.html is out of date: edit src/ and run `npm run build`."); process.exit(1); }
    console.log("index.html matches src/");
  } else { writeFileSync(target, html); console.log("built index.html", html.length, "bytes"); }
}
