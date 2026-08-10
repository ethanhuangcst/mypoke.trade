import { setRequestLocale } from "next-intl/server";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetConfirmForm } from "@/components/auth/ResetConfirmForm";
import { ResetRequestForm } from "@/components/auth/ResetRequestForm";
import { routing, type AppLocale } from "@/i18n/routing";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ResetPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as AppLocale)) {
    return null;
  }
  setRequestLocale(locale);

  const sp = await searchParams;
  const tokenParam = sp.token;
  const token =
    typeof tokenParam === "string" && tokenParam.length > 0
      ? tokenParam
      : null;
  const emailParam = sp.email;
  const initialEmail =
    typeof emailParam === "string" && emailParam.includes("@")
      ? emailParam
      : undefined;

  if (token) {
    return (
      <AuthShell
        titleKey="auth.resetConfirmTitle"
        subKey="auth.resetConfirmSub"
        testId="reset-confirm"
      >
        <ResetConfirmForm token={token} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      titleKey="auth.resetTitle"
      subKey="auth.resetSub"
      testId="reset-request"
    >
      <ResetRequestForm initialEmail={initialEmail} />
    </AuthShell>
  );
}
