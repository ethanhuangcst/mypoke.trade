"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { LocaleSwitch } from "./LocaleSwitch";

export function AppHeader() {
  const t = useTranslations();
  const pathname = usePathname();

  const items = [
    { href: "/catalog" as const, label: t("nav.catalog"), testId: "nav-catalog" },
    { href: "/binder" as const, label: t("nav.binder"), testId: "nav-binder" },
    { href: "/want" as const, label: t("nav.want"), testId: "nav-want" },
    { href: "/account" as const, label: t("nav.account"), testId: "nav-account" },
  ];

  return (
    <header className="app-header" data-testid="app-header">
      <div className="app-header-top">
        <Link href="/catalog" className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="brand-logo"
            src="/assets/pokemon-logo.svg"
            width={148}
            height={54}
            alt="Pokémon"
          />
          <span className="brand-product">{t("brand.product")}</span>
        </Link>
        <div className="header-tools">
          <span data-testid="guest-label">{t("header.guest")}</span>
          <LocaleSwitch />
        </div>
      </div>
      <nav className="main-nav" aria-label={t("nav.main")} data-testid="main-nav">
        {items.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              data-active={active ? "true" : "false"}
              data-testid={item.testId}
              aria-current={active ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
