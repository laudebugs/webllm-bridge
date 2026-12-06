import { BridgeError, type BridgeErrorKind } from "../errors.js";

// WebLLM 0.2.89's error classes (lib/index.js), by the bridge error kind each one means.
const KIND_BY_WEBLLM_ERROR: Readonly<Record<string, BridgeErrorKind>> = {
  WebGPUNotAvailableError: "no-webgpu",
  WebGPUNotFoundError: "no-webgpu",
  ShaderF16SupportError: "no-webgpu",
  ModelNotLoadedError: "model-load",
  WorkerEngineModelNotLoadedError: "model-load",
  ModelNotFoundError: "model-load",
  SpecifiedModelNotFoundError: "model-load",
  IntegrityError: "model-load",
  DeviceLostError: "model-load",
  GrammarMatcherInitError: "grammar-init",
  InvalidResponseFormatError: "grammar-init",
  InvalidResponseFormatGrammarError: "grammar-init",
  InvalidResponseFormatStructuralTagError: "grammar-init",
  ContextWindowSizeExceededError: "context-overflow",
};

// A worker or service-worker engine sends an error across postMessage as `String(error)`, such as
// "GrammarMatcherInitError: Failed to initialize the grammar matcher …", so its class survives only as this prefix.
const SERIALIZED_ERROR_NAME = /^(\w+Error): /;

/**
 * Turns anything WebLLM threw into a `BridgeError` whose kind says what failed, keeping the original as its cause.
 * The adapter applies it to every generation; callers apply it to errors from `CreateMLCEngine` and `reload`, where
 * a missing WebGPU or a failed model load surfaces before the adapter exists.
 */
export function fromWebLLMError(error: unknown): BridgeError {
  if (error instanceof BridgeError) {
    return error;
  }
  const message = messageOf(error);
  const name = webllmErrorName(error, message);
  const kind = (name === undefined ? undefined : KIND_BY_WEBLLM_ERROR[name]) ?? "engine";
  return new BridgeError(kind, message, { cause: error });
}

/**
 * The class name of an error, whether it arrived as an error object or as a serialized string; undefined when it
 * carries none.
 */
function webllmErrorName(error: unknown, message: string): string | undefined {
  if (error instanceof Error && error.name !== "Error") {
    return error.name;
  }
  return SERIALIZED_ERROR_NAME.exec(message)?.[1];
}

function messageOf(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}
