"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { stashCurrentBrowseUrl } from "@/lib/auth/last-list-url";
import type { CardListItemDto } from "@/lib/tcgdex/types";
import { formatCollectorNumber, formatUsd } from "@/lib/tcgdex/map";

type Props = {
  items: CardListItemDto[];
};

export function CardGrid({ items }: Props) {
  const t = useTranslations("catalog");
  const pathname = usePathname();

  return (
    <div className="card-grid" data-testid="card-grid">
      {items.map((card) => {
        const price = formatUsd(card.priceUsd);
        const number = formatCollectorNumber(
          card.localId,
          card.setCardCountOfficial,
        );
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
          </Link>
        );
      })}
    </div>
  );
}
