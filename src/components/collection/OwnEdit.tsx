"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import {
  CONDITION_CODES,
  CONDITION_LABEL_KEYS,
  type ConditionCode,
} from "@/lib/collection/conditions";
import { resolveBrowseReturnPath } from "@/lib/auth/last-list-url";
import { formatUsd } from "@/lib/tcgdex/map";
import type { CardDetailDto } from "@/lib/tcgdex/types";
import { useRouter } from "@/i18n/navigation";
import { SuccessOverlay } from "./SuccessOverlay";

async function fetchCard(id: string): Promise<CardDetailDto> {
  const res = await fetch(`/api/cards/${encodeURIComponent(id)}`);
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      message_key?: string;
    };
    const err = new Error(body.message_key ?? "card.error") as Error & {
      messageKey?: string;
    };
    err.messageKey = body.message_key;
    throw err;
  }
  return res.json();
}

type Props = { cardId: string };

export function OwnEdit({ cardId }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [condition, setCondition] = useState<ConditionCode | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const query = useQuery({
    queryKey: ["card", cardId],
    queryFn: () => fetchCard(cardId),
  });

  const dismissToBrowse = useCallback(() => {
    router.push(resolveBrowseReturnPath("/catalog") as "/catalog");
  }, [router]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (success) return;
      dismissToBrowse();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dismissToBrowse, success]);

  async function onSave() {
    if (!condition || saving) return;
    setSaving(true);
    setErrorKey(null);
    try {
      const res = await fetch("/api/me/copies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tcgdexCardId: cardId,
          status: "owned",
          conditionCode: condition,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          message_key?: string;
        };
        setErrorKey(body.message_key ?? "error.generic");
        return;
      }
      setSuccess(true);
    } catch {
      setErrorKey("error.generic");
    } finally {
      setSaving(false);
    }
  }

  if (query.isLoading) {
    return (
      <p className="loading-state" data-testid="own-loading">
        {t("catalog.loading")}
      </p>
    );
  }

  if (query.isError || !query.data) {
    const key =
      (query.error as { messageKey?: string } | null)?.messageKey ??
      "card.error";
    return (
      <div className="error-state" data-testid="own-error">
        <p>{t(key as "card.error")}</p>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => router.push(`/cards/${encodeURIComponent(cardId)}`)}
        >
          {t("card.close")}
        </button>
      </div>
    );
  }

  const card = query.data;
  const price = formatUsd(card.priceUsd);
  const cardHref = `/cards/${encodeURIComponent(cardId)}`;

  return (
    <div className="own-edit-root" data-testid="own-edit">
      <article
        className="card-panel card-panel--edit"
        role="dialog"
        aria-modal="true"
        aria-labelledby="own-title"
      >
        <header className="card-panel-head">
          <h1 id="own-title" className="own-title">
            {t("own.title", { name: card.name })}
          </h1>
        </header>
        <button
          type="button"
          className="modal-close"
          data-testid="own-close"
          aria-label={t("card.close")}
          onClick={dismissToBrowse}
        >
          ×
        </button>

        <div className="card-panel-body">
          <div className="card-panel-info-row">
            <aside className="card-panel-left">
              <figure className="card-panel-photo" data-photo-state="official">
                {card.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={card.imageUrl} alt="" />
                ) : (
                  <div className="card-art" />
                )}
                <span className="card-panel-badge card-panel-badge--official">
                  {t("own.officialBadge")}
                </span>
              </figure>
            </aside>

            <section className="card-panel-info" aria-label={t("card.info")}>
              {card.description ? (
                <p className="card-panel-flavor" data-testid="own-flavor">
                  {card.description}
                </p>
              ) : null}
              <ul className="card-panel-facts">
                <li>
                  <span className="k">{t("card.set")}</span>{" "}
                  <span className="v">{card.setName ?? "—"}</span>
                </li>
                <li>
                  <span className="k">{t("card.number")}</span>{" "}
                  <span className="v">{card.localId}</span>
                </li>
                <li>
                  <span className="k">{t("card.printLang")}</span>{" "}
                  <span>
                    {card.printLanguage === "zh-tw"
                      ? t("card.printZhTw")
                      : card.printLanguage === "ja"
                        ? t("card.printJa")
                        : t("card.printEn")}
                  </span>
                </li>
                <li>
                  <span className="k">{t("card.rarity")}</span>{" "}
                  <span>{card.rarity ?? "—"}</span>
                </li>
                <li>
                  <span className="k">{t("card.market")}</span>{" "}
                  <span className="v" data-testid="own-price">
                    {price
                      ? t("catalog.price", { amount: price })
                      : t("catalog.priceUnavailable")}
                  </span>
                </li>
              </ul>
            </section>
          </div>

          <hr className="card-panel-split" />

          <div className="card-panel-edit-row">
            <section
              className="card-panel-conditions"
              aria-labelledby="cond-title"
            >
              <div className="own-cond-head">
                <h2 id="cond-title">{t("own.conditionTitle")}</h2>
              </div>
              <div
                role="radiogroup"
                aria-label={t("own.conditionTitle")}
                data-testid="own-conditions"
              >
                {CONDITION_CODES.map((code) => {
                  const keys = CONDITION_LABEL_KEYS[code];
                  const selected = condition === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      className="own-cond-row"
                      role="radio"
                      aria-checked={selected}
                      data-code={code}
                      data-selected={selected ? "true" : "false"}
                      data-testid={`own-cond-${code}`}
                      onClick={() => setCondition(code)}
                    >
                      <span className="code">{code}</span>
                      <span className="sep">-</span>
                      {t(keys.labelKey)}
                      <span className="detail"> · {t(keys.hintKey)}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>

        {errorKey ? (
          <p className="field-error" data-testid="own-error-msg" role="alert">
            {t(errorKey as "error.generic")}
          </p>
        ) : null}

        <footer className="card-panel-actions">
          <button
            type="button"
            className="btn btn-primary"
            data-testid="own-save"
            disabled={!condition || saving}
            onClick={() => void onSave()}
          >
            {saving ? t("own.saving") : t("own.save")}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            data-testid="own-cancel"
            onClick={dismissToBrowse}
          >
            {t("own.cancel")}
          </button>
        </footer>
      </article>

      <SuccessOverlay
        cardHref={cardHref}
        open={success}
        onReturnToCard={() => setSuccess(false)}
      />
    </div>
  );
}
