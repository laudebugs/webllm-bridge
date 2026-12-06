import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { VERSION } from "../src/index.js";

// The manifest is our own committed file, so the cast only names the one field the test reads.
const readManifestVersion = (): string =>
  (JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string }).version;

describe("VERSION", () => {
  it("matches the version in package.json", () => {
    expect(VERSION).toBe(readManifestVersion());
  });
});
