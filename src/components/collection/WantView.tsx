"use client";

import { useInfiniteQuery, useQuery, keepPreviousData } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type MouseEvent } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { stashCurrentBrowseUrl } from "@/lib/auth/last-list-url";
import { fetchFiltersMeta } from "@/lib/catalog/filters-meta";
import { rarityDisplayLabel } from "@/lib/catalog/rarity-i18n";
import { sumOfficialUsd } from "@/lib/collection/total";
import type { EnrichedCopyDto, ListCopiesResult } from "@/lib/collection/service";
import { formatUsd } from "@/lib/tcgdex/map";
import type { PrintLangFilter } from "@/lib/tcgdex/langs";

async function fetchWanted(page: number): Promise<ListCopiesResult> {
  const params = new URLSearchParams({
    status: "wanted",
    page: String(page),
    pageSize: "24",
  });
  const res = await fetch(`/api/me/copies?${params.toString()}`);
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      message_key?: string;
    };
    throw new Error(body.message_key ?? "error.generic");
  }
  return res.json();
}

function printLangLabel(
  t: ReturnType<typeof useTranslations>,
  lang: PrintLangFilter,
): string {
  if (lang === "all") return t("filter.all");
  if (lang === "zh-tw") return t("filter.printZhTw");
  if (lang === "ja") return t("filter.printJa");
  return t("filter.printEn");
}

export function WantView() {
  const t = useTranslations();
  const tFilter = useTranslations("filter");
  const locale = useLocale();
  const [printLang, setPrintLang] = useState<PrintLangFilter>("all");
  const [setFilter, setSetFilter] = useState("all");
  const [rarity, setRarity] = useState("all");

  const query = useInfiniteQuery({
    queryKey: ["me-copies", "wanted"],
    queryFn: ({ pageParam }) => fetchWanted(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });

  const metaQuery = useQuery({
    queryKey: ["filters-meta", locale],
    queryFn: () => fetchFiltersMeta(locale),
    staleTime: 60_000,
  });

  const items = useMemo(
    () => query.data?.pages.flatMap((p) => p.items) ?? [],
    [query.data],
  );

  const setNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of metaQuery.data?.sets ?? []) {
      map.set(s.id, s.name);
    }
    return map;
  }, [metaQuery.data?.sets]);

  const setOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      if (item.card?.setId) {
        const id = item.card.setId;
        map.set(
          id,
          setNameById.get(id) ?? item.card.setName ?? id,
        );
      }
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [items, setNameById]);

  const rarityOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.card?.rarity) set.add(item.card.rarity);
    }
    return [...set].sort();
  }, [items]);

  const rarityLabelOf = (value: string) => rarityDisplayLabel(value, tFilter);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (setFilter !== "all" && (item.card?.setId ?? "") !== setFilter) {
        return false;
      }
      if (rarity !== "all" && (item.card?.rarity ?? "") !== rarity) {
        return false;
      }
      if (
        printLang !== "all" &&
        item.card?.printLanguage !== printLang
      ) {
        return false;
      }
      return true;
    });
  }, [items, setFilter, rarity, printLang]);

  const totals = useMemo(
    () => sumOfficialUsd(filteredItems.map((i) => i.card?.priceUsd)),
    [filteredItems],
  );
  const totalFormatted = formatUsd(totals.total);

  return (
    <div className="binder-page want-page" data-testid="want-shell">
      <h1 className="page-title">{t("want.title")}</h1>

      <div className="value-bar value-bar--wish" data-testid="want-value-bar">
        <div>
          <div className="label">{t("want.officialTotalLabel")}</div>
          <div className="amount" data-testid="want-total">
            {query.isPending
              ? t("catalog.loading")
              : totalFormatted
                ? t("catalog.price", { amount: totalFormatted })
                : t("catalog.priceUnavailable")}
          </div>
        </div>
        <p className="disclaimer">
          {t("want.officialTotalHint", { missing: totals.skipped })}
        </p>
      </div>

      <div className="filter-toolbar filter-toolbar--list">
        <div className="filter-divider" aria-hidden="true">
          {t("filter.conditions")}
        </div>
        <div
          className="filters"
          role="group"
          aria-label={t("filter.barLabel")}
          data-testid="want-filters"
        >
          <label className="chip chip--select">
            <span className="chip-dim">{t("filter.set")}</span>
            <select
              value={setFilter}
              data-testid="want-filter-set"
              aria-label={t("filter.chip", {
                dimension: t("filter.set"),
                value:
                  setFilter === "all"
                    ? t("filter.all")
                    : (setOptions.find(([id]) => id === setFilter)?.[1] ??
                      setFilter),
              })}
              onChange={(e) => setSetFilter(e.target.value)}
            >
              <option value="all">{t("filter.all")}</option>
              {setOptions.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="chip chip--select">
            <span className="chip-dim">{t("filter.rarity")}</span>
            <select
              value={rarity}
              data-testid="want-filter-rarity"
              aria-label={t("filter.chip", {
                dimension: t("filter.rarity"),
                value:
                  rarity === "all" ? t("filter.all") : rarityLabelOf(rarity),
              })}
              onChange={(e) => setRarity(e.target.value)}
            >
              <option value="all">{t("filter.all")}</option>
              {rarityOptions.map((r) => (
                <option key={r} value={r}>
                  {rarityLabelOf(r)}
                </option>
              ))}
            </select>
          </label>
          <label className="chip chip--select">
            <span className="chip-dim">{t("filter.printLang")}</span>
            <select
              value={printLang}
              data-testid="want-filter-print"
              aria-label={t("filter.chip", {
                dimension: t("filter.printLang"),
                value: printLangLabel(t, printLang),
              })}
              onChange={(e) => setPrintLang(e.target.value as PrintLangFilter)}
            >
              <option value="all">{printLangLabel(t, "all")}</option>
              <option value="en">{printLangLabel(t, "en")}</option>
              <option value="zh-tw">{printLangLabel(t, "zh-tw")}</option>
              <option value="ja">{printLangLabel(t, "ja")}</option>
            </select>
          </label>
        </div>
      </div>

      {query.isPending ? (
        <p className="loading-state" data-testid="want-loading">
          {t("catalog.loading")}
        </p>
      ) : null}

      {query.isError ? (
        <div className="error-state" data-testid="want-error">
          <p>{t("error.generic")}</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void query.refetch()}
          >
            {t("common.retry")}
          </button>
        </div>
      ) : null}

      {!query.isPending &&
      !query.isError &&
      items.length === 0 ? (
        <div data-testid="want-empty">
          <p>{t("want.empty")}</p>
          <Link
            href="/catalog"
            className="btn btn-secondary"
            data-testid="want-back"
          >
            {t("want.back")}
          </Link>
        </div>
      ) : null}

      {!query.isPending &&
      !query.isError &&
      items.length > 0 &&
      filteredItems.length === 0 ? (
        <p data-testid="want-filter-empty">{t("want.filterEmpty")}</p>
      ) : null}

      {filteredItems.length > 0 ? (
        <div className="card-grid" data-testid="want-grid">
          {filteredItems.map((item) => (
            <WantTile
              key={item.id}
              item={item}
              onRemoved={() => void query.refetch()}
            />
          ))}
        </div>
      ) : null}
      {query.hasNextPage ? (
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
      ) : null}
    </div>
  );
}

