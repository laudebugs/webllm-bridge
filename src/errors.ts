/**
 * What went wrong, for callers that handle failures differently:
 * - `no-webgpu`: the browser has no usable WebGPU adapter.
 * - `model-load`: the engine could not load the model.
 * - `grammar-init`: the engine rejected a decoding constraint.
 * - `context-overflow`: the prompt and the requested completion do not fit the model's context window.
 * - `aborted`: the caller aborted the request.
 * - `engine`: the engine failed while generating.
 * - `unparseable`: the model's reply could not be read in the expected format.
 */
export type BridgeErrorKind =
  | "no-webgpu"
  | "model-load"
  | "grammar-init"
  | "context-overflow"
  | "aborted"
  | "engine"
  | "unparseable";

/** The one error class the bridge throws. Its `kind` says what failed; its `cause` keeps the original error. */
export class BridgeError extends Error {
  override readonly name = "BridgeError";
  readonly kind: BridgeErrorKind;

  constructor(kind: BridgeErrorKind, message: string, options?: { readonly cause?: unknown }) {
    super(message, options);
    this.kind = kind;
  }
}
