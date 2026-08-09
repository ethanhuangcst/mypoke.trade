import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AuthShell } from "@/components/auth/AuthShell";

export default async function ResetPlaceholderPage() {
  const t = await getTranslations();
  return (
    <AuthShell
      titleKey="auth.resetTitle"
      subKey="auth.resetSub"
      testId="reset-placeholder"
    >
      <p data-testid="reset-later">{t("auth.resetLater")}</p>
      <div className="auth-links">
        <Link href="/login">{t("auth.backToLogin")}</Link>
      </div>
    </AuthShell>
  );
}
