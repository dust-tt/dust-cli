import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { processFile, MAX_LINE_LENGTH_TEXT_FILE as max } from "../src/utils/fileHandling.ts";

for (const [description, prefix] of [
  ["ASCII", "a".repeat(max)],
  ["complete emoji", "a".repeat(max - 2) + "🚀"],
  ["emoji crossing the boundary", "a".repeat(max - 1)],
]) {
  test("text preview preserves " + description, async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "dust-preview-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const path = join(dir, "preview.txt");
    await writeFile(path, prefix + "🚀tail");
    const result = await processFile(path);
    assert.ok(result.isOk());
    assert.equal(result.value.data.split("\n").at(-1), prefix + "... [cut]");
  });
}
