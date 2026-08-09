import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/require-user";

export default async function WantPage() {
  await requireUser("/want");
  const t = await getTranslations();

  return (
    <div className="collection-shell" data-testid="want-shell">
      <h1>{t("want.title")}</h1>
      <p data-testid="want-empty">{t("want.empty")}</p>
      <Link href="/catalog" className="btn btn-secondary" data-testid="want-back">
        {t("want.back")}
      </Link>
    </div>
  );
}
