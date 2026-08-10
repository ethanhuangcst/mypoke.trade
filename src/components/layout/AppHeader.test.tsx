import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import zh from "../../../messages/zh-CN.json";
import { AppHeader } from "./AppHeader";

const navState = { pathname: "/catalog" };

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => navState.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/components/providers/AuthProvider", () => ({
  useAuth: () => ({
    user: null,
    signOut: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  navState.pathname = "/catalog";
});

function renderHeader() {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={zh}>
      <AppHeader />
    </NextIntlClientProvider>,
  );
}

describe("AppHeader", () => {
  it("should_open_readme_in_new_tab_when_product_name_clicked", () => {
    renderHeader();
    const brand = screen.getByTestId("brand-readme");
    expect(brand.getAttribute("href")).toBe("/readme");
    expect(brand.getAttribute("target")).toBe("_blank");
    expect(brand.getAttribute("rel")).toContain("noopener");
    expect(screen.getByTestId("main-nav")).toBeTruthy();
    expect(screen.getByTestId("guest-chip")).toBeTruthy();
  });

  it("should_hide_main_nav_and_show_zh_en_only_when_on_readme", () => {
    navState.pathname = "/readme";
    const { container } = renderHeader();
    expect(screen.queryByTestId("main-nav")).toBeNull();
    expect(screen.queryByTestId("guest-chip")).toBeNull();
    expect(screen.queryByTestId("brand-readme")).toBeNull();
    const chrome = container.querySelector(".readme-chrome");
    expect(chrome?.firstElementChild?.getAttribute("data-testid")).toBe(
      "readme-home",
    );
    expect(screen.getByTestId("readme-home").getAttribute("href")).toBe(
      "/catalog",
    );
    const switcher = screen.getByTestId("locale-switch");
    const buttons = within(switcher).getAllByRole("button");
    expect(buttons).toHaveLength(2);
    expect(buttons.map((b) => b.getAttribute("data-locale"))).toEqual([
      "zh-CN",
      "en",
    ]);
    expect(screen.queryByText("日")).toBeNull();
  });
});
