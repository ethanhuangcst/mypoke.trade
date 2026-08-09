"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { SuccessOverlay } from "@/components/collection/SuccessOverlay";
import { hashTranslateFields } from "@/lib/agent/fields-hash";
import { shouldTranslateCard } from "@/lib/agent/should-translate";
import { resolveBrowseReturnPath } from "@/lib/auth/last-list-url";
import { loginPathWithNext } from "@/lib/auth/return-url";
import type { CardDetailDto } from "@/lib/tcgdex/types";
import { formatUsd } from "@/lib/tcgdex/map";
import { ImageLightbox } from "./ImageLightbox";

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

type TranslateOk = {
  ok: true;
  fields: Record<string, string>;
};

async function fetchTranslate(input: {
  cardId: string;
  locale: string;
  fields: Record<string, string>;
}): Promise<TranslateOk> {
  const res = await fetch("/api/agent/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      cardId: input.cardId,
      fields: input.fields,
      source_locale: "en",
      target_locale: input.locale,
    }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      message_key?: string;
    };
    const err = new Error(
      body.message_key ?? "error.agent.translate_failed",
    ) as Error & { messageKey?: string };
    err.messageKey = body.message_key ?? "error.agent.translate_failed";
    throw err;
  }
  return res.json() as Promise<TranslateOk>;
}

type Props = { cardId: string };

