"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { CatalogFilters } from "@/lib/catalog/filters";
import {
  clearImageRecognizeSession,
  filtersFromClues,
  loadImageRecognizeSession,
  queryFromClues,
  saveImageRecognizeSession,
  type ImageRecognizeClues,
} from "@/lib/catalog/image-recognize-session";
import { ImageLightbox } from "./ImageLightbox";

export type ImageRecognizeApply = {
  query: string;
  filters: Pick<CatalogFilters, "set" | "rarity" | "printLang">;
};

type Props = {
  /** Prefill search + filters after successful recognition (parent should auto-run search). */
  onRecognized?: (payload: ImageRecognizeApply) => void;
  /** New upload started (loading): parent clears prior query, filters, and results. */
  onRecognizeStart?: () => void;
  /** Close ×: parent clears query, filters, and results. */
  onDismissed?: () => void;
  /** True when the parent has already run a text search for the prefilled query. */
  textSearchActive?: boolean;
  /** Restore panel from sessionStorage on mount (e.g. catalog → search). */
  restoreSession?: boolean;
};

type Phase = "idle" | "loading" | "soft" | "ready" | "empty" | "error";

function printLabel(
  t: ReturnType<typeof useTranslations<"search">>,
  lang?: string,
): string {
  if (lang === "ja") return t("aiPrintJa");
  if (lang === "zh-tw") return t("aiPrintZhTw");
  if (lang === "en") return t("aiPrintEn");
  if (lang === "fr") return t("aiPrintFr");
  if (lang === "it") return t("aiPrintIt");
  if (lang === "de") return t("aiPrintDe");
  if (lang === "es") return t("aiPrintEs");
  if (lang === "pt") return t("aiPrintPt");
  return t("aiUnknown");
}

function bilingual(original?: string, translated?: string): string | null {
  const o = original?.trim();
  if (!o) return null;
  const tr = translated?.trim();
  if (!tr || tr === o) return o;
  return `${o}/${tr}`;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("read failed"));
    };
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

/**
 * Upload control for `.search-row` plus the AI recognize panel (prototype 18).
 */
