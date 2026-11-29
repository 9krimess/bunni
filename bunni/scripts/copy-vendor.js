// Copies the pinned proxy files out of node_modules into ./sj so the server can serve them
// from Bunni's own address. Runs automatically after "npm install" (and "npm ci").
// Nothing here is downloaded at runtime: the browser only ever loads these local copies.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "sj");

// find node_modules/<name> (some packages don't export package.json, so no require.resolve)
function pkgDir(name, from = root) {
  const candidates = [path.join(from, "node_modules", name), path.join(root, "node_modules", name)];
  for (const c of candidates) if (fs.existsSync(path.join(c, "package.json"))) return c;
  throw new Error("bunni: " + name + " is not installed. Run  npm install  in the bunni folder.");
}
function versionOf(name, from) {
  try { return JSON.parse(fs.readFileSync(path.join(pkgDir(name, from), "package.json"), "utf8")).version; }
  catch { return "missing"; }
}
function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

fs.rmSync(out, { recursive: true, force: true });

const scramjet = pkgDir("@mercuryworkshop/scramjet");
const controller = pkgDir("@mercuryworkshop/scramjet-controller");
const epoxy = pkgDir("@mercuryworkshop/epoxy-transport");
const libcurl = pkgDir("@mercuryworkshop/libcurl-transport");

const files = [
  [path.join(scramjet, "dist/scramjet.js"), "scramjet.js"],
  [path.join(scramjet, "dist/scramjet.wasm"), "scramjet.wasm"],
  [path.join(controller, "dist/controller.api.js"), "controller.api.js"],
  [path.join(controller, "dist/controller.inject.js"), "controller.inject.js"],
  [path.join(controller, "dist/controller.sw.js"), "controller.sw.js"],
  [path.join(epoxy, "dist/index.mjs"), "epoxy/index.js"],
  [path.join(libcurl, "dist/index.mjs"), "libcurl/index.js"],
];
for (const [from, rel] of files) copy(from, path.join(out, rel));

const versions = {
  "@mercuryworkshop/scramjet": versionOf("@mercuryworkshop/scramjet"),
  "@mercuryworkshop/scramjet-controller": versionOf("@mercuryworkshop/scramjet-controller"),
  "@mercuryworkshop/epoxy-transport": versionOf("@mercuryworkshop/epoxy-transport"),
  "@mercuryworkshop/epoxy-tls": versionOf("@mercuryworkshop/epoxy-tls", epoxy),
  "@mercuryworkshop/libcurl-transport": versionOf("@mercuryworkshop/libcurl-transport"),
  "@mercuryworkshop/wisp-js": versionOf("@mercuryworkshop/wisp-js"),
};
fs.writeFileSync(path.join(out, "versions.json"), JSON.stringify(versions, null, 2) + "\n");
console.log("bunni: copied proxy files to sj/", versions);
