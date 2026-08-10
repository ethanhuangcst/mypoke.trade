import { getTranslations } from "next-intl/server";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { trainerInitial } from "@/lib/auth/display";

export default async function AccountPage() {
  const user = await getSessionUser();
  const locale = await getLocale();
  if (!user) {
    redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/account`)}`);
  }
  const t = await getTranslations();
  const levelKey =
    user.experienceLevel === "novice"
      ? "auth.level.novice"
      : user.experienceLevel === "intermediate"
        ? "auth.level.intermediate"
        : user.experienceLevel === "veteran"
          ? "auth.level.veteran"
          : null;
  const resetHref = {
    pathname: "/account/reset" as const,
    query: { email: user.email },
  };

  return (
    <div className="account-shell" data-testid="account-shell">
      <h1>{t("account.title")}</h1>
      <div className="account-profile">
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="avatar avatar-photo avatar-lg"
            src={user.avatarUrl}
            alt=""
          />
        ) : (
          <span className="avatar avatar-lg" aria-hidden="true">
            {trainerInitial(user.displayName)}
          </span>
        )}
        <div>
          <p data-testid="account-name">{user.displayName}</p>
          <p className="account-meta" data-testid="account-email">
            {user.email}
          </p>
          {levelKey ? (
            <p className="account-meta" data-testid="account-level">
              {t(levelKey)}
            </p>
          ) : null}
        </div>
      </div>
      <div className="account-links">
        <Link
          href="/binder"
          className="btn btn-secondary"
          data-testid="account-to-binder"
        >
          {t("nav.binder")}
        </Link>
        <Link
          href={resetHref}
          className="btn btn-secondary"
          data-testid="account-change-password"
        >
          {t("account.changePassword")}
        </Link>
        <Link
          href="/catalog"
          className="btn btn-primary"
          data-testid="account-to-catalog"
        >
          {t("account.backCatalog")}
        </Link>
      </div>
    </div>
  );
}
