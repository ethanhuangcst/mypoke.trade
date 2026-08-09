import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { cardDetailSchema } from "./types";
import { toDetailDto } from "./map";

describe("tcgdex fixture mapping", () => {
  it("should_parse_base1_4_fixture", () => {
    const raw = JSON.parse(
      readFileSync(
        resolve(process.cwd(), "fixtures/tcgdex/base1-4.json"),
        "utf8",
      ),
    );
    const parsed = cardDetailSchema.parse(raw);
    const dto = toDetailDto(parsed);
    expect(dto.id).toBe("base1-4");
    expect(dto.name).toBe("Charizard");
    expect(dto.priceUsd).toBe(818.65);
  });
});
