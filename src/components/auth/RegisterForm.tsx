"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { sanitizeReturnUrl } from "@/lib/auth/return-url";
import type { PublicUser } from "@/lib/auth/types";import { Link } from "@/i18n/navigation";

export function RegisterForm() {
  const t = useTranslations();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuth();
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorKey(null);
    setPending(true);
    const form = e.currentTarget;
    const data = new FormData(form);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        body: data,
        credentials: "same-origin",
      });
      const body = (await res.json().catch(() => ({}))) as {
        user?: PublicUser;
        message_key?: string;
      };
      if (!res.ok) {
        setErrorKey(body.message_key ?? "error.generic");
        return;
      }
      if (body.user) setUser(body.user);
      const next = sanitizeReturnUrl(searchParams.get("next"), "/catalog");
      // next may include locale prefix from guards; strip for i18n router
      const localePrefixed = next.match(/^\/(zh-CN|ja|en)(\/.*)?$/);
      if (localePrefixed) {
        window.location.assign(next);
      } else {
        router.replace(next as "/catalog");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="auth-form"
      data-testid="register-form"
      method="post"
      onSubmit={onSubmit}
      encType="multipart/form-data"
    >
      <div className="field">
        <label htmlFor="displayName">{t("auth.displayName")}</label>
        <input
          id="displayName"
          name="displayName"
          type="text"
          autoComplete="name"
          required
          data-testid="register-name"
        />
      </div>
      <div className="field">
        <label htmlFor="email">{t("auth.email")}</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          data-testid="register-email"
        />
      </div>
      <div className="field">
        <label htmlFor="experienceLevel">{t("auth.experienceLevel")}</label>
        <select
          id="experienceLevel"
          name="experienceLevel"
          data-testid="register-level"
          defaultValue=""
        >
          <option value="">{t("auth.experienceOptional")}</option>
          <option value="novice">{t("auth.level.novice")}</option>
          <option value="intermediate">{t("auth.level.intermediate")}</option>
          <option value="veteran">{t("auth.level.veteran")}</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="avatar">{t("auth.avatar")}</label>
        <input
          id="avatar"
          name="avatar"
          type="file"
          accept="image/*"
          data-testid="register-avatar"
        />
      </div>
      <div className="field">
        <label htmlFor="password">{t("auth.password")}</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          data-testid="register-password"
        />
      </div>
      {errorKey ? (
        <p className="field-error" data-testid="register-error" role="alert">
          {t(errorKey as "auth.error.invalid_email")}
        </p>
      ) : null}
      <button
        type="submit"
        className="btn btn-primary"
        style={{ width: "100%" }}
        disabled={pending}
        data-testid="register-submit"
      >
        {t("auth.registerSubmit")}
      </button>
      <div className="auth-links">
        <Link href="/login" data-testid="register-to-login">
          {t("auth.haveAccount")}
        </Link>
      </div>
    </form>
  );
}
