/**
 * Sanitizes uploaded SVG markup before rendering or persisting locally.
 * Strips executable scripts, event handlers, foreignObject, and external resource URLs.
 */
const URL_ATTRS = new Set([
  "href",
  "xlink:href",
  "src",
  "action",
  "formaction",
]);

const ALLOWED_SVG_TAGS = new Set([
  "svg",
  "g",
  "defs",
  "clippath",
  "mask",
  "pattern",
  "lineargradient",
  "radialgradient",
  "stop",
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "text",
  "tspan",
  "title",
  "desc",
  "use",
  "symbol",
  "filter",
  "fegaussianblur",
  "fedropshadow",
  "feoffset",
  "feblend",
  "fecolormatrix",
  "femerge",
  "femergenode",
]);

const LOCAL_FRAGMENT = /^#[\w.:-]+$/;
const LOCAL_PAINT = /^url\(\s*#[\w.:-]+\s*\)$/i;
const SVG_NS = "http://www.w3.org/2000/svg";

function sanitizeAttributes(element: Element) {
  for (const attr of Array.from(element.attributes)) {
    const name = attr.name.toLowerCase();
    const value = attr.value.trim();
    if (
      name.startsWith("on") ||
      name === "xml:base" ||
      (URL_ATTRS.has(name) && !LOCAL_FRAGMENT.test(value)) ||
      (name === "style" &&
        /url\s*\(|expression\s*\(|@import|\\/i.test(value)) ||
      (/url\s*\(/i.test(value) && !LOCAL_PAINT.test(value))
    ) {
      element.removeAttributeNode(attr);
    }
  }
}

export function sanitizeSvg(rawSvg: string, maxBytes = 512 * 1024): string {
  if (!rawSvg || typeof rawSvg !== "string") {
    throw new Error("Empty SVG input");
  }
  if (new Blob([rawSvg]).size > maxBytes) {
    throw new Error("SVG exceeds 512 KB size limit");
  }
  if (typeof DOMParser === "undefined") {
    throw new Error("SVG import requires an XML parser");
  }
  if (/<!DOCTYPE/i.test(rawSvg))
    throw new Error("SVG document types are not supported");
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawSvg, "image/svg+xml");
  const parserError = doc.querySelector("parsererror");
  if (parserError) {
    throw new Error("Invalid SVG syntax");
  }
  const root = doc.documentElement;
  if (
    !root ||
    root.localName !== "svg" ||
    (root.namespaceURI && root.namespaceURI !== SVG_NS)
  ) {
    throw new Error("Root element must be <svg>");
  }

  const walk = (element: Element) => {
    sanitizeAttributes(element);
    for (const child of Array.from(element.children)) {
      if (
        child.namespaceURI !== root.namespaceURI ||
        !ALLOWED_SVG_TAGS.has(child.localName.toLowerCase())
      ) {
        child.remove();
      } else {
        walk(child);
      }
    }
  };
  walk(root);

  if (!root.getAttribute("xmlns")) {
    root.setAttribute("xmlns", SVG_NS);
  }
  if (!root.getAttribute("width") && !root.getAttribute("viewBox")) {
    root.setAttribute("viewBox", "0 0 100 100");
  }
  if (!root.getAttribute("width")) root.setAttribute("width", "100");
  if (!root.getAttribute("height")) root.setAttribute("height", "100");

  return new XMLSerializer().serializeToString(root);
}

export function svgToDataUrl(svg: string): string {
  return encodeSvgDataUrl(sanitizeSvg(svg));
}

/** Encodes bundled artwork or SVG already validated by sanitizeSvg. */
export function encodeSvgDataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}
