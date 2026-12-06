// Record mode: `make test-real RECORD=1` writes each real output as a fixture that offline tests can replay. Plan D14
// lets offline tests replay only recorded outputs, so each fixture carries what produced it.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { dirname, join } from "node:path";
import type { RealModelsContext } from "./global-setup.js";
import type { PinnedModel } from "./model-store.js";

export const OUTPUTS_DIR = join(import.meta.dirname, "..", "fixtures", "outputs");

/** `off` writes nothing, `new` writes only fixtures that do not exist yet, and `force` overwrites. */
export type RecordMode = "off" | "new" | "force";

/** Parses a value of the RECORD environment variable; an unknown value throws rather than silently recording. */
export function readRecordMode(value: string | undefined): RecordMode {
  if (value === undefined || value === "" || value === "0") {
    return "off";
  }
  if (value === "1") {
    return "new";
  }
  if (value === "force") {
    return "force";
  }
  throw new Error(`RECORD must be unset, 1 or force, got "${value}"`);
}

export interface RecordedCase {
  readonly model: PinnedModel;
  readonly caseId: string;
  readonly prompt: string;
  readonly output: string;
}

/**
 * Writes one case's real output to `<outputsDir>/<family>/<model>/<case>.json` when record mode asks for it, and
 * returns the path written, or `undefined` when it wrote nothing.
 */
export function recordOutput(
  recorded: RecordedCase,
  context: RealModelsContext,
  mode: RecordMode = readRecordMode(process.env.RECORD),
  outputsDir: string = OUTPUTS_DIR,
): string | undefined {
  const { model, caseId, prompt, output } = recorded;
  const path = join(outputsDir, model.family, model.id, `${caseId}.json`);
  if (mode === "off" || (mode === "new" && existsSync(path))) {
    return undefined;
  }
  const fixture = {
    model: model.id,
    repo: model.repo,
    revision: model.revision,
    file: model.file,
    engine: "llama-server",
    llamaCppBuildTag: context.llamaCppBuildTag,
    llamaCppVersion: context.llamaCppVersion,
    cpu: cpus()[0]?.model ?? "unknown",
    date: new Date().toISOString().slice(0, 10),
    case: caseId,
    prompt,
    output,
  };
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(fixture, null, 2)}\n`);
  return path;
}
