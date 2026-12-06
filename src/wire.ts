// The slice of OpenAI's Chat Completions format that the bridge accepts and emits. Request fields the bridge does not
// read are left out of the types. The shapes follow openai-node 7.71.0's chat completion types.

/** A JSON object, such as a tool's parameter schema. */
export type JsonObject = { [key: string]: unknown };

/** One function tool, as a request's `tools` lists it. */
export interface ChatTool {
  readonly type: "function";
  readonly function: {
    readonly name: string;
    readonly description?: string;
    readonly parameters?: JsonObject;
    readonly strict?: boolean | null;
  };
}

/** One tool call an assistant message makes. `arguments` is JSON text, not a parsed object. */
export interface ChatToolCall {
  readonly id: string;
  readonly type: "function";
  readonly function: { readonly name: string; readonly arguments: string };
}

/** A content part of a message. The bridge reads only the text of `text` parts. */
export interface ChatContentPart {
  readonly type: string;
  readonly text?: string;
}

/** A message's content: plain text, or a list of parts. */
export type ChatContent = string | readonly ChatContentPart[];

/** One message of a request. */
export type ChatMessage =
  | { readonly role: "system" | "developer" | "user"; readonly content: ChatContent }
  | {
      readonly role: "assistant";
      /** Null or absent when the message holds only tool calls. */
      readonly content?: ChatContent | null;
      readonly tool_calls?: readonly ChatToolCall[];
    }
  | { readonly role: "tool"; readonly tool_call_id: string; readonly content: ChatContent };

/** Names one function tool, as `tool_choice` refers to it. */
export interface NamedFunction {
  readonly type: "function";
  readonly function: { readonly name: string };
}

/**
 * Which tools the model may call. `"none"` forbids calls, `"auto"` leaves the choice to the model, `"required"`
 * demands at least one call, a named function demands a call to that tool, and `allowed_tools` narrows the offered
 * tools to a subset in `auto` or `required` mode.
 */
export type ChatToolChoice =
  | "none"
  | "auto"
  | "required"
  | NamedFunction
  | {
      readonly type: "allowed_tools";
      /** Each entry names one tool, usually as `{ type: "function", function: { name } }`; clients type it loosely. */
      readonly allowed_tools: { readonly mode: "auto" | "required"; readonly tools: readonly JsonObject[] };
    };

/** The reply format a request asks for. */
export type ChatResponseFormat =
  | { readonly type: "text" }
  | { readonly type: "json_object" }
  | {
      readonly type: "json_schema";
      readonly json_schema: {
        readonly name: string;
        readonly description?: string;
        readonly schema?: JsonObject;
        readonly strict?: boolean | null;
      };
    };

/** A Chat Completions request. */
export interface ChatRequest {
  readonly model: string;
  readonly messages: readonly ChatMessage[];
  readonly tools?: readonly ChatTool[];
  readonly tool_choice?: ChatToolChoice;
  /** When false, the reply may make at most one tool call. */
  readonly parallel_tool_calls?: boolean;
  readonly response_format?: ChatResponseFormat;
  /** The older name for `max_completion_tokens`; clients still send either. */
  readonly max_tokens?: number | null;
  readonly max_completion_tokens?: number | null;
  readonly temperature?: number | null;
  readonly stop?: string | readonly string[] | null;
  readonly stream?: boolean | null;
  /** With `include_usage`, a stream ends with a chunk that carries usage and no choices. */
  readonly stream_options?: { readonly include_usage?: boolean } | null;
}

/** The token counts of one completion. */
export interface ChatUsage {
  readonly prompt_tokens: number;
  readonly completion_tokens: number;
  readonly total_tokens: number;
}

/** Why a completion ended. The bridge reports only these three reasons. */
export type ChatFinishReason = "stop" | "length" | "tool_calls";

/** The assistant message of a non-streamed completion. */
export interface ChatCompletionMessage {
  readonly role: "assistant";
  /** Null when the message holds only tool calls. */
  readonly content: string | null;
  readonly tool_calls?: readonly ChatToolCall[];
  /** Always null: open models served through the bridge have no refusal channel. */
  readonly refusal: string | null;
}

/** One choice of a non-streamed completion. */
export interface ChatCompletionChoice {
  readonly index: number;
  readonly message: ChatCompletionMessage;
  readonly finish_reason: ChatFinishReason;
  readonly logprobs: null;
}

/** A non-streamed completion, the body of a response to a request without `stream`. */
export interface ChatCompletion {
  readonly id: string;
  readonly object: "chat.completion";
  /** Unix time in seconds. */
  readonly created: number;
  readonly model: string;
  readonly choices: readonly ChatCompletionChoice[];
  readonly usage?: ChatUsage;
}

/**
 * One piece of a streamed tool call. Clients join the pieces by `index`. The first piece of a call carries its `id`,
 * `type: "function"` and `function.name`; openai-node's stream helper throws on a call with no `type`. Later pieces
 * add fragments of `function.arguments`.
 */
export interface ChatToolCallDelta {
  readonly index: number;
  readonly id?: string;
  readonly type?: "function";
  readonly function?: { readonly name?: string; readonly arguments?: string };
}

/** One choice of a streamed chunk: a piece of the reply, and the finish reason in the chunk that ends it. */
export interface ChatCompletionChunkChoice {
  readonly index: number;
  readonly delta: {
    readonly role?: "assistant";
    readonly content?: string | null;
    readonly tool_calls?: readonly ChatToolCallDelta[];
  };
  /** Null in every chunk but the one that ends the choice. */
  readonly finish_reason: ChatFinishReason | null;
  readonly logprobs: null;
}

/**
 * One server-sent chunk of a streamed completion. The first chunk of each choice must carry `delta.role`, because
 * openai-node's stream helper throws on a choice with no role.
 */
export interface ChatCompletionChunk {
  readonly id: string;
  readonly object: "chat.completion.chunk";
  /** Unix time in seconds, the same in every chunk of one completion. */
  readonly created: number;
  readonly model: string;
  /** Empty in the final usage chunk that `stream_options.include_usage` asks for. */
  readonly choices: readonly ChatCompletionChunkChoice[];
  /** Set only in the final usage chunk. */
  readonly usage?: ChatUsage | null;
}

// The shape comes from buildanagent's shim; OpenAI's API reference could not be fetched to check it.
/** The body of an error response, in the shape OpenAI clients read an error's message from. */
export interface ChatErrorBody {
  readonly error: {
    readonly message: string;
    readonly type: string;
    readonly param: string | null;
    readonly code: string | null;
  };
}
