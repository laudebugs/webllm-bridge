// Handlers are found by id, so the bridge can pick one for a model and an app can add its own.

import type { FormatHandler } from "./types.js";

/** Options for {@link HandlerRegistry.register}. */
export interface RegisterOptions {
  /** Replace a handler already registered under the same id instead of throwing. Defaults to false. */
  readonly replace?: boolean;
}

/** A set of format handlers by id. */
export interface HandlerRegistry {
  /** Adds a handler. Throws on an empty id, or if one with the same id is registered, unless `replace` is true. */
  register(handler: FormatHandler, options?: RegisterOptions): void;
  /** The handler registered under `id`, if any. */
  get(id: string): FormatHandler | undefined;
}

/** Makes an empty registry, so a test or an app can keep its handlers apart from the default registry. */
export function createHandlerRegistry(): HandlerRegistry {
  const handlers = new Map<string, FormatHandler>();
  return {
    register(handler, options = {}) {
      if (handler.id.trim() === "") {
        throw new Error("A format handler needs a non-empty id");
      }
      if (handlers.has(handler.id) && options.replace !== true) {
        throw new Error(`A format handler with id "${handler.id}" is already registered; pass { replace: true }`);
      }
      handlers.set(handler.id, handler);
    },
    get(id) {
      return handlers.get(id);
    },
  };
}

const defaultRegistry = createHandlerRegistry();

/** Adds a handler to the default registry, which the bridge reads when it picks a handler for a model. */
export function registerHandler(handler: FormatHandler, options?: RegisterOptions): void {
  defaultRegistry.register(handler, options);
}

/** The handler the default registry holds under `id`, if any. */
export function getHandler(id: string): FormatHandler | undefined {
  return defaultRegistry.get(id);
}
