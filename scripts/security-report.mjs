// Runs the dependency audit and stores the result in lib/security-report.json, which the monitoring page reads.
// Run before each release:  pnpm security:report
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "lib", "security-report.json");
const levels = ["critical", "high", "moderate", "low"];

let stdout = "";
let error = null;
try {
  stdout = execFileSync("pnpm", ["audit", "--json"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
} catch (e) {
  // pnpm exits non-zero when vulnerabilities are found; the JSON is still on stdout.
  stdout = e.stdout?.toString() ?? "";
  if (!stdout.trim()) error = (e.stderr?.toString() || e.message || "audit failed").trim().slice(0, 300);
}

let report = { generatedAt: new Date().toISOString(), packages: null, vulnerabilities: null, advisories: [], error };
if (!error) {
  try {
    const data = JSON.parse(stdout);
    const counts = Object.fromEntries(levels.map((l) => [l, 0]));
    const advisories = [];
    const list = data.advisories ? Object.values(data.advisories) : [];
    for (const a of list) {
      const sev = String(a.severity || "low").toLowerCase();
      if (sev in counts) counts[sev]++;
      advisories.push({ name: a.module_name || a.name || "unknown", severity: sev, title: a.title || "" });
    }
    report.vulnerabilities = counts;
    report.advisories = advisories.slice(0, 50);
    report.packages = data.metadata?.dependencies ?? data.metadata?.totalDependencies ?? null;
  } catch {
    report.error = "could not read audit output";
  }
}
writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
console.log(report.error ? `Security report: ${report.error}` : `Security report written: ${Object.values(report.vulnerabilities).reduce((a, b) => a + b, 0)} known issues`);
console.log(out);
