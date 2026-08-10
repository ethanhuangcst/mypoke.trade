"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { isListBrowsePath, stashLastListUrl } from "@/lib/auth/last-list-url";
import { trainerInitial } from "@/lib/auth/display";
import { LocaleSwitch } from "./LocaleSwitch";

export function AppHeader() {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const onReadme = pathname === "/readme" || pathname.startsWith("/readme/");

  if (onReadme) {
    return (
      <header className="readme-chrome" data-testid="app-header">
        <Link
          href="/catalog"
          className="readme-home"
          data-testid="readme-home"
          aria-label={t("readme.homeAria")}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="brand-logo"
            src="/assets/pokemon-logo.svg"
            width={120}
            height={44}
            alt="Pokémon"
          />
          <span className="brand-product">{t("brand.product")}</span>
        </Link>
        <LocaleSwitch
          locales={["zh-CN", "en"]}
          labels={{ "zh-CN": "中文", en: "EN" }}
        />
      </header>
    );
  }

  const items = [
    { href: "/catalog" as const, label: t("nav.catalog"), testId: "nav-catalog" },
    { href: "/binder" as const, label: t("nav.binder"), testId: "nav-binder" },
    { href: "/want" as const, label: t("nav.want"), testId: "nav-want" },
    {
      href: "/account" as const,
      label: t("nav.account"),
      testId: "nav-account",
    },
  ];

  function onProtectedNav(href: "/binder" | "/want") {
    if (!user && isListBrowsePath(pathname)) {
      const qs = typeof window !== "undefined" ? window.location.search : "";
      stashLastListUrl(`${pathname}${qs}`);
    }
    router.push(href);
  }

  async function onSignOut() {
    await signOut();
    router.push("/catalog");
  }

  return (
    <header className="app-header app-header--v2" data-testid="app-header">
      <div className="header-tools">
        {user ? (
          <div className="user-chip" data-testid="user-chip">
            <span data-testid="user-greeting">
              {t("header.greeting", { name: user.displayName })}
            </span>
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="avatar avatar-photo"
                src={user.avatarUrl}
                alt=""
                data-testid="user-avatar"
              />
            ) : (
              <span className="avatar" aria-hidden="true" data-testid="user-avatar">
                {trainerInitial(user.displayName)}
              </span>
            )}
            <button
              type="button"
              className="btn-logout"
              data-testid="sign-out"
              onClick={() => void onSignOut()}
            >
              {t("header.signOut")}
            </button>
          </div>
        ) : (
          <div className="user-chip" data-testid="guest-chip">
            <span className="guest-label" data-testid="guest-label">
              {t("header.guest")}
            </span>
            <Link
              href="/login"
              className="btn-logout"
              data-testid="header-sign-in"
            >
              {t("header.signIn")}
            </Link>
          </div>
        )}
        <LocaleSwitch />
      </div>

      <div className="header-mid">
        <div className="brand-cluster">
          <div className="brand-logo-wrap">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="brand-logo"
              src="/assets/pokemon-logo.svg"
              width={148}
              height={48}
              alt="Pokémon"
            />
          </div>
          <div className="brand-nav-line">
            <Link
              href="/readme"
              className="brand-product brand-product--readme"
              data-testid="brand-readme"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("brand.product")}
            </Link>
            <nav
              className="main-nav"
              aria-label={t("nav.main")}
              data-testid="main-nav"
            >
              {items.map((item) => {
                const active =
                  item.href === "/account"
                    ? pathname === "/account" ||
                      pathname.startsWith("/account/") ||
                      pathname === "/login" ||
                      pathname === "/register"
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);
                if (item.href === "/binder" || item.href === "/want") {
                  return (
                    <button
                      key={item.testId}
                      type="button"
                      className="nav-link-btn"
                      data-active={active ? "true" : "false"}
                      data-testid={item.testId}
                      aria-current={active ? "page" : undefined}
                      onClick={() => onProtectedNav(item.href)}
                    >
                      {item.label}
                    </button>
                  );
                }
                return (
                  <Link
                    key={item.testId}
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
          </div>
        </div>
      </div>
    </header>
  );
}
