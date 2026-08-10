import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import zh from "../../../messages/zh-CN.json";
import { AppFooter } from "./AppFooter";

afterEach(() => {
  cleanup();
});

describe("AppFooter", () => {
  it("should_show_english_dedication_when_locale_is_en", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <AppFooter />
      </NextIntlClientProvider>,
    );
    const line = screen.getByText("For my son, Aidan");
    expect(line.getAttribute("lang")).toBe("en");
    expect(screen.getByTestId("site-dedication")).toBeTruthy();
  });

  it("should_keep_same_english_dedication_when_locale_is_zh-CN", () => {
    render(
      <NextIntlClientProvider locale="zh-CN" messages={zh}>
        <AppFooter />
      </NextIntlClientProvider>,
    );
    expect(screen.getByText("For my son, Aidan")).toBeTruthy();
  });
});
