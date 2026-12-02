import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SOURCE = "data/telemetry-copy.json";
const JS_TARGET = "frontend/src/views/registry/telemetry.generated.js";
const PY_TARGET = "backend/app/core/water/telemetry_copy_data.py";

const readJson = (rel) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), "utf8"));

export function buildTelemetryCopy() {
  const catalog = readJson(SOURCE);
  const panel = {};
  for (const code of Object.keys(catalog).sort()) {
    const entry = catalog[code];
    if (!entry.message && !entry.variants) {
      throw new Error(`${SOURCE}: ${code} carries neither message nor variants`);
    }
    if (entry.panel) panel[code] = entry.panel;
  }
  return { catalog, panel };
}

export function renderTelemetryCopy() {
  const { panel } = buildTelemetryCopy();
  const lines = Object.keys(panel)
    .map((code) => `  ${JSON.stringify(code)}: ${JSON.stringify(panel[code])},`)
    .join("\n");
  return [
    "// Generated from data/telemetry-copy.json by scripts/emit-telemetry-copy.mjs.",
    "// Do not edit: change the catalog and run `make generate`.",
    "",
    `export const TELEMETRY_PANEL_COPY = {${lines ? `\n${lines}\n` : ""}};`,
    "",
  ].join("\n");
}

// The catalog holds strings and string maps only, so JSON is a valid Python
// literal. Sorted keys keep the generated module byte-stable.
export function renderTelemetryCopyData() {
  const { catalog } = buildTelemetryCopy();
  const ordered = Object.fromEntries(Object.keys(catalog).sort().map((code) => [code, catalog[code]]));
  return [
    '"""Generated from data/telemetry-copy.json. Do not edit.',
    "",
    "Change the catalog and run `make generate`.",
    '"""',
    "",
    `CATALOG: dict[str, dict[str, object]] = ${JSON.stringify(ordered, null, 4)}`,
    "",
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { panel } = buildTelemetryCopy();
  writeFileSync(fileURLToPath(new URL(`../${JS_TARGET}`, import.meta.url)), renderTelemetryCopy());
  writeFileSync(
    fileURLToPath(new URL(`../${PY_TARGET}`, import.meta.url)),
    renderTelemetryCopyData()
  );
  console.log(`wrote ${Object.keys(panel).length} panel line(s) and ${PY_TARGET}`);
}
