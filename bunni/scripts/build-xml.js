// Makes index.xml: the same page as index.html, written as well-formed XHTML.
//
//   npm run build:xml
//
// Why: cdn.jsdelivr.net serves .html files as text/plain (on purpose), so a browser shows
// index.html as source code there. It serves .xml as application/xml, which browsers render
// as a page when the root element is XHTML. index.xml also loads js/xml-compat.js first, which
// makes Bunni's scripts (innerHTML, createElement, tagName) behave the way they do in index.html.
//
// Edit index.html, then run this again. Never edit index.xml by hand.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseDocument } from "htmlparser2";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = process.argv[2] || "index.html";
const dst = process.argv[3] || src.replace(/\.html?$/i, "") + ".xml";

const XHTML = "http://www.w3.org/1999/xhtml";
const SVG = "http://www.w3.org/2000/svg";
const MATHML = "http://www.w3.org/1998/Math/MathML";
const XLINK = "http://www.w3.org/1999/xlink";
const VOID = new Set("area base br col embed hr img input link meta param source track wbr".split(" "));

const html = fs.readFileSync(path.join(root, src), "utf8");
// keep the case of SVG tags/attributes (viewBox, clipPath...); HTML names are lower-cased below
const doc = parseDocument(html, { lowerCaseTags: false, lowerCaseAttributeNames: false, decodeEntities: true, recognizeSelfClosing: true });

const escText = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;").replace(/\r?\n/g, "&#10;").replace(/\t/g, "&#9;");
// characters XML 1.0 doesn't allow at all
const clean = (s) => s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, "");

function rawBlock(tag, text) {
  if (!/[<&]/.test(text)) return text;
  const body = text.split("]]>").join("]]]]><![CDATA[>");
  return tag === "style" ? "/*<![CDATA[*/" + body + "/*]]>*/" : "//<![CDATA[\n" + body + "\n//]]>";
}

let injected = false;
function render(node, ns) {
  switch (node.type) {
    case "text": return escText(clean(node.data));
    case "comment": return "<!--" + clean(node.data).replace(/--/g, "- -").replace(/-$/, "- ") + "-->";
    case "directive": return node.name.toLowerCase() === "!doctype" ? "<!DOCTYPE html>" : "";
    case "cdata": return node.children.map((c) => render(c, ns)).join("");
    case "script": case "style": case "tag": break;
    default: return "";
  }
  let name = node.name;
  let childNs = ns;
  const attrs = [];
  if (ns === XHTML) {
    name = name.toLowerCase();
    if (name === "svg") { childNs = SVG; attrs.push(["xmlns", SVG]); }
    else if (name === "math") { childNs = MATHML; attrs.push(["xmlns", MATHML]); }
    else if (name === "html") attrs.push(["xmlns", XHTML]);
  }
  if (childNs === SVG && name === "foreignObject") childNs = XHTML;
  let needXlink = false;
  for (const [k0, v] of Object.entries(node.attribs || {})) {
    let k = ns === XHTML && childNs === XHTML ? k0.toLowerCase() : k0;
    if (k === "xmlns" || k.startsWith("xmlns:")) continue;
    if (k.startsWith("xlink:")) needXlink = true;
    if (!/^[A-Za-z_][\w.:-]*$/.test(k)) { console.warn("  dropped attribute with an invalid XML name: " + k); continue; }
    attrs.push([k, v == null ? "" : String(v)]);
  }
  if (needXlink) attrs.push(["xmlns:xlink", XLINK]);
  let out = "<" + name + attrs.map(([k, v]) => " " + k + '="' + escAttr(clean(v)) + '"').join("") ;
  const lname = name.toLowerCase();
  if (ns === XHTML && VOID.has(lname)) return out + "/>";
  out += ">";
  if (ns === XHTML && lname === "head" && !injected) {
    injected = true;
    out += "\n  <!-- index.xml is generated from index.html by  npm run build:xml  (edit index.html, not this file) -->" +
      '\n  <script src="js/xml-compat.js"></script>';
  }
  if (ns === XHTML && (lname === "script" || lname === "style")) {
    out += rawBlock(lname, clean(node.children.map((c) => c.data || "").join("")));
  } else {
    // <template> content and everything else: children in the element's namespace
    out += node.children.map((c) => render(c, childNs)).join("");
  }
  if (ns !== XHTML && !node.children.length) return out.slice(0, -1) + "/>";
  return out + "</" + name + ">";
}

const body = doc.children.map((c) => render(c, XHTML)).join("");
if (!injected) { console.error("bunni build:xml: no <head> in " + src); process.exit(1); }
fs.writeFileSync(path.join(root, dst), '<?xml version="1.0" encoding="UTF-8"?>\n' + body.replace(/^\s+/, "") + (body.endsWith("\n") ? "" : "\n"));
console.log("bunni: wrote " + dst + " from " + src);
