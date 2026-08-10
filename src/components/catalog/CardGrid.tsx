"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { stashCurrentBrowseUrl } from "@/lib/auth/last-list-url";
import type { RelationshipBadges } from "@/lib/collection/service";
import type { CardListItemDto } from "@/lib/tcgdex/types";
import { formatCollectorNumber } from "@/lib/tcgdex/map";
import { CatalogPriceSlot } from "./CatalogPriceSlot";

type Props = {
  items: CardListItemDto[];
};

async function fetchBadges(
  ids: string[],
): Promise<Record<string, RelationshipBadges>> {
  if (!ids.length) return {};
  const res = await fetch(
    `/api/me/badges?ids=${ids.map(encodeURIComponent).join(",")}`,
  );
  if (!res.ok) return {};
  const body = (await res.json()) as {
    badges: Record<string, RelationshipBadges>;
  };
  return body.badges ?? {};
}

function StatusTag({
  kind,
  on,
  label,
  glyph,
  testId,
}: {
  kind: "owned" | "history" | "wish";
  on: boolean;
  label: string;
  glyph: string;
  testId: string;
}) {
  return (
    <span
      className={on ? "status-tag is-on" : "status-tag"}
      data-kind={kind}
      data-testid={testId}
      data-on={on ? "true" : "false"}
    >
      <span className="status-tag__icon" aria-hidden="true">
        {on ? glyph : null}
      </span>
      <span className="status-tag__label">{label}</span>
    </span>
  );
}

export function CardGrid({ items }: Props) {
  const t = useTranslations("catalog");
  const tRoot = useTranslations();
  const pathname = usePathname();
  const { user } = useAuth();
  const ids = items.map((c) => c.id);

  const badgesQuery = useQuery({
    queryKey: ["me-badges", ids.join(",")],
    queryFn: () => fetchBadges(ids),
    enabled: Boolean(user) && ids.length > 0,
  });

  return (
    <div className="card-grid" data-testid="card-grid">
      {items.map((card) => {
        const number = formatCollectorNumber(
          card.localId,
          card.setCardCountOfficial,
        );
        const badge = badgesQuery.data?.[card.id];
        return (
          <Link
            key={card.id}
            href={`/cards/${encodeURIComponent(card.id)}`}
            className="card-tile"
            data-testid="card-tile"
            data-card-id={card.id}
            onClick={() => stashCurrentBrowseUrl(pathname)}
          >
            <div className="card-art">
              {card.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={card.imageUrl} alt="" loading="lazy" />
              ) : null}
            </div>
            <p className="card-name" data-testid="card-tile-name">
              {card.name}
            </p>
            <p className="card-set" data-testid="card-tile-set">
              {t("setLine", { name: card.setName?.trim() || "—" })}
            </p>
            <p className="card-number" data-testid="card-tile-number">
              {t("numberLine", { number })}
            </p>
            <p className="card-price">
              <CatalogPriceSlot
                cardId={card.id}
                priceUsd={card.priceUsd}
                priceSource={card.priceSource}
                sourceStyle="mark"
                testIdPrice="card-tile-price"
                testIdSource="card-tile-price-source"
              />
            </p>
            {user ? (
              <div
                className="status-tags"
                data-testid="card-badges"
                aria-label={tRoot("catalog.badgesLabel")}
              >
                <StatusTag
                  kind="owned"
                  on={Boolean(badge?.owned)}
                  label={tRoot("catalog.badgeOwned")}
                  glyph="✓"
                  testId="badge-owned"
                />
                <StatusTag
                  kind="history"
                  on={Boolean(badge?.previouslyOwned)}
                  label={tRoot("catalog.badgePrevious")}
                  glyph="◌"
                  testId="badge-previous"
                />
                <StatusTag
                  kind="wish"
                  on={Boolean(badge?.wanted)}
                  label={tRoot("catalog.badgeWant")}
                  glyph="★"
                  testId="badge-want"
                />
              </div>
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}
