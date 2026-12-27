import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { escapeCsvCell, rowsToCsv } from "../src/lib/csv.ts";
import {
  generateProjectApiKey,
  hashSyncToken,
  verifySyncTokenHash,
} from "../src/lib/tokens.ts";

describe("CSV export helper", () => {
  it("escapes quotes, commas, newlines, arrays, and neutralizes formula injection", () => {
    assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
    assert.equal(escapeCsvCell(["A", "B"]), "A; B");
    assert.equal(escapeCsvCell("=SUM(A1:A5)"), "'=SUM(A1:A5)");
    assert.equal(escapeCsvCell("@evil"), "'@evil");
    assert.equal(escapeCsvCell(null), "");

    const csv = rowsToCsv(
      [{ title: "Task, 1", note: "=1+1", done: false }],
      ["title", "note", "done"],
    );
    assert.equal(csv, 'title,note,done\n"Task, 1",\'=1+1,false\n');
  });
});

describe("project API keys (/api/v1)", () => {
  it("generates unique cdk_ keys and verifies SHA-256 hashes", () => {
    const keyA = generateProjectApiKey();
    const keyB = generateProjectApiKey();

    assert.ok(keyA.rawToken.startsWith("cdk_"));
    assert.notEqual(keyA.rawToken, keyB.rawToken);
    assert.equal(keyA.tokenHash.length, 64);
    assert.equal(keyA.tokenHash, hashSyncToken(keyA.rawToken));
    assert.equal(verifySyncTokenHash(keyA.rawToken, keyA.tokenHash), true);
    assert.equal(verifySyncTokenHash(keyB.rawToken, keyA.tokenHash), false);
  });
});