function WantTile({
  item,
  onRemoved,
}: {
  item: EnrichedCopyDto;
  onRemoved: () => void;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  const name = item.card?.name ?? item.tcgdexCardId;
  const price = formatUsd(item.card?.priceUsd ?? null);
  const href = `/cards/${encodeURIComponent(item.tcgdexCardId)}`;
  const [removing, setRemoving] = useState(false);

  async function onRemove(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (removing) return;
    if (!window.confirm(t("want.removeConfirm"))) return;
    setRemoving(true);
    try {
      const res = await fetch(`/api/me/copies/${item.id}`, {
        method: "DELETE",
      });
      if (res.ok) onRemoved();
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="card-tile want-tile" data-testid="want-tile" data-copy-id={item.id}>
      <Link
        href={href}
        className="want-tile-link"
        onClick={() => stashCurrentBrowseUrl(pathname)}
      >
        {item.card?.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="card-art" src={item.card.imageUrl} alt="" />
        ) : (
          <div className="card-art" />
        )}
        <p className="card-name">{name}</p>
        {item.card?.setName ? (
          <p className="card-set">
            {t("catalog.setLine", { name: item.card.setName })}
          </p>
        ) : null}
        {item.card?.localId ? (
          <p className="card-number">
            {t("catalog.numberLine", { number: item.card.localId })}
          </p>
        ) : null}
        <p className="card-price">
          {price
            ? t("catalog.price", { amount: price })
            : t("catalog.priceUnavailable")}
        </p>
      </Link>
      <button
        type="button"
        className="btn btn-secondary want-remove-btn"
        data-testid="want-remove"
        disabled={removing}
        onClick={(e) => void onRemove(e)}
      >
        {removing ? t("want.removing") : t("want.remove")}
      </button>
    </div>
  );
}
