"use client";

import { useLocale, useTranslations } from "next-intl";
import { FormEvent, useState } from "react";
import { Link } from "@/i18n/navigation";

type Props = {
  initialEmail?: string;
};

export function ResetRequestForm({ initialEmail = "" }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorKey(null);
    setPending(true);
    const form = e.currentTarget;
    const email = (form.elements.namedItem("email") as HTMLInputElement).value;
    try {
      const res = await fetch(
        `/api/auth/reset-password/request?locale=${encodeURIComponent(locale)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
          credentials: "same-origin",
        },
      );
      const body = (await res.json().catch(() => ({}))) as {
        message_key?: string;
      };
      if (!res.ok) {
        setErrorKey(body.message_key ?? "error.generic");
        return;
      }
      setDone(true);
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div data-testid="reset-request-done">
        <p>{t("auth.resetRequested")}</p>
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
      data-testid="reset-request-form"
      method="post"
      onSubmit={onSubmit}
    >
      <div className="field">
        <label htmlFor="reset-email">{t("auth.email")}</label>
        <input
          id="reset-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={initialEmail}
          data-testid="reset-email"
        />
      </div>
      {errorKey ? (
        <p className="field-error" data-testid="reset-error" role="alert">
          {t(errorKey as "auth.error.invalid_input")}
        </p>
      ) : null}
      <button
        type="submit"
        className="btn btn-primary"
        style={{ width: "100%" }}
        disabled={pending}
        data-testid="reset-submit"
      >
        {t("auth.resetSubmit")}
      </button>
      <div className="auth-links">
        <Link href="/login" data-testid="reset-back-to-login">
          {t("auth.backToLogin")}
        </Link>
      </div>
    </form>
  );
}
