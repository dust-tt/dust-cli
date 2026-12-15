import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

// The sandbox root is the cwd at import time, so work from a scratch workspace.
const workspace = fs.realpathSync(
  fs.mkdtempSync(path.join(os.tmpdir(), "edit-file-"))
);
const bundle = path.resolve(".test-build/editFile.js");
process.chdir(workspace);
const { EditFileTool } = await import(pathToFileURL(bundle).href);

async function edit(content, old_string, new_string, expected_replacements) {
  const file = path.join(workspace, "target.txt");
  fs.writeFileSync(file, content);
  const res = await new EditFileTool().execute({
    path: file,
    old_string,
    new_string,
    expected_replacements,
  });
  assert.notEqual(res.isError, true, JSON.stringify(res));
  return fs.readFileSync(file, "utf-8");
}

test("plain replacement", async () => {
  assert.equal(await edit("a MARK b", "MARK", "text"), "a text b");
});

test("$$ is written literally", async () => {
  assert.equal(await edit("price: X", "X", "$$5"), "price: $$5");
});

test("$& is written literally", async () => {
  assert.equal(await edit("a MARK b", "MARK", "<$&>"), "a <$&> b");
});

test("$` is written literally", async () => {
  assert.equal(await edit("a MARK b", "MARK", "<$`>"), "a <$`> b");
});

test("$' is written literally", async () => {
  assert.equal(await edit("a MARK b", "MARK", "<$'>"), "a <$'> b");
});

test("every occurrence is literal with expected_replacements", async () => {
  assert.equal(await edit("X and X", "X", "$&$$", 2), "$&$$ and $&$$");
});
