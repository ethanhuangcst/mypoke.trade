import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { loginPathWithNext, sanitizeReturnUrl } from "./return-url";
import { getSessionUser, type PublicUser } from "./session";

/**
 * Server-side gate for binder/want (and future collection routes).
 * `pathWithinLocale` e.g. `/binder` or `/want` (no locale prefix).
 */
export async function requireUser(pathWithinLocale: string): Promise<PublicUser> {
  const user = await getSessionUser();
  if (user) return user;
  const locale = await getLocale();
  const candidate = pathWithinLocale.startsWith("/")
    ? `/${locale}${pathWithinLocale}`
    : `/${locale}/${pathWithinLocale}`;
  const safe = sanitizeReturnUrl(candidate, `/${locale}/catalog`);
  redirect(`/${locale}${loginPathWithNext(safe)}`);
}
