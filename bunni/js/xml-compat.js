/* ===== Bunni XML-page compatibility =====
 * Loaded first by index.xml only (index.html doesn't need it; in an HTML page this file does nothing).
 *
 * index.xml is an XHTML page (cdn.jsdelivr.net serves .html as text/plain but .xml as
 * application/xml). A page served as application/xml differs from index.html in three ways that
 * break normal scripts, so this restores the HTML behaviour:
 *   1. document.createElement("div") makes an element with NO namespace, which the browser
 *      doesn't treat as HTML (scripts don't run, iframes don't load, CSS for div doesn't apply).
 *      -> createElement makes XHTML elements, like it does in an HTML page.
 *   2. innerHTML / insertAdjacentHTML / outerHTML use the strict XML parser and throw on
 *      ordinary HTML such as <br>, <img ...>, &nbsp; or unquoted attributes.
 *      -> they parse with the browser's HTML parser and insert the result.
 *   3. el.tagName / nodeName are lower-case ("div" instead of "DIV").
 *      -> upper-case for XHTML elements, as in an HTML page.
 * document.write() can't be supported in an XML page; nothing in Bunni uses it.
 */
(function () {
  "use strict";
  if (document.contentType === "text/html" || !window.Document) return;

  var NS = "http://www.w3.org/1999/xhtml";
  var D = Document.prototype, E = Element.prototype, N = Node.prototype;
  function isXml(doc) { return !!doc && doc.contentType !== "text/html"; }

  /* 1. createElement -> XHTML namespace */
  var createElement = D.createElement;
  D.createElement = function (name, opts) {
    if (!isXml(this) || this.contentType === "application/xhtml+xml") return createElement.apply(this, arguments);
    var n = String(name).toLowerCase();
    return opts !== undefined ? this.createElementNS(NS, n, opts) : this.createElementNS(NS, n);
  };

  /* 2. HTML parsing for innerHTML & co. */
  var helper = document.implementation.createHTMLDocument("");
  function fragmentFor(ctx, markup) {
    var t = helper.createElement("template");
    var ns = ctx && ctx.namespaceURI;
    if (ns && ns !== NS) {
      /* inside <svg> or <math>: let the HTML parser see the same parent so tags get the right namespace */
      var tag = ns === "http://www.w3.org/1998/Math/MathML" ? "math" : "svg";
      t.innerHTML = "<" + tag + ">" + markup + "</" + tag + ">";
      var wrap = t.content.firstChild, f = helper.createDocumentFragment();
      while (wrap && wrap.firstChild) f.appendChild(wrap.firstChild);
      return document.importNode(f, true);
    }
    t.innerHTML = markup;
    return document.importNode(t.content, true);
  }
  function target(el) { return el.localName === "template" && el.content ? el.content : el; }

  function patch(proto, prop, makeSetter) {
    var d = Object.getOwnPropertyDescriptor(proto, prop);
    if (!d || !d.set) return;
    Object.defineProperty(proto, prop, {
      configurable: true, enumerable: d.enumerable,
      get: d.get,
      set: makeSetter(d.set)
    });
  }

  patch(E, "innerHTML", function (orig) {
    return function (v) {
      if (!isXml(this.ownerDocument)) return orig.call(this, v);
      var t = target(this);
      var f = fragmentFor(this, v == null ? "" : String(v));
      t.textContent = "";
      t.appendChild(f);
    };
  });
  if (window.ShadowRoot) patch(ShadowRoot.prototype, "innerHTML", function (orig) {
    return function (v) {
      if (!isXml(this.ownerDocument)) return orig.call(this, v);
      var f = fragmentFor(this.host, v == null ? "" : String(v));
      this.textContent = "";
      this.appendChild(f);
    };
  });
  patch(E, "outerHTML", function (orig) {
    return function (v) {
      if (!isXml(this.ownerDocument) || !this.parentNode) return orig.call(this, v);
      var p = this.parentNode;
      p.replaceChild(fragmentFor(p.nodeType === 1 ? p : null, v == null ? "" : String(v)), this);
    };
  });

  var insertAdjacentHTML = E.insertAdjacentHTML;
  E.insertAdjacentHTML = function (where, markup) {
    if (!isXml(this.ownerDocument)) return insertAdjacentHTML.apply(this, arguments);
    var w = String(where).toLowerCase(), p = this.parentNode;
    var ctx = w === "afterbegin" || w === "beforeend" ? this : p;
    if ((w === "beforebegin" || w === "afterend") && (!p || p.nodeType === 9)) {
      throw new DOMException("The element has no parent.", "NoModificationAllowedError");
    }
    var f = fragmentFor(ctx && ctx.nodeType === 1 ? ctx : null, String(markup));
    if (w === "beforebegin") p.insertBefore(f, this);
    else if (w === "afterbegin") this.insertBefore(f, this.firstChild);
    else if (w === "beforeend") this.appendChild(f);
    else if (w === "afterend") p.insertBefore(f, this.nextSibling);
    else throw new DOMException("Invalid position: " + where, "SyntaxError");
  };

  /* 3. upper-case tagName / nodeName for XHTML elements */
  function upper(proto, prop) {
    var d = Object.getOwnPropertyDescriptor(proto, prop);
    if (!d || !d.get) return;
    Object.defineProperty(proto, prop, {
      configurable: true, enumerable: d.enumerable,
      get: function () {
        var v = d.get.call(this);
        return this.nodeType === 1 && this.namespaceURI === NS && isXml(this.ownerDocument) ? v.toUpperCase() : v;
      }
    });
  }
  upper(E, "tagName");
  upper(N, "nodeName");

  window.BUNNI_XML_PAGE = true;
})();
