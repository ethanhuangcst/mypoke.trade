"use client";

import { useTranslations } from "next-intl";
import { FormEvent, useState } from "react";
import { Link } from "@/i18n/navigation";

export function ResetConfirmForm({ token }: { token: string }) {
  const t = useTranslations();
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorKey(null);
    setPending(true);
    const form = e.currentTarget;
    const password = (form.elements.namedItem("password") as HTMLInputElement)
      .value;
    try {
      const res = await fetch("/api/auth/reset-password/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
        credentials: "same-origin",
      });
      const body = (await res.json().catch(() => ({}))) as {
        message_key?: string;
      };
      if (!res.ok) {
        setErrorKey(body.message_key ?? "auth.resetInvalid");
        return;
      }
      setDone(true);
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div data-testid="reset-confirm-done">
        <p>{t("auth.resetDone")}</p>
        <div className="auth-links">
          <Link href="/login" data-testid="reset-back-to-login">
            {t("auth.backToLogin")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      className="auth-form"
      data-testid="reset-confirm-form"
      method="post"
      onSubmit={onSubmit}
    >
      <div className="field">
        <label htmlFor="reset-password">{t("auth.newPassword")}</label>
        <input
          id="reset-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          data-testid="reset-password"
        />
      </div>
      {errorKey ? (
        <p className="field-error" data-testid="reset-error" role="alert">
          {t(errorKey as "auth.resetInvalid")}
        </p>
      ) : null}
      <button
        type="submit"
        className="btn btn-primary"
        style={{ width: "100%" }}
        disabled={pending}
        data-testid="reset-confirm-submit"
      >
        {t("auth.resetConfirmSubmit")}
      </button>
      <div className="auth-links">
        <Link href="/login" data-testid="reset-back-to-login">
          {t("auth.backToLogin")}
        </Link>
      </div>
    </form>
  );
}
