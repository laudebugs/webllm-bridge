/** The version of webllm-bridge, kept in step with `package.json` by a test. */
export const VERSION = "0.0.0";

export type {
  ConstraintKind,
  Engine,
  EngineCapabilities,
  EngineConstraint,
  EngineEvent,
  EngineFinishReason,
  EngineInput,
  EngineMessage,
  EngineTimings,
  EngineUsage,
  GenerationOptions,
} from "./engine.js";
export { BridgeError, type BridgeErrorKind } from "./errors.js";
export {
  assertStreamableMarkers,
  type FoundMarker,
  findFirstMarker,
  type HoldbackResult,
  MarkerHoldback,
  type MarkerMatch,
  partialMarkerLength,
} from "./handlers/holdback.js";
export { type ReasoningEvent, ReasoningSplitter, type ReasoningSplitterOptions } from "./handlers/reasoning.js";
export {
  createHandlerRegistry,
  getHandler,
  type HandlerRegistry,
  type RegisterOptions,
  registerHandler,
} from "./handlers/registry.js";
export type {
  FormatHandler,
  ParsedEvent,
  ReasoningMarkers,
  ReasoningSpec,
  RenderInput,
  ResultTurn,
  StreamParser,
} from "./handlers/types.js";
export {
  type WebLLMChatEngine,
  type WebLLMChatRequest,
  type WebLLMChunk,
  type WebLLMEngineOptions,
  type WebLLMMessage,
  type WebLLMResponseFormat,
  type WebLLMUsage,
  webllmEngine,
} from "./webllm/engine.js";
export { fromWebLLMError } from "./webllm/errors.js";
export type {
  ChatCompletion,
  ChatCompletionChoice,
  ChatCompletionChunk,
  ChatCompletionChunkChoice,
  ChatCompletionMessage,
  ChatContent,
  ChatContentPart,
  ChatErrorBody,
  ChatFinishReason,
  ChatMessage,
  ChatRequest,
  ChatResponseFormat,
  ChatTool,
  ChatToolCall,
  ChatToolCallDelta,
  ChatToolChoice,
  ChatUsage,
  JsonObject,
  NamedFunction,
} from "./wire.js";
