import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/require-user";

export default async function BinderPage() {
  await requireUser("/binder");
  const t = await getTranslations();

  return (
    <div className="collection-shell" data-testid="binder-shell">
      <h1>{t("binder.title")}</h1>
      <p data-testid="binder-empty">{t("binder.empty")}</p>
      <Link href="/catalog" className="btn btn-secondary" data-testid="binder-back">
        {t("binder.back")}
      </Link>
    </div>
  );
}
