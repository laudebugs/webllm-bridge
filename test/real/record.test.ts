import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { RealModelsContext } from "./global-setup.js";
import type { PinnedModel } from "./model-store.js";
import { type RecordMode, readRecordMode, recordOutput } from "./record.js";

const MODEL: PinnedModel = {
  id: "record-test-model",
  family: "record-test-family",
  licence: "none",
  repo: "example/none",
  revision: "0".repeat(40),
  file: "none.gguf",
  sha256: "0".repeat(64),
};
const CONTEXT: RealModelsContext = {
  serverBin: "/nowhere/llama-server",
  llamaCppBuildTag: "b0",
  llamaCppVersion: "version: 0 (test)",
  modelPaths: {},
};
// A temporary folder, so these tests never write into the real fixtures.
const OUTPUTS_DIR = mkdtempSync(join(tmpdir(), "record-test-"));
const FAMILY_DIR = join(OUTPUTS_DIR, MODEL.family);

const record = (output: string, mode: RecordMode) =>
  recordOutput({ model: MODEL, caseId: "case", prompt: "the prompt", output }, CONTEXT, mode, OUTPUTS_DIR);

const readOutput = (path: string) => (JSON.parse(readFileSync(path, "utf8")) as { output: string }).output;

describe("recordOutput", () => {
  afterEach(() => {
    rmSync(FAMILY_DIR, { recursive: true, force: true });
  });

  it("writes nothing when record mode is off", () => {
    expect(record("first", "off")).toBeUndefined();
    expect(existsSync(FAMILY_DIR)).toBe(false);
  });

  it("writes a fixture under <family>/<model>/<case>.json with what produced it", () => {
    const path = record("first", "new");
    expect(path).toBe(join(FAMILY_DIR, MODEL.id, "case.json"));
    const fixture = JSON.parse(readFileSync(path as string, "utf8"));
    expect(fixture).toMatchObject({
      model: MODEL.id,
      revision: MODEL.revision,
      engine: "llama-server",
      llamaCppBuildTag: "b0",
      llamaCppVersion: "version: 0 (test)",
      case: "case",
      output: "first",
    });
    expect(fixture.cpu).toEqual(expect.any(String));
    expect(fixture.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("keeps an existing fixture unless record mode is force", () => {
    const path = record("first", "new") as string;
    expect(record("second", "new")).toBeUndefined();
    expect(readOutput(path)).toBe("first");
    record("third", "force");
    expect(readOutput(path)).toBe("third");
  });
});

describe("readRecordMode", () => {
  it.each([
    [undefined, "off"],
    ["", "off"],
    ["0", "off"],
    ["1", "new"],
    ["force", "force"],
  ])("reads RECORD=%s as %s", (value, mode) => {
    expect(readRecordMode(value)).toBe(mode);
  });

  it("rejects any other value", () => {
    expect(() => readRecordMode("yes")).toThrow(/RECORD must be unset, 1 or force, got "yes"/);
  });
});
