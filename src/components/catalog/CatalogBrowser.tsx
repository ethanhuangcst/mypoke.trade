"use client";

import { useInfiniteQuery, keepPreviousData } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useMemo, useState } from "react";
import {
  DEFAULT_FILTERS,
  filtersToSearchParams,
  type CatalogFilters,
} from "@/lib/catalog/filters";
import type { CardListItemDto } from "@/lib/tcgdex/types";
import { CardGrid } from "./CardGrid";
import { FilterChips } from "./FilterChips";
import { ImageSearchUpload } from "./ImageSearchUpload";

type ListResult = {
  items: CardListItemDto[];
  page: number;
  pageSize: number;
  hasMore: boolean;
};

async function fetchCatalog(
  filters: CatalogFilters,
  page: number,
): Promise<ListResult> {
  const sp = filtersToSearchParams(filters, {
    page: String(page),
    pageSize: "24",
  });
  const res = await fetch(`/api/catalog?${sp.toString()}`);
  if (!res.ok) throw new Error("catalog failed");
  return res.json();
}

type Props = {
  initialFilters?: Partial<CatalogFilters>;
};

export function CatalogBrowser({ initialFilters }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [filters, setFilters] = useState<CatalogFilters>({
    ...DEFAULT_FILTERS,
    ...initialFilters,
  });
  const [q, setQ] = useState("");

  const query = useInfiniteQuery({
    queryKey: ["catalog", filters],
    queryFn: ({ pageParam }) => fetchCatalog(filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });

  const items = useMemo(
    () => query.data?.pages.flatMap((p) => p.items) ?? [],
    [query.data],
  );

  return (
    <section>
      <div className="hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="hero-logo"
          src="/assets/pokemon-logo.svg"
          width={320}
          height={118}
          alt="Pokémon"
        />
        <span className="brand-product-hero">{t("brand.product")}</span>
        <form
          className="search-row"
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = q.trim();
            if (!trimmed) return;
            const sp = filtersToSearchParams(filters, { q: trimmed });
            const href = `/search?${sp.toString()}`;
            router.push(href);
          }}
        >
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("search.placeholder")}
            aria-label={t("search.placeholder")}
            data-testid="search-input"
          />
          <button
            type="submit"
            className="btn btn-primary"
            data-testid="search-submit"
          >
            {t("search.submit")}
          </button>
          <ImageSearchUpload
            restoreSession={false}
            onRecognizeStart={() => {
              setQ("");
              setFilters({ ...DEFAULT_FILTERS });
            }}
            onRecognized={({ query: nextQ, filters: nextFilters }) => {
              const nextFiltersMerged: CatalogFilters = {
                ...DEFAULT_FILTERS,
                ...nextFilters,
              };
              setQ(nextQ);
              setFilters(nextFiltersMerged);
              if (!nextQ.trim()) return;
              const sp = filtersToSearchParams(nextFiltersMerged, {
                q: nextQ.trim(),
              });
              router.push(`/search?${sp.toString()}`);
            }}
            onDismissed={() => {
              setQ("");
              setFilters({ ...DEFAULT_FILTERS });
            }}
          />
        </form>
        <FilterChips value={filters} onChange={setFilters} />
      </div>

      {query.isPending && (
        <p className="loading-state" data-testid="catalog-loading">
          {t("catalog.loading")}
        </p>
      )}
      {query.isError && (
        <div className="error-state" data-testid="catalog-error">
          <p>{t("catalog.error")}</p>
          <button type="button" className="btn btn-secondary" onClick={() => query.refetch()}>
            {t("common.retry")}
          </button>
        </div>
      )}
      {!query.isPending && !query.isError && items.length === 0 && (
        <div className="empty-state" data-testid="catalog-empty">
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
