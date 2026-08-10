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

async function fetchSearch(
  q: string,
  filters: CatalogFilters,
  page: number,
): Promise<ListResult> {
  const sp = filtersToSearchParams(filters, {
    q,
    page: String(page),
    pageSize: "24",
  });
  const res = await fetch(`/api/search?${sp.toString()}`);
  if (!res.ok) throw new Error("search failed");
  return res.json();
}

type Props = {
  initialQuery: string;
  initialFilters?: Partial<CatalogFilters>;
};

export function SearchBrowser({ initialQuery, initialFilters }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [filters, setFilters] = useState<CatalogFilters>({
    ...DEFAULT_FILTERS,
    ...initialFilters,
  });
  const [qInput, setQInput] = useState(initialQuery);
  const [q, setQ] = useState(initialQuery);

  const query = useInfiniteQuery({
    queryKey: ["search", q, filters],
    queryFn: ({ pageParam }) => fetchSearch(q, filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    enabled: q.trim().length > 0,
    placeholderData: keepPreviousData,
  });

  const items = useMemo(
    () => query.data?.pages.flatMap((p) => p.items) ?? [],
    [query.data],
  );

  const textSearchActive = q.trim().length > 0;

  return (
    <section>
      <h1 data-testid="search-title">{t("search.title")}</h1>
      <form
        className="search-row"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(qInput.trim());
        }}
      >
        <input
          name="q"
          type="search"
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
          placeholder={t("search.placeholder")}
          aria-label={t("search.queryLabel")}
          data-testid="search-input"
        />
        <button type="submit" className="btn btn-primary" data-testid="search-submit">
          {t("search.submit")}
        </button>
        <ImageSearchUpload
          textSearchActive={textSearchActive}
          onRecognizeStart={() => {
            setQInput("");
            setQ("");
            setFilters({ ...DEFAULT_FILTERS });
            router.replace("/search");
          }}
          onRecognized={({ query: nextQ, filters: nextFilters }) => {
            const next = { ...DEFAULT_FILTERS, ...nextFilters };
            setQInput(nextQ);
            setFilters(next);
            setQ(nextQ.trim());
          }}
          onDismissed={() => {
            setQInput("");
            setQ("");
            setFilters({ ...DEFAULT_FILTERS });
            router.replace("/search");
          }}
        />
      </form>
      <FilterChips value={filters} onChange={setFilters} />

      {query.isPending && (
        <p className="loading-state">{t("catalog.loading")}</p>
      )}
      {query.isError && (
        <div className="error-state">
          <p>{t("catalog.error")}</p>
          <button type="button" className="btn btn-secondary" onClick={() => query.refetch()}>
            {t("common.retry")}
          </button>
        </div>
      )}
      {!query.isPending && !query.isError && q && items.length === 0 && (
        <div className="empty-state" data-testid="search-empty">
          <p>{t("search.empty")}</p>
          <p>{t("search.relax")}</p>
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
