"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { sanitizeReturnUrl } from "@/lib/auth/return-url";
import type { PublicUser } from "@/lib/auth/types";
export function LoginForm() {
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
    const email = (form.elements.namedItem("email") as HTMLInputElement).value;
    const password = (form.elements.namedItem("password") as HTMLInputElement)
      .value;
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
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
      data-testid="login-form"
      method="post"
      onSubmit={onSubmit}
    >
      <div className="field">
        <label htmlFor="email">{t("auth.email")}</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          data-testid="login-email"
        />
      </div>
      <div className="field">
        <label htmlFor="password">{t("auth.password")}</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          data-testid="login-password"
        />
      </div>
      {errorKey ? (
        <p className="field-error" data-testid="login-error" role="alert">
          {t(errorKey as "auth.error.invalid_credentials")}
        </p>
      ) : null}
      <button
        type="submit"
        className="btn btn-primary"
        style={{ width: "100%" }}
        disabled={pending}
        data-testid="login-submit"
      >
        {t("auth.loginSubmit")}
      </button>
      <div className="auth-links">
        <Link href="/account/reset" data-testid="login-forgot">
          {t("auth.forgotPassword")}
        </Link>
        {" · "}
        <Link href="/register" data-testid="login-to-register">
          {t("auth.createAccount")}
        </Link>
        {" · "}
        <Link href="/catalog" data-testid="login-browse">
          {t("auth.browseFirst")}
        </Link>
      </div>
    </form>
  );
}
