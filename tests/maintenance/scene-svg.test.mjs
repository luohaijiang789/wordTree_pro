import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
function run(source) {
  fs.mkdirSync(".runtime", { recursive: true });
  const dir = fs.mkdtempSync(path.resolve(".runtime/scene-test-"));
  const input = path.join(dir, "scene.tsx"),
    output = path.join(dir, "scene.svg");
  try {
    fs.writeFileSync(input, source);
    const result = spawnSync(
      process.execPath,
      ["scripts/render_scene_svg.mjs", input, "TestArt", output],
      { encoding: "utf8" },
    );
    return {
      ...result,
      svg: fs.existsSync(output) ? fs.readFileSync(output, "utf8") : null,
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
test("static SVG renders literal JSX values and converts attribute names", () => {
  for (const namespace of ["", ' xmlns="http://www.w3.org/2000/svg"']) {
    const result = run(
      "export function TestArt(){return (<svg" +
        namespace +
        ' viewBox="0 0 100 100"><rect x={-2} width="10" strokeWidth="2" fill="var(--art-wall)" /></svg>);}',
    );
    assert.equal(result.status, 0);
    assert.match(result.svg, /xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    assert.match(result.svg, /stroke-width="2"/);
  }
});
test("unreviewable dynamic code and executable/external SVG are rejected", () => {
  for (const child of [
    "<script>bad()</script>",
    "<foreignObject/>",
    '<rect onClick="bad"/>',
    '<rect fill="url(https://example.com/x)"/>',
    "<rect x={globalThis.hiddenCall()}/>",
  ]) {
    const result = run(
      'export function TestArt(){return (<svg viewBox="0 0 100 100">' +
        child +
        "</svg>);}",
    );
    assert.notEqual(result.status, 0);
    assert.equal(result.svg, null);
  }
});
test("imports and statements are rejected instead of executed", () => {
  const result = run(
    'import "not-installed"; export function TestArt(){return <svg/>;}',
  );
  assert.notEqual(result.status, 0);
  assert.equal(result.svg, null);
});
