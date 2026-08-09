import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";

type Props = { params: Promise<{ locale: string }> };

export default async function BinderPlaceholder({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("placeholder");
  return (
    <div className="placeholder-page" data-testid="placeholder-binder">
      <h1>{t("title")}</h1>
      <p>{t("body")}</p>
      <Link href="/catalog" className="btn btn-primary">
        {t("back")}
      </Link>
    </div>
  );
}
