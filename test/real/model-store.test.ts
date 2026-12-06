import { createHash } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ensureFile, readPins } from "./model-store.js";

const BODY = "pretend model weights";
const BODY_SHA256 = createHash("sha256").update(BODY).digest("hex");
const WRONG_SHA256 = "0".repeat(64);

describe("ensureFile", () => {
  let server: Server;
  let baseUrl: string;
  let requests = 0;

  beforeAll(async () => {
    server = createServer((request, response) => {
      requests += 1;
      if (request.url === "/model.gguf") {
        response.end(BODY);
      } else {
        response.statusCode = 404;
        response.end();
      }
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
  });

  const freshDir = () => mkdtempSync(join(tmpdir(), "model-store-"));

  it("downloads a file whose hash matches the pin", async () => {
    const dir = freshDir();
    const path = await ensureFile(`${baseUrl}/model.gguf`, { file: "model.gguf", sha256: BODY_SHA256 }, dir);
    expect(readFileSync(path, "utf8")).toBe(BODY);
  });

  it("uses a cached copy without downloading it again", async () => {
    const dir = freshDir();
    writeFileSync(join(dir, "model.gguf"), BODY);
    const before = requests;
    await ensureFile(`${baseUrl}/model.gguf`, { file: "model.gguf", sha256: BODY_SHA256 }, dir);
    expect(requests).toBe(before);
  });

  it("refuses a file whose hash differs from the pin, naming the file, and deletes it", async () => {
    const dir = freshDir();
    await expect(
      ensureFile(`${baseUrl}/model.gguf`, { file: "model.gguf", sha256: WRONG_SHA256 }, dir),
    ).rejects.toThrow(/model\.gguf hashed to .* but the pin is 0{64}/);
    expect(existsSync(join(dir, "model.gguf"))).toBe(false);
  });

  it("fails a download that the server refuses, naming the file", async () => {
    const dir = freshDir();
    await expect(
      ensureFile(`${baseUrl}/missing.gguf`, { file: "missing.gguf", sha256: BODY_SHA256 }, dir),
    ).rejects.toThrow(/Could not download .*missing\.gguf: HTTP 404/);
    expect(existsSync(join(dir, "missing.gguf"))).toBe(false);
  });
});

describe("models.json", () => {
  it("pins every file to a SHA-256 and every model to a commit", () => {
    const pins = readPins();
    const files = [...Object.values(pins.llamaCpp.tarballs), ...pins.models];
    for (const file of files) {
      expect(file.sha256, file.file).toMatch(/^[0-9a-f]{64}$/);
    }
    for (const model of pins.models) {
      expect(model.revision, model.id).toMatch(/^[0-9a-f]{40}$/);
    }
  });
});
