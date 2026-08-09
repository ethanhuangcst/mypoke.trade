import { describe, expect, it } from "vitest";
import { chunkBody, parseCorpusMarkdown } from "./frontmatter";

describe("parseCorpusMarkdown", () => {
  it("should_parse_frontmatter_and_body", () => {
    const doc = parseCorpusMarkdown(`---
source_id: self-demo
source_type: self
locale: en
topics: [condition.standard, valuation.disclaimer]
print_langs: [any]
corpus_version: 1
license_note: "test"
---

# Title

Hello world.
`);
    expect(doc.source_id).toBe("self-demo");
    expect(doc.topics).toEqual([
      "condition.standard",
      "valuation.disclaimer",
    ]);
    expect(doc.body).toContain("Hello world");
  });
});

describe("chunkBody", () => {
  it("should_keep_short_body_as_one_chunk", () => {
    expect(chunkBody("one para")).toEqual(["one para"]);
  });
});
