"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useMemo, useState } from "react";
import {
  DEFAULT_FILTERS,
  filtersToSearchParams,
  type CatalogFilters,
} from "@/lib/catalog/filters";
import type { CardListItemDto } from "@/lib/tcgdex/types";
import { CardGrid } from "./CardGrid";
import { FilterChips } from "./FilterChips";

type ListResult = {
  items: CardListItemDto[];
  page: number;
  pageSize: number;
  hasMore: boolean;
};

async function fetchSetCards(
  setId: string,
  filters: CatalogFilters,
  page: number,
): Promise<ListResult> {
  const sp = filtersToSearchParams(filters, {
    set: setId,
    page: String(page),
    pageSize: "24",
  });
  const res = await fetch(`/api/catalog?${sp.toString()}`);
  if (!res.ok) throw new Error("catalog failed");
  return res.json();
}

type Props = {
  setId: string;
  setName: string;
  cardCountTotal?: number | null;
  cardCountOfficial?: number | null;
};

export function SetBrowser({
  setId,
  setName,
  cardCountTotal = null,
  cardCountOfficial = null,
}: Props) {
  const t = useTranslations();
  const [filters, setFilters] = useState<CatalogFilters>({
    ...DEFAULT_FILTERS,
    set: setId,
  });

  const query = useInfiniteQuery({
    queryKey: ["set", setId, filters],
    queryFn: ({ pageParam }) => fetchSetCards(setId, filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  });

  const items = useMemo(
    () => query.data?.pages.flatMap((p) => p.items) ?? [],
    [query.data],
  );

  const subtitleParts = [t("set.segmented")];
  if (cardCountOfficial != null) {
    subtitleParts.push(t("set.cardCountOfficial", { count: cardCountOfficial }));
  } else if (cardCountTotal != null) {
    subtitleParts.push(t("set.cardCountTotal", { count: cardCountTotal }));
  }

  return (
    <section data-testid="set-browser">
      <p className="back-link">
        <Link href="/catalog" data-testid="set-back">
          {t("set.back")}
        </Link>
      </p>
      <h1 className="page-title" data-testid="set-title">
        {setName}
      </h1>
      <p className="page-subtitle" data-testid="set-subtitle">
        {subtitleParts.join(" · ")}
      </p>

      <FilterChips
        value={filters}
        onChange={setFilters}
        variant="list"
        hideSet
      />

      {query.isLoading && (
        <p className="loading-state" data-testid="set-loading">
          {t("catalog.loading")}
        </p>
      )}
      {query.isError && (
        <div className="error-state" data-testid="set-error">
          <p>{t("catalog.error")}</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => query.refetch()}
          >
            {t("common.retry")}
          </button>
        </div>
      )}
      {!query.isLoading && !query.isError && items.length === 0 && (
        <div className="empty-state" data-testid="set-empty">
          <p>{t("catalog.empty")}</p>
          <p>{t("catalog.relax")}</p>
        </div>
      )}
      {items.length > 0 && <CardGrid items={items} />}
      {query.hasNextPage && (
        <div style={{ textAlign: "center", marginTop: "1.25rem" }}>
          <button
            type="button"
            className="btn btn-secondary"
            data-testid="load-more"
            disabled={query.isFetchingNextPage}
            onClick={() => query.fetchNextPage()}
          >
            {t("catalog.loadMore")}
          </button>
        </div>
      )}
    </section>
  );
}
