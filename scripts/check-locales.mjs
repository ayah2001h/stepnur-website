// Fails when locales/ar.json does not have exactly the same keys and placeholders as locales/en.json.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const en = JSON.parse(readFileSync(join(dir, "en.json"), "utf8"));
const ar = JSON.parse(readFileSync(join(dir, "ar.json"), "utf8"));
const problems = [];
const placeholders = (s) => (s.match(/\{[a-z]+\}/gi) || []).sort().join(",");
// Arabic plural forms are allowed to differ from English ones.
const pluralKeys = new Set(["resourcesPage.count"]);

function walk(a, b, path) {
  if (Array.isArray(a)) {
    if (!Array.isArray(b)) return problems.push(`${path}: expected a list`);
    if (a.length !== b.length && !pluralKeys.has(path)) problems.push(`${path}: list length ${a.length} vs ${b.length}`);
    a.forEach((x, i) => walk(x, b[i], `${path}[${i}]`));
    return;
  }
  if (a && typeof a === "object") {
    if (!b || typeof b !== "object") return problems.push(`${path}: missing object`);
    for (const k of Object.keys(a)) {
      if (!(k in b)) problems.push(`${path}.${k}: missing in ar`);
      else walk(a[k], b[k], path ? `${path}.${k}` : k);
    }
    for (const k of Object.keys(b)) if (!(k in a)) problems.push(`${path}.${k}: not in en`);
    return;
  }
  if (typeof a !== typeof b) return problems.push(`${path}: type mismatch`);
  if (typeof a === "string" && !pluralKeys.has(path.split(".").slice(0, -1).join(".")) && placeholders(a) !== placeholders(b)) {
    problems.push(`${path}: placeholders differ (${placeholders(a)} vs ${placeholders(b)})`);
  }
}
walk(en, ar, "");
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("locales OK: en and ar have the same keys and placeholders");
