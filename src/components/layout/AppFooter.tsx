"use client";

import { useTranslations } from "next-intl";

export function AppFooter() {
  const t = useTranslations("footer");

  return (
    <footer className="site-dedication" role="contentinfo" data-testid="site-dedication">
      <div className="site-dedication__rule" aria-hidden="true">
        <span className="site-dedication__ball" />
      </div>
      <p className="site-dedication__line" lang="en">
        {t("dedication")}
      </p>
    </footer>
  );
}
