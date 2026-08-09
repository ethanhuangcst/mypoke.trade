import { afterEach, describe, expect, it, vi } from "vitest";
import {
  consumeLastListUrl,
  isListBrowsePath,
  peekLastListUrl,
  resolveBrowseReturnPath,
  stashCurrentBrowseUrl,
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

  it("should_resolve_browse_return_to_stashed_filters", () => {
    expect(resolveBrowseReturnPath("/catalog")).toBe("/catalog");
    stashLastListUrl("/catalog?printLang=en&set=base1");
    expect(resolveBrowseReturnPath()).toBe("/catalog?printLang=en&set=base1");
  });

  it("should_ignore_non_browse_stash_for_return", () => {
    stashLastListUrl("/binder");
    expect(resolveBrowseReturnPath("/catalog")).toBe("/catalog");
  });

  it("should_stash_current_browse_url_with_query", () => {
    vi.stubGlobal("location", {
      search: "?printLang=en&set=base1",
    } as Location);
    stashCurrentBrowseUrl("/catalog");
    expect(peekLastListUrl()).toBe("/catalog?printLang=en&set=base1");
    stashCurrentBrowseUrl("/binder");
    expect(peekLastListUrl()).toBe("/catalog?printLang=en&set=base1");
  });
});
