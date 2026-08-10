"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { useSearchParams } from "next/navigation";

const DEFAULT_OPTIONS: { locale: AppLocale; label: string }[] = [
  { locale: "zh-CN", label: "中" },
  { locale: "ja", label: "日" },
  { locale: "en", label: "EN" },
];

type Props = {
  /** Subset of locales; default is all product locales. */
  locales?: readonly AppLocale[];
  /** Override button labels for shown locales. */
  labels?: Partial<Record<AppLocale, string>>;
};

export function LocaleSwitch({ locales, labels }: Props) {
  const t = useTranslations("nav");
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const options = DEFAULT_OPTIONS.filter((opt) =>
    locales ? locales.includes(opt.locale) : true,
  ).map((opt) => ({
    ...opt,
    label: labels?.[opt.locale] ?? opt.label,
  }));

  return (
    <div
      className="locale-switch"
      data-locale-switch
      data-testid="locale-switch"
      role="group"
      aria-label={t("locale")}
    >
      {options.map((opt) => (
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
