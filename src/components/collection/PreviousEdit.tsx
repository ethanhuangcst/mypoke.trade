"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import {
  LEAVE_REASON_CODES,
  type LeaveReasonCode,
} from "@/lib/collection/leave-reasons";
import {
  resolveBrowseReturnPath,
  stashLastListUrl,
} from "@/lib/auth/last-list-url";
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

type CopyPayload = {
  id: string;
  tcgdexCardId: string;
  leaveReasonCode: LeaveReasonCode | null;
  leaveNote: string | null;
  card: {
    name: string;
    description?: string | null;
    localId: string;
    setName: string | null;
    imageUrl: string | null;
    rarity: string | null;
    priceUsd: number | null;
    printLanguage: string;
  } | null;
};

type Props =
  | { mode: "create"; cardId: string; ownedCopyId?: string }
  | { mode: "view"; copyId: string };

export function PreviousEdit(props: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [reason, setReason] = useState<LeaveReasonCode | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [wantPending, setWantPending] = useState(false);

  const createCardId = props.mode === "create" ? props.cardId : null;
  const copyId = props.mode === "view" ? props.copyId : null;
  const ownedCopyId =
    props.mode === "create" ? props.ownedCopyId : undefined;

  const cardQuery = useQuery({
    queryKey: ["card", createCardId],
    queryFn: () => fetchCard(createCardId!),
    enabled: Boolean(createCardId),
  });

  const copyQuery = useQuery({
    queryKey: ["copy", copyId],
    queryFn: async () => {
      const res = await fetch(`/api/me/copies/${copyId}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          message_key?: string;
        };
        const err = new Error(body.message_key ?? "error.not_found") as Error & {
          messageKey?: string;
        };
        err.messageKey = body.message_key;
        throw err;
      }
      const body = (await res.json()) as { copy: CopyPayload };
      return body.copy;
    },
    enabled: Boolean(copyId),
  });

  const translateCardId =
    props.mode === "create"
      ? props.cardId
      : (copyQuery.data?.tcgdexCardId ?? null);

  const translateCard = (() => {
    if (props.mode === "create" && cardQuery.data) {
      return {
        name: cardQuery.data.name,
        description: cardQuery.data.description,
        setName: cardQuery.data.setName,
        printLanguage: cardQuery.data.printLanguage,
      };
    }
    const c = copyQuery.data?.card;
    if (!c) return null;
    return {
      name: c.name,
      description: c.description,
      setName: c.setName,
      printLanguage: c.printLanguage,
    };
  })();

  const {
    displayName,
    displayDescription,
    displaySetName,
    translating,
    translateFailed,
  } = useCardTranslation(translateCardId, translateCard);

  // Hydrate editable fields once the owned/previous copy payload arrives.
  useEffect(() => {
    if (props.mode !== "view" || !copyQuery.data) return;
    /* eslint-disable react-hooks/set-state-in-effect -- form hydrate from query */
    if (copyQuery.data.leaveReasonCode) {
      setReason(copyQuery.data.leaveReasonCode);
    }
    setNote(copyQuery.data.leaveNote ?? "");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [props.mode, copyQuery.data]);

  useEffect(() => {
    if (props.mode === "create" && ownedCopyId) {
      stashLastListUrl("/binder");
    }
  }, [props.mode, ownedCopyId]);

  const dismiss = useCallback(() => {
    if (success) return;
    if (props.mode === "view") {
      router.push("/binder?tab=previous");
      return;
    }
    const fallback = ownedCopyId ? "/binder" : "/catalog";
    router.push(resolveBrowseReturnPath(fallback) as "/catalog");
  }, [router, success, props.mode, ownedCopyId]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") dismiss();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dismiss]);

  async function onSaveCreate() {
    if (!reason || saving || !createCardId) return;
    if (reason === "other" && !note.trim()) {
      setErrorKey("previous.error.noteRequired");
      return;
    }
    setSaving(true);
    setErrorKey(null);
    try {
      const res = ownedCopyId
        ? await fetch(`/api/me/copies/${ownedCopyId}/no-longer-owned`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              leaveReasonCode: reason,
              leaveNote: note.trim() || null,
            }),
          })
        : await fetch("/api/me/copies", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tcgdexCardId: createCardId,
              status: "previously_owned",
              leaveReasonCode: reason,
              leaveNote: note.trim() || null,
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

  async function onSaveView() {
    if (!reason || saving || !copyId) return;
    if (reason === "other" && !note.trim()) {
      setErrorKey("previous.error.noteRequired");
      return;
    }
    setSaving(true);
    setErrorKey(null);
    try {
      const res = await fetch(`/api/me/copies/${copyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leaveReasonCode: reason,
          leaveNote: note.trim() || null,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          message_key?: string;
        };
        setErrorKey(body.message_key ?? "error.generic");
        return;
      }
      await copyQuery.refetch();
    } catch {
      setErrorKey("error.generic");
    } finally {
      setSaving(false);
    }
  }

  async function onWantAgain(tcgdexCardId: string) {
    if (wantPending) return;
    setWantPending(true);
    setErrorKey(null);
    try {
      const res = await fetch("/api/me/copies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tcgdexCardId, status: "wanted" }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          message_key?: string;
        };
        setErrorKey(body.message_key ?? "error.generic");
        return;
      }
      router.push("/want");
    } catch {
      setErrorKey("error.generic");
    } finally {
      setWantPending(false);
    }
  }

  async function onRemove() {
    if (!copyId) return;
    if (!window.confirm(t("previous.removeConfirm"))) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/me/copies/${copyId}`, { method: "DELETE" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          message_key?: string;
        };
        setErrorKey(body.message_key ?? "error.generic");
        return;
      }
      router.push("/binder?tab=previous");
    } catch {
      setErrorKey("error.generic");
    } finally {
      setSaving(false);
    }
  }

  const loading =
    props.mode === "create" ? cardQuery.isLoading : copyQuery.isLoading;
  const errored =
    props.mode === "create"
      ? cardQuery.isError || !cardQuery.data
      : copyQuery.isError || !copyQuery.data;

  if (loading) {
    return (
      <p className="loading-state" data-testid="previous-loading">
        {t("catalog.loading")}
      </p>
    );
  }

  if (errored) {
    const key =
      props.mode === "create"
        ? ((cardQuery.error as { messageKey?: string } | null)?.messageKey ??
          "card.error")
        : ((copyQuery.error as { messageKey?: string } | null)?.messageKey ??
          "error.not_found");
    return (
      <div className="error-state" data-testid="previous-error">
        <p>{t(key as "card.error")}</p>
        <button type="button" className="btn btn-secondary" onClick={dismiss}>
          {t("card.close")}
        </button>
      </div>
    );
  }

  const cardId =
    props.mode === "create"
      ? props.cardId
      : copyQuery.data!.tcgdexCardId;
  const imageUrl =
    props.mode === "create"
      ? cardQuery.data!.imageUrl
      : copyQuery.data!.card?.imageUrl;
  const localId =
    props.mode === "create"
      ? cardQuery.data!.localId
      : (copyQuery.data!.card?.localId ?? "—");
  const rarity =
    props.mode === "create"
      ? cardQuery.data!.rarity
      : copyQuery.data!.card?.rarity;
  const printLanguage =
    props.mode === "create"
      ? cardQuery.data!.printLanguage
      : (copyQuery.data!.card?.printLanguage ?? "en");
  const priceUsd =
    props.mode === "create"
      ? cardQuery.data!.priceUsd
      : copyQuery.data!.card?.priceUsd;
  const price = formatUsd(priceUsd ?? null);
  const cardHref = `/cards/${encodeURIComponent(cardId)}`;
  const isCreate = props.mode === "create";

  return (
    <div className="own-edit-root" data-testid="previous-edit">
      <article
        className="card-panel card-panel--edit card-panel--previous"
        role="dialog"
        aria-modal="true"
        aria-labelledby="previous-title"
      >
        <header className="card-panel-head">
          <h1
            id="previous-title"
            className="own-title"
            data-testid="card-title"
          >
            {t(isCreate ? "previous.titleCreate" : "previous.titleView", {
              name: displayName,
            })}
          </h1>
        </header>
        <button
          type="button"
          className="modal-close"
          data-testid="previous-close"
          aria-label={t("card.close")}
          onClick={dismiss}
        >
          ×
        </button>

        <div className="card-panel-body">
          <div className="card-panel-info-row">
            <aside className="card-panel-left">
              <figure className="card-panel-photo" data-photo-state="official">
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={imageUrl} alt="" />
                ) : (
                  <div className="card-art" />
                )}
                <span className="card-panel-badge card-panel-badge--history">
                  {t("previous.historyBadge")}
                </span>
              </figure>
            </aside>
            <section className="card-panel-info" aria-label={t("card.info")}>
              {displayDescription && displayDescription !== "—" ? (
                <p className="card-panel-flavor">{displayDescription}</p>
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
                  <span className="v">{localId}</span>
                </li>
                <li>
                  <span className="k">{t("card.printLang")}</span>{" "}
                  <span>
                    {printLanguage === "zh-tw"
                      ? t("card.printZhTw")
                      : printLanguage === "ja"
                        ? t("card.printJa")
                        : t("card.printEn")}
                  </span>
                </li>
                <li>
                  <span className="k">{t("card.rarity")}</span>{" "}
                  <span>{rarity ?? "—"}</span>
                </li>
                <li>
                  <span className="k">{t("card.market")}</span>{" "}
                  <span className="v">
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
              className="card-panel-reasons"
              aria-labelledby="reason-title"
              data-testid="previous-reasons"
            >
              <h4 id="reason-title">{t("previous.reasonTitle")}</h4>
              <div
                className="reason-row"
                role="radiogroup"
                aria-labelledby="reason-title"
              >
                {LEAVE_REASON_CODES.map((code) => (
                  <label
                    key={code}
                    className="reason-chip"
                    data-testid={`previous-reason-${code}`}
                  >
                    <input
                      type="radio"
                      name="leave-reason"
                      checked={reason === code}
                      onChange={() => {
                        setReason(code);
                        setErrorKey(null);
                      }}
                    />
                    {t(`previous.reason.${code}`)}
                  </label>
                ))}
                <input
                  type="text"
                  className="reason-other-inline"
                  data-testid="previous-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t("previous.notePlaceholder")}
                  aria-label={t("previous.noteLabel")}
                  disabled={reason !== "other"}
                  maxLength={120}
                />
              </div>
            </section>
          </div>
        </div>

        {errorKey ? (
          <p className="field-error" role="alert" data-testid="previous-error-msg">
            {t(errorKey as "previous.error.alreadyExists")}
          </p>
        ) : null}

        <footer
          className={`card-panel-actions card-panel-actions--edit${isCreate ? " card-panel-actions--create" : " card-panel-actions--previous"}`}
        >
          {isCreate ? (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                data-testid="previous-cancel"
                onClick={dismiss}
              >
                {t("previous.cancel")}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                data-testid="previous-save"
                disabled={!reason || saving}
                onClick={() => void onSaveCreate()}
              >
                {saving ? t("previous.saving") : t("previous.save")}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-primary"
                data-testid="previous-save"
                disabled={!reason || saving}
                onClick={() => void onSaveView()}
              >
                {saving ? t("previous.saving") : t("previous.save")}
              </button>
              <button
                type="button"
                className="btn btn-owned"
                data-testid="previous-reown"
                onClick={() =>
                  router.push(`/cards/${encodeURIComponent(cardId)}/own`)
                }
              >
                {t("previous.reOwn")}
              </button>
              <button
                type="button"
                className="btn btn-wish"
                data-testid="previous-want-again"
                disabled={wantPending}
                onClick={() => void onWantAgain(cardId)}
              >
                {t("previous.wantAgain")}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                data-testid="previous-remove"
                onClick={() => void onRemove()}
              >
                {t("previous.remove")}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                data-testid="previous-close-btn"
                onClick={dismiss}
              >
                {t("previous.cancel")}
              </button>
            </>
          )}
        </footer>
      </article>

      <SuccessOverlay
        cardHref={cardHref}
        open={success}
        variant="previous"
        onReturnToCard={() => setSuccess(false)}
      />
    </div>
  );
}
