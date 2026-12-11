import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { isValidIdentifier } from "../lib/validation/incidentSchemas";

describe("Phase D — Location API Incident ID Validation", () => {
  it("isValidIdentifier rejects malformed incident IDs and accepts valid IDs", () => {
    assert.equal(isValidIdentifier(""), false);
    assert.equal(isValidIdentifier("   "), false);
    assert.equal(isValidIdentifier("../admin"), false);
    assert.equal(isValidIdentifier("inc;DROP TABLE"), false);
    assert.equal(isValidIdentifier("x".repeat(65)), false);
    assert.equal(isValidIdentifier("550e8400-e29b-41d4-a716-446655440000"), true);
    assert.equal(isValidIdentifier("inc-123_abc"), true);
  });

  it("POST and PATCH handlers in /api/incidents/[id]/location validate id with 400", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "app", "api", "incidents", "[id]", "location", "route.ts"),
      "utf8"
    );
    const matches = src.match(/isValidIdentifier\(id\)/g) ?? [];
    assert.equal(matches.length, 2, "Both POST and PATCH must validate id with isValidIdentifier");
    assert.match(src, /status:\s*400/);
    assert.match(src, /incidentId:\s*id\.trim\(\)/);
  });
});
