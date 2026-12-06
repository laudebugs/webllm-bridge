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
  EngineUsage,
  GenerationOptions,
} from "./engine.js";
export { BridgeError, type BridgeErrorKind } from "./errors.js";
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