export function OfficialCard({ cardId }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [actionNotice, setActionNotice] = useState(false);
  const [wantSuccess, setWantSuccess] = useState(false);
  const [wantErrorKey, setWantErrorKey] = useState<string | null>(null);
  const [wantPending, setWantPending] = useState(false);
  const closeLightbox = useCallback(() => setLightboxOpen(false), []);

  function requireLoginOr(run: () => void) {
    if (!user) {
      const next = `/${locale}${pathname}`;
      window.location.assign(`/${locale}${loginPathWithNext(next)}`);
      return;
    }
    run();
  }

  function onOwn() {
    requireLoginOr(() => {
      router.push(`/cards/${encodeURIComponent(cardId)}/own`);
    });
  }

  function onDeferredPrevious() {
    requireLoginOr(() => {
      setWantErrorKey(null);
      setActionNotice(true);
    });
  }

  async function onWant() {
    requireLoginOr(() => {
      void (async () => {
        if (wantPending) return;
        setWantPending(true);
        setWantErrorKey(null);
        setActionNotice(false);
        try {
          const res = await fetch("/api/me/copies", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tcgdexCardId: cardId,
              status: "wanted",
            }),
          });
          if (res.status === 409) {
            const body = (await res.json().catch(() => ({}))) as {
              message_key?: string;
            };
            setWantSuccess(false);
            setWantErrorKey(body.message_key ?? "want.error.alreadyExists");
            return;
          }
          if (!res.ok) {
            const body = (await res.json().catch(() => ({}))) as {
              message_key?: string;
            };
            setWantErrorKey(body.message_key ?? "error.generic");
            return;
          }
          setWantSuccess(true);
        } catch {
          setWantErrorKey("error.generic");
        } finally {
          setWantPending(false);
        }
      })();
    });
  }

  const dismissToBrowse = useCallback(() => {
    if (wantSuccess) return;
    router.push(resolveBrowseReturnPath("/catalog") as "/catalog");
  }, [router, wantSuccess]);

  const query = useQuery({
    queryKey: ["card", cardId],
    queryFn: () => fetchCard(cardId),
  });

  const sourceFields = (() => {
    const card = query.data;
    if (!card) return null;
    const fields: Record<string, string> = { name: card.name };
    if (card.description) fields.description = card.description;
    if (card.setName) fields.setName = card.setName;
    return fields;
  })();

  const needsTranslate =
    Boolean(query.data) &&
    Boolean(sourceFields) &&
    shouldTranslateCard(locale, query.data!.printLanguage);

  const fieldsHash = sourceFields ? hashTranslateFields(sourceFields) : "";

  const translateQuery = useQuery({
    queryKey: ["translate", cardId, locale, fieldsHash],
    queryFn: () =>
      fetchTranslate({
        cardId,
        locale,
        fields: sourceFields!,
      }),
    enabled: needsTranslate && Boolean(sourceFields),
    retry: false,
  });

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (lightboxOpen) return;
      if (wantSuccess) return;
      dismissToBrowse();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dismissToBrowse, lightboxOpen, wantSuccess]);

  if (query.isLoading) {
    return (
      <p className="loading-state" data-testid="card-loading">
        {t("catalog.loading")}
      </p>
    );
  }

  if (query.isError || !query.data) {
    const key =
      (query.error as { messageKey?: string } | null)?.messageKey ??
      "card.error";
    return (
      <div className="error-state" data-testid="card-error">
        <p>{t(key as "card.error")}</p>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={dismissToBrowse}
        >
          {t("card.close")}
        </button>
      </div>
    );
  }

  const card = query.data;
  const translated = translateQuery.data?.fields;
  const displayName = translated?.name ?? card.name;
  const displayDescription =
    translated?.description ?? card.description ?? "—";
  const displaySetName = translated?.setName ?? card.setName ?? "—";
  const translateFailed = needsTranslate && translateQuery.isError;
  const translating =
    needsTranslate && translateQuery.isFetching && !translated;
  const price = formatUsd(card.priceUsd);
  const cardHref = `/cards/${encodeURIComponent(cardId)}`;

  return (
    <article
      className="card-panel"
      data-testid="official-card"
      role="dialog"
      aria-modal="true"
      aria-labelledby="official-card-title"
    >
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button
          type="button"
          className="btn btn-secondary"
          data-testid="card-close"
          onClick={dismissToBrowse}
        >
          {t("card.close")}
        </button>
      </div>
      <div className="card-panel-grid">
        {card.imageUrl ? (
          <button
            type="button"
            className="card-art card-art--zoomable"
            data-testid="card-image-trigger"
            aria-label={t("card.viewLargeImage")}
            onClick={() => setLightboxOpen(true)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={card.imageUrl} alt="" />
          </button>
        ) : (
          <div className="card-art" />
        )}
        <div className="card-panel-right">
          <h1 id="official-card-title" data-testid="card-title">
            {displayName}
          </h1>
          <section
            className="card-panel-info"
            aria-label={t("card.info")}
          >
            <p className="card-panel-flavor" data-testid="card-description">
              {displayDescription}
            </p>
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
                role="status"
              >
                {t("error.agent.translate_failed")}
              </p>
            ) : null}
            <dl className="card-panel-facts">
              <div>
                <dt>{t("card.set")}</dt>
                <dd data-testid="card-set">{displaySetName}</dd>
              </div>
              <div>
                <dt>{t("card.number")}</dt>
                <dd data-testid="card-number">{card.localId}</dd>
              </div>
              <div>
                <dt>{t("card.rarity")}</dt>
                <dd>{card.rarity ?? "—"}</dd>
              </div>
              <div>
                <dt>{t("card.printLang")}</dt>
                <dd>
                  {card.printLanguage === "zh-tw"
                    ? t("card.printZhTw")
                    : card.printLanguage === "ja"
                      ? t("card.printJa")
                      : t("card.printEn")}
                </dd>
              </div>
              <div>
                <dt>{t("card.market")}</dt>
                <dd data-testid="card-price">
                  {price
                    ? t("catalog.price", { amount: price })
                    : t("catalog.priceUnavailable")}
                </dd>
              </div>
            </dl>
            <p className="card-panel-updated" data-testid="card-updated">
              {card.priceUpdatedAt
                ? t("card.updated", {
                    time: new Date(card.priceUpdatedAt).toLocaleString(),
                  })
                : t("card.updatedUnknown")}
            </p>
          </section>
        </div>
      </div>
      <div className="card-actions" data-testid="card-actions">
        <button
          type="button"
          className="btn btn-primary"
          data-testid="card-action-own"
          onClick={onOwn}
        >
          {t("card.action.own")}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          data-testid="card-action-previous"
          onClick={onDeferredPrevious}
        >
          {t("card.action.previous")}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          data-testid="card-action-want"
          disabled={wantPending}
          onClick={() => void onWant()}
        >
          {wantPending ? t("want.adding") : t("card.action.want")}
        </button>
      </div>
      {actionNotice ? (
        <p
          className="action-notice"
          data-testid="card-action-deferred"
          role="status"
        >
          {t("card.action.deferred")}
        </p>
      ) : null}
      {wantErrorKey ? (
        <p
          className="action-notice"
          data-testid="card-want-error"
          role="status"
        >
          {t(wantErrorKey as "want.error.alreadyExists")}
        </p>
      ) : null}
      {card.imageUrl ? (
        <ImageLightbox
          src={card.imageUrl}
          alt={card.name}
          open={lightboxOpen}
          onClose={closeLightbox}
        />
      ) : null}
      <SuccessOverlay
        cardHref={cardHref}
        open={wantSuccess}
        variant="want"
        onReturnToCard={() => setWantSuccess(false)}
      />
    </article>
  );
}