export function ImageSearchUpload({
  onRecognized,
  onRecognizeStart,
  onDismissed,
  textSearchActive = false,
  restoreSession = true,
}: Props) {
  const t = useTranslations("search");
  const tError = useTranslations();
  const locale = useLocale();
  const inputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [messageKey, setMessageKey] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [clues, setClues] = useState<ImageRecognizeClues | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!restoreSession) return;
    const saved = loadImageRecognizeSession();
    if (!saved) return;
    /* eslint-disable react-hooks/set-state-in-effect -- restore recognize session */
    setPreviewUrl(saved.previewUrl);
    setClues(saved.clues);
    setPhase("ready");
    /* eslint-enable react-hooks/set-state-in-effect */
    onRecognized?.({
      query: saved.query || queryFromClues(saved.clues),
      filters: filtersFromClues(saved.clues),
    });
    // Intentionally once on mount / session restore
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restoreSession]);

  useEffect(() => {
    if (phase !== "loading") return;
    const timer = window.setTimeout(() => setPhase("soft"), 10_000);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  async function onFile(file: File | undefined) {
    if (!file) return;
    clearImageRecognizeSession();
    setPhase("loading");
    setMessageKey(null);
    setClues(null);
    setLightboxOpen(false);
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    const localPreview = URL.createObjectURL(file);
    objectUrlRef.current = localPreview;
    setPreviewUrl(localPreview);
    // Drop prior card's query/results immediately (ADR-014).
    onRecognizeStart?.();

    try {
      const body = new FormData();
      body.set("image", file);
      body.set("locale", locale);
      const res = await fetch("/api/search/image", {
        method: "POST",
        body,
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        clues?: ImageRecognizeClues;
        empty?: boolean;
        message_key?: string;
      } | null;

      if (!res.ok || !json) {
        setPhase("error");
        setMessageKey(json?.message_key ?? "error.agent.image_search_failed");
        return;
      }

      const nextClues = json.clues ?? { confidence: 0 };
      const query = queryFromClues(nextClues);
      if (!query) {
        setClues(nextClues);
        setPhase("empty");
        return;
      }

      let persistPreview = localPreview;
      try {
        persistPreview = await fileToDataUrl(file);
      } catch {
        /* keep blob URL for this page only */
      }

      setClues(nextClues);
      setPreviewUrl(persistPreview);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      setPhase("ready");
      const apply: ImageRecognizeApply = {
        query,
        filters: filtersFromClues(nextClues),
      };
      saveImageRecognizeSession({
        previewUrl: persistPreview,
        clues: nextClues,
        query,
      });
      onRecognized?.(apply);
    } catch {
      setPhase("error");
      setMessageKey("error.agent.image_search_failed");
    }
  }

  function dismissPanel() {
    setPhase("idle");
    setClues(null);
    setPreviewUrl(null);
    setMessageKey(null);
    setLightboxOpen(false);
    clearImageRecognizeSession();
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    onDismissed?.();
  }

  const showPanel = phase !== "idle";
  /** Card name: print-language original only (no UI translation). */
  const nameLine = clues?.name?.trim() || null;
  const abilityLine = bilingual(
    clues?.ability?.original,
    clues?.ability?.translated,
  );
  const attackLine = (() => {
    const base = bilingual(clues?.attack?.original, clues?.attack?.translated);
    if (!base) return null;
    const dmg = clues?.attack?.damage?.trim();
    return dmg ? `${base} · ${dmg}` : base;
  })();

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        data-testid="upload-search-input"
        onChange={(e) => {
          const file = e.target.files?.[0];
          void onFile(file);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        className="btn btn-secondary"
        data-testid="upload-search"
        aria-label={t("uploadFind")}
        onClick={() => inputRef.current?.click()}
        disabled={phase === "loading" || phase === "soft"}
      >
        {t("uploadFind")}
      </button>

      {showPanel ? (
        <div className="image-search-panel" data-testid="image-search">
          {(phase === "loading" || phase === "soft") && (
            <div
              className="ai-recognize ai-recognize--loading"
              data-testid="image-search-loading"
              role="status"
              aria-live="polite"
              aria-busy="true"
            >
              <div className="ai-recognize__head ai-recognize__head--loading">
                <span className="ai-recognize__badge">
                  <span className="ai-recognize__badge-dot" aria-hidden="true" />
                  {t("aiBadge")}
                </span>
              </div>
              {previewUrl ? (
                <div
                  className="ai-recognize__scan"
                  data-testid="image-search-scan"
                  aria-hidden="true"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="" width={112} height={156} />
                  <span className="ai-recognize__scan-beam" />
                </div>
              ) : (
                <div
                  className="ai-recognize__scan ai-recognize__scan--empty"
                  data-testid="image-search-scan"
                  aria-hidden="true"
                >
                  <span className="ai-recognize__scan-beam" />
                </div>
              )}
              <p className="ai-recognize__loading-label">{t("imageLoading")}</p>
              <div
                className="ai-recognize__progress"
                role="progressbar"
                aria-label={t("imageLoading")}
                data-testid="image-search-progress"
              >
                <div className="ai-recognize__progress-bar" aria-hidden="true" />
              </div>
              {phase === "soft" ? (
                <p className="ai-recognize__loading-soft">
                  {t("imageStillWorking")}
                </p>
              ) : null}
            </div>
          )}

          {phase === "error" && (
            <div
              className="ai-recognize ai-recognize--status"
              data-testid="image-search-error"
            >
              <button
                type="button"
                className="ai-recognize__close"
                aria-label={t("aiClose")}
                data-testid="ai-recognize-close"
                onClick={dismissPanel}
              >
                <CloseIcon />
              </button>
              <p>
                {messageKey
                  ? tError(
                      messageKey as
                        | "error.agent.image_search_failed"
                        | "error.agent.unavailable",
                    )
                  : t("imageError")}
              </p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  dismissPanel();
                  document
                    .querySelector<HTMLInputElement>(
                      '[data-testid="search-input"]',
                    )
                    ?.focus();
                }}
              >
                {t("tryTextSearch")}
              </button>
            </div>
          )}

          {phase === "empty" && (
            <div
              className="ai-recognize ai-recognize--status"
              data-testid="image-search-empty"
            >
              <button
                type="button"
                className="ai-recognize__close"
                aria-label={t("aiClose")}
                data-testid="ai-recognize-close"
                onClick={dismissPanel}
              >
                <CloseIcon />
              </button>
              <p>{t("imageEmpty")}</p>
              <button
                type="button"
                className="btn btn-secondary"
                data-testid="image-search-fallback-text"
                onClick={() => {
                  dismissPanel();
                  document
                    .querySelector<HTMLInputElement>(
                      '[data-testid="search-input"]',
                    )
                    ?.focus();
                }}
              >
                {t("tryTextSearch")}
              </button>
            </div>
          )}

          {phase === "ready" && clues && (
            <section
              className="ai-recognize"
              data-testid="ai-recognize"
              aria-labelledby="ai-recognize-title"
            >
              <button
                type="button"
                className="ai-recognize__close"
                aria-label={t("aiClose")}
                data-testid="ai-recognize-close"
                onClick={dismissPanel}
              >
                <CloseIcon />
              </button>

              <div className="ai-recognize__head">
                <span className="ai-recognize__badge">
                  <span className="ai-recognize__badge-dot" aria-hidden="true" />
                  {t("aiBadge")}
                </span>
                <h2 className="ai-recognize__title" id="ai-recognize-title">
                  {t("aiTitle")}
                </h2>
              </div>

              <div className="ai-recognize__body">
                {previewUrl ? (
                  <button
                    type="button"
                    className="ai-recognize__thumb"
                    data-testid="ai-recognize-thumb"
                    aria-label={t("aiThumbLabel")}
                    onClick={() => setLightboxOpen(true)}
                  >
                    <span className="ai-recognize__thumb-frame">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={previewUrl} alt="" width={128} height={180} />
                      <span className="ai-recognize__zoom" aria-hidden="true">
                        <ZoomIcon />
                      </span>
                    </span>
                    <span className="ai-recognize__thumb-caption">
                      {t("aiThumbCaption")}
                    </span>
                  </button>
                ) : (
                  <div className="ai-recognize__thumb" aria-hidden="true" />
                )}

                <ul
                  className="ai-recognize__facts"
                  data-testid="ai-recognize-facts"
                >
                  <li>
                    <span className="k">{t("aiFieldName")}</span>
                    <span className="v v--name">
                      {nameLine ?? t("aiUnknown")}
                    </span>
                  </li>
                  <li>
                    <span className="k">{t("aiFieldNumber")}</span>
                    <span className="v v--data">
                      {clues.localId?.trim() || t("aiUnknown")}
                    </span>
                  </li>
                  <li>
                    <span className="k">{t("aiFieldSet")}</span>
                    <span className="v">
                      {clues.setHint?.trim() || t("aiUnknown")}
                    </span>
                  </li>
                  <li>
                    <span className="k">{t("aiFieldRarity")}</span>
                    <span className="v">
                      {clues.rarityHint?.trim() || t("aiUnknown")}
                    </span>
                  </li>
                  <li>
                    <span className="k">{t("aiFieldPrint")}</span>
                    <span className="v">
                      {printLabel(t, clues.printLanguage)}
                    </span>
                  </li>
                  {abilityLine ? (
                    <li>
                      <span className="k">{t("aiFieldAbility")}</span>
                      <span className="v">{abilityLine}</span>
                    </li>
                  ) : null}
                  {attackLine ? (
                    <li>
                      <span className="k">{t("aiFieldAttack")}</span>
                      <span className="v">{attackLine}</span>
                    </li>
                  ) : null}
                </ul>
              </div>

              <p className="ai-recognize__hint" data-testid="ai-recognize-hint">
                {textSearchActive ? t("aiHintKept") : t("aiHintSearch")}
              </p>
            </section>
          )}
        </div>
      ) : null}

      {previewUrl && lightboxOpen ? (
        <ImageLightbox
          src={previewUrl}
          alt=""
          open={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
        />
      ) : null}
    </>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false" width={16} height={16}>
      <path
        d="M3.2 3.2a1 1 0 0 1 1.4 0L8 6.6l3.4-3.4a1 1 0 1 1 1.4 1.4L9.4 8l3.4 3.4a1 1 0 0 1-1.4 1.4L8 9.4l-3.4 3.4a1 1 0 0 1-1.4-1.4L6.6 8 3.2 4.6a1 1 0 0 1 0-1.4z"
        fill="currentColor"
      />
    </svg>
  );
}

function ZoomIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" width={12} height={12} aria-hidden="true">
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M10.5 10.5 14 14"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
