import { describe, expect, it } from "vitest";
import { createHandlerRegistry, type FormatHandler, getHandler, registerHandler } from "../../src/index.js";

function handler(id: string): FormatHandler {
  return {
    id,
    render: () => [],
    createParser: () => ({ push: () => [], end: () => [] }),
    constraint: () => undefined,
    reasoning: { canDisable: false },
    resultTurn: "tool",
  };
}

describe("createHandlerRegistry", () => {
  it("returns a registered handler by id, and undefined for an unknown id", () => {
    const registry = createHandlerRegistry();
    const hermes = handler("hermes-json");

    registry.register(hermes);

    expect(registry.get("hermes-json")).toBe(hermes);
    expect(registry.get("qwen-xml")).toBeUndefined();
  });

  it("throws on a duplicate id", () => {
    const registry = createHandlerRegistry();
    registry.register(handler("hermes-json"));

    expect(() => registry.register(handler("hermes-json"))).toThrow('"hermes-json" is already registered');
  });

  it("throws on an empty id", () => {
    expect(() => createHandlerRegistry().register(handler(" "))).toThrow("non-empty id");
  });

  it("replaces a handler when asked to", () => {
    const registry = createHandlerRegistry();
    const replacement = handler("hermes-json");
    registry.register(handler("hermes-json"));

    registry.register(replacement, { replace: true });

    expect(registry.get("hermes-json")).toBe(replacement);
  });

  it("keeps registries apart", () => {
    const first = createHandlerRegistry();
    const second = createHandlerRegistry();

    first.register(handler("pythonic"));

    expect(second.get("pythonic")).toBeUndefined();
  });
});

describe("the default registry", () => {
  it("serves registerHandler and getHandler", () => {
    const custom = handler("test-only-default-registry");

    registerHandler(custom);

    expect(getHandler("test-only-default-registry")).toBe(custom);
  });
});
