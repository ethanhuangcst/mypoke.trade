import { defineRouting } from "next-intl/routing";

export const locales = ["zh-CN", "ja", "en"] as const;
export type AppLocale = (typeof locales)[number];
export const defaultLocale: AppLocale = "zh-CN";

export const routing = defineRouting({
  locales: [...locales],
  defaultLocale,
  localePrefix: "always",
  // Product default is zh-CN; do not override from Accept-Language.
  localeDetection: false,
});
