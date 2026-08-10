import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import zh from "../../../messages/zh-CN.json";
import { ArchitectureReadme } from "./ArchitectureReadme";

afterEach(() => {
  cleanup();
});

describe("ArchitectureReadme", () => {
  it("should_show_architecture_notes_title_when_locale_is_zh-CN", () => {
    render(
      <NextIntlClientProvider locale="zh-CN" messages={zh}>
        <ArchitectureReadme />
      </NextIntlClientProvider>,
    );
    expect(screen.getByTestId("readme-title").textContent).toBe("架构说明");
    expect(screen.queryByText(/Architecture · ADR-006/i)).toBeNull();
    expect(screen.getByTestId("readme-page")).toBeTruthy();
  });

  it("should_show_architecture_notes_title_when_locale_is_en", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <ArchitectureReadme />
      </NextIntlClientProvider>,
    );
    expect(screen.getByTestId("readme-title").textContent).toBe(
      "Architecture notes",
    );
  });

  it("should_render_three_service_cards_with_corpus_path_when_zh-CN", () => {
    render(
      <NextIntlClientProvider locale="zh-CN" messages={zh}>
        <ArchitectureReadme />
      </NextIntlClientProvider>,
    );
    const grid = screen.getByTestId("readme-svc-grid");
    expect(grid.querySelectorAll(".readme-svc")).toHaveLength(3);
    const rag = screen.getByTestId("readme-svc-rag");
    expect(within(rag).getByText("knowledge/corpus/{topic}")).toBeTruthy();
    expect(
      within(rag).getByText("condition / valuation / variant / auth"),
    ).toBeTruthy();
    expect(within(rag).getByText(/Agent 同步/)).toBeTruthy();
  });
});
