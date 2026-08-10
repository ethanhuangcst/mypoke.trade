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
import { ImageLightbox } from "@/components/catalog/ImageLightbox";
import { CatalogPriceSlot } from "@/components/catalog/CatalogPriceSlot";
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

type InitialValuation = {
  valueUsd: number;
  summary: string;
  sources: unknown;
};

type Props = {
  cardId: string;
  /** When set, edit existing owned copy (BIND-002). */
  copyId?: string;
  initialCondition?: ConditionCode;
  initialCustomImageUrl?: string | null;
  /** Persisted AI condition valuation (hydrate on reopen; no silent re-run). */
  initialValuation?: InitialValuation;
};

type SuggestResult = {
  condition_code: ConditionCode;
  rationale?: string | null;
};

const SOFT_WAIT_MS = 10_000;

export function OwnEdit({
  cardId,
  copyId,
  initialCondition,
  initialCustomImageUrl,
  initialValuation,
}: Props) {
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
  const [valuation, setValuation] = useState<ValuationOk | null>(() =>
    initialValuation
      ? {
          ok: true,
          value_usd: initialValuation.valueUsd,
          currency: "USD",
          summary: initialValuation.summary,
          sources: initialValuation.sources,
          disclaimer_key: "agent.disclaimer.valuation",
        }
      : null,
  );
  const [valuating, setValuating] = useState(false);
  const [softWait, setSoftWait] = useState(false);
  const [valuateErrorKey, setValuateErrorKey] = useState<string | null>(null);
  const [retryUsed, setRetryUsed] = useState(false);
  const requestSeq = useRef(0);

  const [customImageUrl, setCustomImageUrl] = useState<string | null>(
    initialCustomImageUrl ?? null,
  );
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState(false);
  const [aiSuggested, setAiSuggested] = useState(false);
  const [aiResuggestNotice, setAiResuggestNotice] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const suggestSeq = useRef(0);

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
      if (lightboxOpen) return;
      if (success) return;
      dismissToBrowse();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dismissToBrowse, lightboxOpen, success]);

  const runValuate = useCallback(
    async (code: ConditionCode, imageRef?: string | null) => {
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
            ...(imageRef ? { imageRef } : {}),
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

  const runSuggestCondition = useCallback(
    async (file: File, isReplace: boolean, imageRefForValuate?: string | null) => {
      const seq = ++suggestSeq.current;
      setSuggesting(true);
      setSuggestError(false);
      if (isReplace) setAiResuggestNotice(false);
      try {
        const form = new FormData();
        form.append("image", file);
        form.append("locale", locale);
        const res = await fetch("/api/agent/suggest-condition", {
          method: "POST",
          body: form,
        });
        if (suggestSeq.current !== seq) return;
        if (!res.ok) {
          setSuggestError(true);
          return;
        }
        const body = (await res.json()) as SuggestResult & { ok: boolean };
        if (!body.ok || !body.condition_code) {
          setSuggestError(true);
          return;
        }
        setCondition(body.condition_code);
        setAiSuggested(true);
        setRetryUsed(false);
        if (isReplace) setAiResuggestNotice(true);
        void runValuate(body.condition_code, imageRefForValuate);
      } catch {
        if (suggestSeq.current !== seq) return;
        setSuggestError(true);
      } finally {
        if (suggestSeq.current === seq) setSuggesting(false);
      }
    },
    [locale, runValuate],
  );

  async function onUploadPhoto(file: File) {
    setUploading(true);
    setUploadError(false);
    const isReplace = customImageUrl != null;
    try {
      const form = new FormData();
      form.append("image", file);
      const res = await fetch("/api/me/copies/upload-image", {
        method: "POST",
        body: form,
      });
      if (!res.ok) {
        setUploadError(true);
        return;
      }
      const body = (await res.json()) as { ok: boolean; url: string };
      if (!body.ok || !body.url) {
        setUploadError(true);
        return;
      }
      setCustomImageUrl(body.url);
      void runSuggestCondition(file, isReplace, body.url);
    } catch {
      setUploadError(true);
    } finally {
      setUploading(false);
    }
  }

  function onRestoreOfficial() {
    setCustomImageUrl(null);
    setAiSuggested(false);
    setAiResuggestNotice(false);
    setSuggestError(false);
    // Keep the user's current condition; do not auto-change grade.
  }

  function onSelectCondition(code: ConditionCode) {
    setCondition(code);
    setRetryUsed(false);
    setAiResuggestNotice(false);
    void runValuate(code, customImageUrl);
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
            body: JSON.stringify({
              conditionCode: condition,
              customImageUrl,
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
          })
        : await fetch("/api/me/copies", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tcgdexCardId: cardId,
              status: "owned",
              conditionCode: condition,
              customImageUrl,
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
  const cardHref = `/cards/${encodeURIComponent(cardId)}`;
  const valueDisplay =
    valuation != null ? formatUsd(valuation.value_usd) : null;
  const photoSrc = customImageUrl ?? card.imageUrl ?? null;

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
              <figure
                className="card-panel-photo"
                data-photo-state={customImageUrl ? "custom" : "official"}
                data-testid="own-photo"
              >
                {photoSrc ? (
                  <button
                    type="button"
                    className="card-panel-photo__zoom"
                    data-testid="own-photo-trigger"
                    aria-label={t("card.viewLargeImage")}
                    onClick={() => setLightboxOpen(true)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoSrc} alt="" />
                  </button>
                ) : (
                  <div className="card-art" />
                )}
                <span className="card-panel-badge card-panel-badge--official">
                  {t("own.officialBadge")}
                </span>
                {customImageUrl ? (
                  <span className="card-panel-badge card-panel-badge--custom">
                    {t("own.customBadge")}
                  </span>
                ) : null}
              </figure>
              <div className="card-panel-links">
                <label>
                  {t("own.uploadPhoto")}
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    data-testid="own-photo-input"
                    disabled={uploading || suggesting}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void onUploadPhoto(f);
                      e.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  data-testid="own-photo-restore"
                  disabled={!customImageUrl || uploading || suggesting}
                  onClick={onRestoreOfficial}
                >
                  {t("own.restoreOfficial")}
                </button>
              </div>
              {uploading ? (
                <p
                  className="card-panel-upload-status"
                  data-testid="own-photo-uploading"
                  role="status"
                >
                  {t("own.condSuggesting")}
                </p>
              ) : null}
              {uploadError ? (
                <p
                  className="field-error"
                  data-testid="own-photo-error"
                  role="alert"
                >
                  {t("own.uploadFailed")}
                </p>
              ) : null}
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
              <ul
                className="card-panel-facts"
                data-testid="own-price-ledger"
              >
                <li>
                  <span className="k">{t("card.set")}</span>
                  <span className="v">{displaySetName}</span>
                </li>
                <li>
                  <span className="k">{t("card.number")}</span>
                  <span className="v">{card.localId}</span>
                </li>
                <li>
                  <span className="k">{t("card.printLang")}</span>
                  <span className="v">
                    {card.printLanguage === "zh-tw"
                      ? t("card.printZhTw")
                      : card.printLanguage === "ja"
                        ? t("card.printJa")
                        : t("card.printEn")}
                  </span>
                </li>
                <li>
                  <span className="k">{t("card.rarity")}</span>
                  <span className="v">{card.rarity ?? "—"}</span>
                </li>
                <li>
                  <span className="k">{t("own.newCardPrice")}</span>
                  <span className="v">
                    <CatalogPriceSlot
                      cardId={cardId}
                      priceUsd={card.priceUsd}
                      priceSource={card.priceSource}
                      sourceStyle="mark"
                      testIdPrice="own-price"
                      testIdSource="own-price-source"
                    />
                  </span>
                </li>
                <li>
                  <span className="k">{t("own.conditionAiValue")}</span>
                  <span
                    className={`v${valueDisplay ? "" : " is-empty"}`}
                    data-testid="own-valuation-value"
                    title={valuation?.summary || undefined}
                  >
                    <span className="card-panel-price-amount">
                      {valueDisplay
                        ? t("catalog.price", { amount: valueDisplay })
                        : t("own.valuation.empty")}
                    </span>
                    {valueDisplay ? (
                      <span
                        className="card-panel-price-ai-mark"
                        title={t("agent.disclaimer.valuation")}
                        aria-label={t("agent.disclaimer.valuation")}
                      >
                        AI
                      </span>
                    ) : null}
                  </span>
                </li>
              </ul>
            </section>
          </div>

          <hr className="card-panel-split" />

          {customImageUrl ? (
            <div
              className="own-ai-notice"
              role="status"
              aria-live="polite"
              data-testid="own-ai-notice"
            >
              {suggesting ? (
                <p>
                  <strong>{t("own.aiNoticeUploaded")}</strong>
                  <span className="own-ai-notice-sub">
                    {t("own.condSuggesting")}
                  </span>
                </p>
              ) : suggestError ? (
                <p>
                  <strong>{t("own.aiNoticeUploaded")}</strong>
                  <span className="own-ai-notice-sub">
                    {t("own.aiNoticeSub")}
                  </span>
                </p>
              ) : (
                <p>
                  <strong>{t("own.aiNotice")}</strong>
                  <span className="own-ai-notice-sub">
                    {t("own.aiNoticeSub")}
                  </span>
                </p>
              )}
              {aiResuggestNotice ? (
                <p
                  className="own-ai-resuggest"
                  data-testid="own-ai-resuggest"
                  role="status"
                >
                  {t("own.aiResuggest")}
                </p>
              ) : null}
            </div>
          ) : null}
          {suggestError ? (
            <p
              className="field-error own-suggest-error"
              data-testid="own-suggest-error"
              role="alert"
            >
              {t("own.condSuggestFailed")}
            </p>
          ) : null}

          <div className="card-panel-edit-row">
            {valuating || valuateErrorKey ? (
              <div
                className="card-panel-valuation is-transient"
                role="status"
                id="valuation-status"
                data-testid="own-valuation-status"
                aria-busy={valuating}
              >
                <p className="card-panel-valuation-text">
                  {valuating ? (
                    <strong>
                      {softWait
                        ? t("own.valuation.stillWorking")
                        : t("own.valuation.working")}
                    </strong>
                  ) : (
                    <>
                      <strong>{t("own.valuation.failed")}</strong>
                      <span>
                        {" "}
                        · {t(valuateErrorKey as "error.agent.valuate_failed")}
                      </span>
                      <span> · {t("own.valuation.saveWithout")}</span>
                    </>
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
            ) : null}
            {valuateErrorKey && condition && !valuating ? (
              <button
                type="button"
                className="btn-link"
                data-testid="own-valuate-retry"
                disabled={retryUsed}
                onClick={onRetryValuate}
              >
                {t("own.valuation.retry")}
              </button>
            ) : null}
            <section
              className="card-panel-conditions"
              aria-labelledby="cond-title"
            >
              <div className="own-cond-head">
                <h2 id="cond-title">{t("own.conditionTitle")}</h2>
                {aiSuggested ? (
                  <span className="own-ai-badge" data-testid="own-ai-badge">
                    {t("own.aiBadge")}
                  </span>
                ) : null}
              </div>
              {suggesting ? (
                <p
                  className="own-cond-loading"
                  data-testid="own-cond-loading"
                  role="status"
                >
                  {t("own.condSuggesting")}
                </p>
              ) : null}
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
          </div>
        </div>

        {errorKey ? (
          <p className="field-error" data-testid="own-error-msg" role="alert">
            {t(errorKey as "error.generic")}
          </p>
        ) : null}

        <footer
          className={`card-panel-actions card-panel-actions--edit${isEdit ? "" : " card-panel-actions--create"}`}
        >
          <button
            type="button"
            className="btn btn-primary"
            data-testid="own-save"
            disabled={!condition || saving || valuating}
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
                className="btn btn-history"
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
                className="btn btn-danger"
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

      {photoSrc ? (
        <ImageLightbox
          src={photoSrc}
          alt={displayName}
          open={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
        />
      ) : null}

      <SuccessOverlay
        cardHref={cardHref}
        open={success}
        onReturnToCard={() => setSuccess(false)}
      />
    </div>
  );
}
