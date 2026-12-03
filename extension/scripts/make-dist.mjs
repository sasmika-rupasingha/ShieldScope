// Copies build/ into dist/chromium and dist/firefox with the right manifest for each browser.
// `--zip` also writes release/shieldscope-<browser>-<version>.zip using the system `tar` (built into Windows 10+).
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
const icons = { 16: "icons/icon-16.png", 32: "icons/icon-32.png", 48: "icons/icon-48.png", 128: "icons/icon-128.png" };

const base = {
  manifest_version: 3,
  name: "ShieldScope: website safety check",
  short_name: "ShieldScope",
  version: pkg.version,
  description: "See how safe a website is before you trust it: an A to F grade, look-alike phishing warnings, unsafe form warnings and a private password breach check.",
  icons,
  action: { default_popup: "popup.html", default_title: "Check this site", default_icon: icons },
  // activeTab + scripting: check the tab you clicked ShieldScope on, only then.
  // cookies: read the flags (Secure, HttpOnly, SameSite) of that site's cookies; values are never kept.
  // storage: settings and your last 20 checks, in this browser only.
  permissions: ["activeTab", "scripting", "cookies", "storage"],
  // The password breach check (k-anonymity: only 5 characters of a hash are sent).
  host_permissions: ["https://api.pwnedpasswords.com/*"],
  // Only if you turn on "Warn me on every site".
  optional_host_permissions: ["<all_urls>"],
};

const chromium = { ...base, minimum_chrome_version: "116", background: { service_worker: "background.js", type: "module" } };
const firefox = {
  ...base,
  background: { scripts: ["background.js"], type: "module" },
  browser_specific_settings: { gecko: { id: "shieldscope@sasmika-rupasingha.dev", strict_min_version: "121.0" } },
};

const build = resolve(root, "build");
if (!existsSync(build)) throw new Error("Run vite build first (npm run build).");

for (const [name, manifest] of [["chromium", chromium], ["firefox", firefox]]) {
  const out = resolve(root, "dist", name);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(build, out, { recursive: true });
  writeFileSync(resolve(out, "manifest.json"), JSON.stringify(manifest, null, 2));
  console.log(`dist/${name} ready`);
}

if (process.argv.includes("--zip")) {
  const rel = resolve(root, "release");
  mkdirSync(rel, { recursive: true });
  for (const name of ["chromium", "firefox"]) {
    const zip = resolve(rel, `shieldscope-${name}-${pkg.version}.zip`);
    rmSync(zip, { force: true });
    execFileSync("tar", ["-a", "-c", "-f", zip, "-C", resolve(root, "dist", name), "."], { stdio: "inherit" });
    console.log(`release/shieldscope-${name}-${pkg.version}.zip`);
  }
}
