"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { useSearchParams } from "next/navigation";

const OPTIONS: { locale: AppLocale; label: string }[] = [
  { locale: "zh-CN", label: "中" },
  { locale: "ja", label: "日" },
  { locale: "en", label: "EN" },
];

export function LocaleSwitch() {
  const t = useTranslations("nav");
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  return (
    <div
      className="locale-switch"
      data-locale-switch
      data-testid="locale-switch"
      role="group"
      aria-label={t("locale")}
    >
      {OPTIONS.map((opt) => (
        <button
          key={opt.locale}
          type="button"
          data-locale={opt.locale}
          aria-pressed={locale === opt.locale}
          onClick={() => {
            const qs = searchParams.toString();
            const href = qs ? `${pathname}?${qs}` : pathname;
            router.replace(href, { locale: opt.locale });
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
