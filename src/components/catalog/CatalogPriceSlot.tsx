"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { formatUsd } from "@/lib/tcgdex/map";

export type CatalogPriceInput = {
  cardId: string;
  priceUsd: number | null;
  priceSource?: "tcgdex" | "ai";
  /** When true, skip AI fill (e.g. grid can opt in gradually). Default: fill. */
  enableAiFill?: boolean;
  /** `inline` = "· AI估值" (legacy); `mark` = navy AI pill (catalog / official / own). */
  sourceStyle?: "inline" | "mark";
  testIdPrice?: string;
  testIdSource?: string;
};

type EstimateOk = {
  ok: true;
  value_usd: number;
  priceSource: "ai";
  disclaimer_key?: string;
};

type EstimateErr = {
  ok: false;
  error_code?: string;
  listing_usd?: number;
  priceSource?: "tcgdex";
};

async function fetchEstimate(
  cardId: string,
  locale: string,
): Promise<EstimateOk | EstimateErr> {
  const res = await fetch("/api/agent/estimate-listing", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tcgdexCardId: cardId, locale }),
  });
  const body = (await res.json().catch(() => null)) as {
    ok?: boolean;
    value_usd?: number;
    error_code?: string;
    listing_usd?: number;
    disclaimer_key?: string;
  } | null;
  if (!body || typeof body !== "object") {
    return { ok: false };
  }
  if (res.status === 409 && body.error_code === "LISTING_EXISTS") {
    return {
      ok: false,
      error_code: "LISTING_EXISTS",
      listing_usd: body.listing_usd,
      priceSource: "tcgdex",
    };
  }
  if (!res.ok || body.ok !== true || typeof body.value_usd !== "number") {
    return { ok: false, error_code: body.error_code };
  }
  return {
    ok: true,
    value_usd: body.value_usd,
    priceSource: "ai",
    disclaimer_key: body.disclaimer_key,
  };
}

/**
 * Catalog / official-card price slot with optional async AI listing fill
 * when TCGdex USD is absent (APP-PRICE-001 · APP-DQ-001).
 */
export function CatalogPriceSlot({
  cardId,
  priceUsd,
  priceSource,
  enableAiFill = true,
  sourceStyle = "inline",
  testIdPrice = "card-price",
  testIdSource = "card-price-source",
}: CatalogPriceInput) {
  const t = useTranslations();
  const locale = useLocale();
  const needsAi =
    enableAiFill &&
    priceUsd == null &&
    priceSource !== "tcgdex" &&
    priceSource !== "ai";

  const estimate = useQuery({
    queryKey: ["estimate-listing", cardId, locale],
    queryFn: () => fetchEstimate(cardId, locale),
    enabled: needsAi,
    retry: false,
    staleTime: 5 * 60_000,
  });

  let amount: number | null = priceUsd;
  let source: "tcgdex" | "ai" | undefined = priceSource;

  if (priceUsd == null && estimate.data?.ok) {
    amount = estimate.data.value_usd;
    source = "ai";
  } else if (
    priceUsd == null &&
    estimate.data &&
    !estimate.data.ok &&
    estimate.data.error_code === "LISTING_EXISTS" &&
    typeof estimate.data.listing_usd === "number"
  ) {
    amount = estimate.data.listing_usd;
    source = "tcgdex";
  }

  const formatted = formatUsd(amount);
  const failed = needsAi && (estimate.isError || (estimate.isFetched && estimate.data && !estimate.data.ok && estimate.data.error_code !== "LISTING_EXISTS"));

  const aiMark = sourceStyle === "mark";

  return (
    <span
      data-testid={testIdPrice}
      className={aiMark ? "card-panel-price-with-mark" : undefined}
    >
      <span className="card-panel-price-amount">
        {formatted
          ? t("catalog.price", { amount: formatted })
          : t("catalog.priceUnavailable")}
      </span>
      {source === "tcgdex" ? (
        <span className="card-price-source" data-testid={testIdSource}>
          {" "}
          · {t("card.priceSourceTcgdex")}
        </span>
      ) : null}
      {source === "ai" ? (
        aiMark ? (
          <span
            className="card-panel-price-ai-mark"
            data-testid={testIdSource}
            title={t("card.aiListingDisclaimer")}
            aria-label={t("card.aiListingDisclaimer")}
          >
            AI
          </span>
        ) : (
          <span
            className="card-price-source"
            data-testid={testIdSource}
            title={t("card.aiListingDisclaimer")}
            aria-label={t("card.aiListingDisclaimer")}
          >
            {" "}
            · {t("card.priceSourceAi")}
          </span>
        )
      ) : null}
      {needsAi && estimate.isFetching && !formatted ? (
        <span
          className="card-price-loading"
          data-testid="card-price-estimating"
          role="status"
        >
          {" "}
          {t("card.estimatingListing")}
        </span>
      ) : null}
      {failed && !formatted ? (
        <button
          type="button"
          className="btn-link card-price-retry"
          data-testid="card-price-retry"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void estimate.refetch();
          }}
        >
          {t("card.retryListingEstimate")}
        </button>
      ) : null}
    </span>
  );
}
