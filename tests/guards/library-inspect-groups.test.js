import test from "node:test";
import assert from "node:assert/strict";

import {
  INSPECT_GROUPS,
  inspectGroupsFor,
} from "../../frontend/src/views/registry/libraryInspect.js";
import { IDENTITY_KINDS } from "../../frontend/src/store/userCatalog.js";
import { artifact, read } from "./util.js";

test("the inspector registry is source-only", () => {
  assert.deepEqual(Object.keys(INSPECT_GROUPS).sort(), [...IDENTITY_KINDS].sort());
});

test("every identity schema field is grouped exactly once", () => {
  const schemas = artifact().primitive_schemas;
  const failures = [];
  for (const kind of IDENTITY_KINDS) {
    const schemaFields = Object.keys(schemas[kind] ?? {});
    const groups = inspectGroupsFor(kind, schemas[kind]);
    const grouped = groups.flatMap((group) => group.fields);
    const spread = [...grouped].sort();
    if (spread.join() !== [...schemaFields].sort().join()) {
      failures.push(`${kind}: grouped ${spread.join(", ")}`);
    }
    if (new Set(grouped).size !== grouped.length) failures.push(`${kind}: duplicate field`);
    if (groups.some((group) => !group.title)) failures.push(`${kind}: a group has no title`);
    if (groups.some((group) => !group.id)) failures.push(`${kind}: a group has no id`);
  }
  assert.deepEqual(failures, []);
});

test("an unlisted field falls back to Other in schema order", () => {
  const schema = { name: {}, max_volume_l: {}, nominal_volume_l: {}, new_field: {} };
  const groups = inspectGroupsFor("fermenter", schema);
  assert.deepEqual(
    groups.map((group) => [group.title, group.fields]),
    [
      ["Capacity", ["max_volume_l", "nominal_volume_l"]],
      ["Other", ["name", "new_field"]],
    ]
  );
});

test("the inspector is a region in the Library, not a nested dialog", () => {
  const text = read("frontend/src/partials/library.html");
  assert.equal((text.match(/role="dialog"/g) ?? []).length, 1, "nested dialog");
  assert.match(text, /aria-labelledby="library-inspector-title"/);
  assert.match(text, /id="library-inspector-title"/);
  assert.match(text, /tabindex="-1"/);
  assert.match(text, /x-init="\$el\.focus\(\)"/);
  assert.match(text, /@keydown\.escape\.window="handleLibraryEscape\(\)"/);
  assert.match(text, /@click="inspectLibraryItem\(/);
});
