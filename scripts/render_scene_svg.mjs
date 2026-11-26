// Serialize a reviewed, static JSX scene. Never execute generated JavaScript.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const ts = require("typescript");
const root = process.cwd();
const [input, exportName, output] = process.argv.slice(2);
const inside = (value) => {
  const resolved = path.resolve(value || "");
  if (!value || !resolved.startsWith(root + path.sep))
    throw Error("Scene paths must stay inside this workspace");
  return resolved;
};
const tags = new Set([
  "svg",
  "g",
  "rect",
  "path",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "defs",
  "linearGradient",
  "radialGradient",
  "stop",
  "clipPath",
  "title",
  "desc",
]);
const attributes = new Set([
  "viewBox",
  "preserveAspectRatio",
  "width",
  "height",
  "x",
  "y",
  "x1",
  "x2",
  "y1",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "d",
  "points",
  "fill",
  "stroke",
  "strokeWidth",
  "strokeLinecap",
  "strokeLinejoin",
  "strokeDasharray",
  "strokeDashoffset",
  "strokeOpacity",
  "fillOpacity",
  "transform",
  "opacity",
  "className",
  "aria-hidden",
  "id",
  "xmlns",
  "clipPath",
  "offset",
  "stopColor",
  "stopOpacity",
  "gradientUnits",
  "gradientTransform",
]);
const names = {
  className: "class",
  strokeWidth: "stroke-width",
  strokeLinecap: "stroke-linecap",
  strokeLinejoin: "stroke-linejoin",
  strokeDasharray: "stroke-dasharray",
  strokeDashoffset: "stroke-dashoffset",
  strokeOpacity: "stroke-opacity",
  fillOpacity: "fill-opacity",
  clipPath: "clip-path",
  stopColor: "stop-color",
  stopOpacity: "stop-opacity",
};
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function literal(node) {
  if (ts.isStringLiteral(node) || ts.isNumericLiteral(node)) return node.text;
  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(node.operand)
  )
    return "-" + node.operand.text;
  throw Error("Only literal SVG values are allowed");
}
function serialize(node) {
  if (ts.isParenthesizedExpression(node)) return serialize(node.expression);
  if (ts.isJsxText(node)) return escape(node.text);
  if (ts.isJsxExpression(node))
    return node.expression ? escape(literal(node.expression)) : "";
  const opening = ts.isJsxElement(node)
    ? node.openingElement
    : ts.isJsxSelfClosingElement(node)
      ? node
      : null;
  if (!opening) throw Error("Only static SVG JSX elements are allowed");
  const tag = opening.tagName.getText();
  if (!tags.has(tag)) throw Error("Unsupported SVG tag: " + tag);
  const attrs = [];
  for (const attribute of opening.attributes.properties) {
    if (!ts.isJsxAttribute(attribute) || !attribute.initializer)
      throw Error("SVG spreads and boolean attributes are forbidden");
    const name = attribute.name.getText();
    if (!attributes.has(name))
      throw Error("Unsupported SVG attribute: " + name);
    const value = ts.isJsxExpression(attribute.initializer)
      ? literal(attribute.initializer.expression)
      : literal(attribute.initializer);
    if (name === "xmlns") {
      if (value !== "http://www.w3.org/2000/svg")
        throw Error("Invalid namespace");
    } else if (
      /(?:https?:|javascript:|data:|\/\/)/i.test(value) ||
      (/url\(/i.test(value) && !/^url\(#[a-zA-Z0-9_-]+\)$/.test(value))
    )
      throw Error("External SVG references are forbidden");
    attrs.push(`${names[name] || name}="${escape(value)}"`);
  }
  if (
    tag === "svg" &&
    !opening.attributes.properties.some((a) => a.name?.getText() === "xmlns")
  )
    attrs.unshift('xmlns="http://www.w3.org/2000/svg"');
  const children = ts.isJsxElement(node)
    ? node.children.map(serialize).join("")
    : "";
  return `<${tag}${attrs.length ? " " + attrs.join(" ") : ""}>${children}</${tag}>`;
}
try {
  if (!/^[A-Z][A-Za-z0-9]*$/.test(exportName || ""))
    throw Error("Explicit scene export required");
  const source = ts.createSourceFile(
    input,
    fs.readFileSync(inside(input), "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  if (source.parseDiagnostics.length) throw Error("Invalid TSX source");
  if (
    source.statements.length !== 1 ||
    source.statements.some((s) => !ts.isFunctionDeclaration(s))
  )
    throw Error("Scene source must contain only a static function");
  const fn = source.statements.find((s) => s.name?.text === exportName);
  if (
    !fn?.body ||
    fn.parameters.length ||
    fn.body.statements.length !== 1 ||
    !ts.isReturnStatement(fn.body.statements[0])
  )
    throw Error("Scene must be a parameter-free static return");
  const svg = serialize(fn.body.statements[0].expression);
  if (!svg.startsWith("<svg ")) throw Error("SVG root required");
  const target = inside(output);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, svg + "\n");
  console.log("Static SVG serialized without executing generated code.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
