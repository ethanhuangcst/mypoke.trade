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
  it("should_detect_catalog_search_set_binder_and_want", () => {
    expect(isListBrowsePath("/catalog")).toBe(true);
    expect(isListBrowsePath("/search")).toBe(true);
    expect(isListBrowsePath("/sets/base1")).toBe(true);
    expect(isListBrowsePath("/binder")).toBe(true);
    expect(isListBrowsePath("/binder?tab=previous")).toBe(true);
    expect(isListBrowsePath("/want")).toBe(true);
    expect(isListBrowsePath("/cards/base1-4")).toBe(false);
    expect(isListBrowsePath("/owned/abc")).toBe(false);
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

  it("should_resolve_binder_stash_for_return", () => {
    stashLastListUrl("/binder");
    expect(resolveBrowseReturnPath("/catalog")).toBe("/binder");
  });

  it("should_ignore_non_list_stash_for_return", () => {
    stashLastListUrl("/owned/copy-1");
    expect(resolveBrowseReturnPath("/catalog")).toBe("/catalog");
  });

  it("should_stash_current_browse_url_with_query", () => {
    vi.stubGlobal("location", {
      search: "?printLang=en&set=base1",
    } as Location);
    stashCurrentBrowseUrl("/catalog");
    expect(peekLastListUrl()).toBe("/catalog?printLang=en&set=base1");
  });

  it("should_stash_binder_with_tab_query", () => {
    vi.stubGlobal("location", {
      search: "?tab=previous",
    } as Location);
    stashCurrentBrowseUrl("/binder");
    expect(peekLastListUrl()).toBe("/binder?tab=previous");
  });
});
