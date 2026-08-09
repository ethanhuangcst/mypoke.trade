import { afterEach, describe, expect, it, vi } from "vitest";
import {
  consumeLastListUrl,
  isListBrowsePath,
  peekLastListUrl,
  stashLastListUrl,
} from "./last-list-url";

describe("isListBrowsePath", () => {
  it("should_detect_catalog_and_search", () => {
    expect(isListBrowsePath("/catalog")).toBe(true);
    expect(isListBrowsePath("/search")).toBe(true);
    expect(isListBrowsePath("/sets/base1")).toBe(true);
    expect(isListBrowsePath("/binder")).toBe(false);
  });
});

describe("last list url sessionStorage", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("should_stash_peek_and_consume_once", () => {
    stashLastListUrl("/search?q=Charizard");
    expect(peekLastListUrl()).toBe("/search?q=Charizard");
    expect(consumeLastListUrl()).toBe("/search?q=Charizard");
    expect(consumeLastListUrl()).toBeNull();
  });

  it("should_ignore_storage_errors", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(() => stashLastListUrl("/catalog")).not.toThrow();
  });
});
