import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

type Props = {
  titleKey:
    | "auth.loginTitle"
    | "auth.registerTitle"
    | "auth.resetTitle"
    | "auth.resetConfirmTitle";
  subKey:
    | "auth.loginSub"
    | "auth.registerSub"
    | "auth.resetSub"
    | "auth.resetConfirmSub";
  children: ReactNode;
  testId: string;
};

export async function AuthShell({ titleKey, subKey, children, testId }: Props) {
  const t = await getTranslations();
  return (
    <div className="auth-wrap" data-testid={testId}>
      <div className="auth-card">
        <div className="brand brand-stacked" style={{ marginBottom: 12 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="brand-logo"
            src="/assets/pokemon-logo.svg"
            width={180}
            height={66}
            alt="Pokémon"
          />
          <span className="brand-product">{t("brand.product")}</span>
        </div>
        <h1>{t(titleKey)}</h1>
        <p className="sub">{t(subKey)}</p>
        {children}
      </div>
    </div>
  );
}
