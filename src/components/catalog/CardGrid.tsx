"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { stashCurrentBrowseUrl } from "@/lib/auth/last-list-url";
import type { RelationshipBadges } from "@/lib/collection/service";
import type { CardListItemDto } from "@/lib/tcgdex/types";
import { formatCollectorNumber, formatUsd } from "@/lib/tcgdex/map";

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
        const price = formatUsd(card.priceUsd);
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
            <p className="card-price" data-testid="card-tile-price">
              {price ? t("price", { amount: price }) : t("priceUnavailable")}
            </p>
            {user && badge ? (
              <div
                className="catalog-badges"
                data-testid="card-badges"
                aria-label={tRoot("catalog.badgesLabel")}
              >
                {badge.owned ? (
                  <span
                    className="catalog-badge-dot catalog-badge-dot--owned"
                    title={tRoot("catalog.badgeOwned")}
                    data-testid="badge-owned"
                  />
                ) : null}
                {badge.previouslyOwned ? (
                  <span
                    className="catalog-badge-dot catalog-badge-dot--previous"
                    title={tRoot("catalog.badgePrevious")}
                    data-testid="badge-previous"
                  />
                ) : null}
                {badge.wanted ? (
                  <span
                    className="catalog-badge-dot catalog-badge-dot--want"
                    title={tRoot("catalog.badgeWant")}
                    data-testid="badge-want"
                  />
                ) : null}
              </div>
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}
