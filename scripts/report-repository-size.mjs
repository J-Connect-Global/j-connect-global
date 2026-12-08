import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";

const raw = execFileSync("git", ["ls-tree", "-r", "-l", "-z", "--full-tree", "HEAD"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const groups = new Map(), blobs = new Map(), large = [];
let files = 0, bytes = 0;
for (const line of raw.split("\0")) {
  if (!line) continue;
  const match = line.match(/^\d+ blob ([0-9a-f]{40,64})\s+(\d+)\t([\s\S]+)$/);
  if (!match) {
    if (/^\d+ commit /.test(line)) continue;
    throw new Error("Unexpected git ls-tree record");
  }
  const [, oid, size, name] = match;
  const n = Number(size);
  const parts = name.split("/");
  const group = parts.length > 1 ? parts.slice(0, Math.min(parts.length - 1, parts[0] === "assets" ? 2 : 1)).join("/") : "(root)";
  groups.set(group, (groups.get(group) || 0) + n);
  files++; bytes += n; blobs.set(oid, n);
  if (n > 5 * 1024 * 1024) large.push([name, n]);
}
const uniqueBytes = [...blobs.values()].reduce((a, b) => a + b, 0);
const mib = n => (n / 1048576).toFixed(2) + " MiB";
const clean = s => s.replace(/[\x00-\x1f\x7f]/g, "?").replaceAll("|", "&#124;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const lines = ["## Repository tracked tree size", "", "HEAD only, uncompressed; not GitHub's full repository/history size.", "", "- Files: " + files, "- Tracked bytes: " + mib(bytes), "- Unique blob bytes: " + mib(uniqueBytes), "- Repeated blob references: " + mib(bytes - uniqueBytes), "", "| Directory | Size |", "|---|---:|", ...[...groups].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([p,n])=>"| "+clean(p)+" | "+mib(n)+" |"), "", "Files larger than 5 MiB: " + large.length, ...large.sort((a,b)=>b[1]-a[1]).slice(0,20).map(([p,n])=>"- "+clean(p)+": "+mib(n)), "", "Review large additions and exact duplicate media; never delete or rewrite published/history data automatically."];
console.log(lines.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n")+"\n");
