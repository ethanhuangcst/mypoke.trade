"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CONDITION_CODES,
  CONDITION_LABEL_KEYS,
  type ConditionCode,
} from "@/lib/collection/conditions";
import { resolveBrowseReturnPath } from "@/lib/auth/last-list-url";
import { useCardTranslation } from "@/lib/catalog/use-card-translation";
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

type ValuationOk = {
  ok: true;
  value_usd: number;
  currency: string;
  summary: string;
  sources: unknown;
  disclaimer_key: string;
};

type Props = {
  cardId: string;
  /** When set, edit existing owned copy (BIND-002). */
  copyId?: string;
  initialCondition?: ConditionCode;
};

const SOFT_WAIT_MS = 10_000;

export function OwnEdit({ cardId, copyId, initialCondition }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const isEdit = Boolean(copyId);
  const [condition, setCondition] = useState<ConditionCode | null>(
    initialCondition ?? null,
  );
  const [saving, setSaving] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [valuation, setValuation] = useState<ValuationOk | null>(null);
  const [valuating, setValuating] = useState(false);
  const [softWait, setSoftWait] = useState(false);
  const [valuateErrorKey, setValuateErrorKey] = useState<string | null>(null);
  const [retryUsed, setRetryUsed] = useState(false);
  const requestSeq = useRef(0);

  const query = useQuery({
    queryKey: ["card", cardId],
    queryFn: () => fetchCard(cardId),
  });

  const {
    displayName,
    displayDescription,
    displaySetName,
    translating,
    translateFailed,
  } = useCardTranslation(cardId, query.data);

  const dismissToBrowse = useCallback(() => {
    if (isEdit) {
      router.push("/binder");
      return;
    }
    router.push(resolveBrowseReturnPath("/catalog") as "/catalog");
  }, [router, isEdit]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (success) return;
      dismissToBrowse();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dismissToBrowse, success]);

  const runValuate = useCallback(
    async (code: ConditionCode) => {
      const seq = ++requestSeq.current;
      setValuating(true);
      setSoftWait(false);
      setValuateErrorKey(null);
      setValuation(null);
      const softTimer = window.setTimeout(() => {
        if (requestSeq.current === seq) setSoftWait(true);
      }, SOFT_WAIT_MS);
      try {
        const res = await fetch("/api/agent/valuate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tcgdexCardId: cardId,
            conditionCode: code,
            locale,
          }),
        });
        if (requestSeq.current !== seq) return;
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            message_key?: string;
          };
          setValuateErrorKey(
            body.message_key ?? "error.agent.valuate_failed",
          );
          return;
        }
        const body = (await res.json()) as ValuationOk;
        setValuation(body);
      } catch {
        if (requestSeq.current !== seq) return;
        setValuateErrorKey("error.agent.valuate_failed");
      } finally {
        window.clearTimeout(softTimer);
        if (requestSeq.current === seq) {
          setValuating(false);
          setSoftWait(false);
        }
      }
    },
    [cardId, locale],
  );

  function onSelectCondition(code: ConditionCode) {
    setCondition(code);
    setRetryUsed(false);
    if (!isEdit) {
      void runValuate(code);
    }
  }

  function onRetryValuate() {
    if (!condition || retryUsed || valuating) return;
    setRetryUsed(true);
    void runValuate(condition);
  }

  async function onSave() {
    if (!condition || saving) return;
    setSaving(true);
    setErrorKey(null);
    try {
      const res = isEdit
        ? await fetch(`/api/me/copies/${copyId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ conditionCode: condition }),
          })
        : await fetch("/api/me/copies", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tcgdexCardId: cardId,
              status: "owned",
              conditionCode: condition,
              ...(valuation
                ? {
                    valuation: {
                      valueUsd: valuation.value_usd,
                      summary: valuation.summary,
                      sources: valuation.sources,
                      disclaimerKey: "agent.disclaimer.valuation" as const,
                    },
                  }
                : {}),
            }),
          });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          message_key?: string;
        };
        setErrorKey(body.message_key ?? "error.generic");
        return;
      }
      if (isEdit) {
        router.push("/binder");
        return;
      }
      setSuccess(true);
    } catch {
      setErrorKey("error.generic");
    } finally {
      setSaving(false);
    }
  }

  async function onRemoveOwned() {
    if (!copyId) return;
    if (!window.confirm(t("own.removeConfirm"))) return;
    setSaving(true);
    setErrorKey(null);
    try {
      const res = await fetch(`/api/me/copies/${copyId}`, { method: "DELETE" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          message_key?: string;
        };
        setErrorKey(body.message_key ?? "error.generic");
        return;
      }
      router.push("/binder");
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
  const valueDisplay =
    valuation != null ? formatUsd(valuation.value_usd) : null;

  return (
    <div className="own-edit-root" data-testid="own-edit">
      <article
        className="card-panel card-panel--edit"
        role="dialog"
        aria-modal="true"
        aria-labelledby="own-title"
      >
        <header className="card-panel-head">
          <h1 id="own-title" className="own-title" data-testid="card-title">
            {t(isEdit ? "own.titleEdit" : "own.title", { name: displayName })}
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
              {displayDescription && displayDescription !== "—" ? (
                <p className="card-panel-flavor" data-testid="own-flavor">
                  {displayDescription}
                </p>
              ) : null}
              {translating ? (
                <p
                  className="card-translate-status"
                  data-testid="card-translating"
                  role="status"
                >
                  {t("card.translating")}
                </p>
              ) : null}
              {translateFailed ? (
                <p
                  className="card-translate-status"
                  data-testid="card-translate-error"
                  role="alert"
                >
                  {t("error.agent.translate_failed")}
                </p>
              ) : null}
              <ul className="card-panel-facts">
                <li>
                  <span className="k">{t("card.set")}</span>{" "}
                  <span className="v">{displaySetName}</span>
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
                      onClick={() => onSelectCondition(code)}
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

            <div
              className="card-panel-valuation"
              role="status"
              id="valuation-status"
              data-testid="own-valuation-status"
              aria-busy={valuating}
            >
              <p className="card-panel-valuation-text">
                {!condition ? (
                  <strong>{t("own.valuation.prompt")}</strong>
                ) : valuating ? (
                  <>
                    <strong>
                      {softWait
                        ? t("own.valuation.stillWorking")
                        : t("own.valuation.working")}
                    </strong>
                    <span> · {t("agent.disclaimer.valuation")}</span>
                  </>
                ) : valuation && valueDisplay ? (
                  <>
                    <strong data-testid="own-valuation-value">
                      {t("own.valuation.result", { amount: valueDisplay })}
                    </strong>
                    <span> · {t("agent.disclaimer.valuation")}</span>
                    {valuation.summary ? (
                      <span className="card-panel-valuation-summary">
                        {valuation.summary}
                      </span>
                    ) : null}
                  </>
                ) : valuateErrorKey ? (
                  <>
                    <strong>{t("own.valuation.failed")}</strong>
                    <span>
                      {" "}
                      · {t(valuateErrorKey as "error.agent.valuate_failed")}
                    </span>
                    <span> · {t("own.valuation.saveWithout")}</span>
                  </>
                ) : (
                  <strong>{t("own.valuation.prompt")}</strong>
                )}
              </p>
              {valuating ? (
                <div
                  className="card-panel-valuation-progress"
                  data-testid="own-valuation-progress"
                  aria-hidden="true"
                >
                  <div className="card-panel-valuation-progress-bar" />
                </div>
              ) : null}
            </div>
            {valuateErrorKey && condition && !valuating ? (
              <button
                type="button"
                className="btn btn-secondary"
                data-testid="own-valuate-retry"
                disabled={retryUsed}
                onClick={onRetryValuate}
              >
                {t("own.valuation.retry")}
              </button>
            ) : null}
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
            disabled={!condition || saving || (!isEdit && valuating)}
            onClick={() => void onSave()}
          >
            {saving
              ? t("own.saving")
              : isEdit
                ? t("own.saveChanges")
                : t("own.save")}
          </button>
          {isEdit && copyId ? (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                data-testid="own-no-longer"
                onClick={() =>
                  router.push(
                    `/cards/${encodeURIComponent(cardId)}/previous?fromOwned=${encodeURIComponent(copyId)}`,
                  )
                }
              >
                {t("own.noLongerOwned")}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                data-testid="own-remove"
                onClick={() => void onRemoveOwned()}
              >
                {t("own.remove")}
              </button>
            </>
          ) : null}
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
