"use client";

import { useInfiniteQuery, useQuery, keepPreviousData } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { stashCurrentBrowseUrl } from "@/lib/auth/last-list-url";
import { fetchFiltersMeta } from "@/lib/catalog/filters-meta";
import { rarityDisplayLabel } from "@/lib/catalog/rarity-i18n";
import { CONDITION_LABEL_KEYS } from "@/lib/collection/conditions";
import { sumOfficialUsd, sumValuations } from "@/lib/collection/total";
import type { EnrichedCopyDto, ListCopiesResult } from "@/lib/collection/service";
import { formatUsd } from "@/lib/tcgdex/map";
import type { PrintLangFilter } from "@/lib/tcgdex/langs";

type Tab = "owned" | "previous";

async function fetchCopies(
  status: "owned" | "previously_owned",
  page: number,
): Promise<ListCopiesResult> {
  const params = new URLSearchParams({
    status,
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

export function BinderView() {
  const t = useTranslations();
  const tFilter = useTranslations("filter");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabFromUrl: Tab =
    searchParams.get("tab") === "previous" ? "previous" : "owned";
  const [tab, setTab] = useState<Tab>(tabFromUrl);
  const [printLang, setPrintLang] = useState<PrintLangFilter>("all");
  const [setFilter, setSetFilter] = useState("all");
  const [rarity, setRarity] = useState("all");

  useEffect(() => {
    setTab(tabFromUrl);
  }, [tabFromUrl]);

  const status = tab === "owned" ? "owned" : "previously_owned";

  const query = useInfiniteQuery({
    queryKey: ["me-copies", status],
    queryFn: ({ pageParam }) => fetchCopies(status, pageParam),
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

  function selectTab(next: Tab) {
    setTab(next);
    setSetFilter("all");
    setRarity("all");
    setPrintLang("all");
    router.replace(next === "previous" ? "/binder?tab=previous" : "/binder");
  }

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
      if (printLang !== "all" && item.card?.printLanguage !== printLang) {
        return false;
      }
      return true;
    });
  }, [items, setFilter, rarity, printLang]);

  // M10: owned tab total = sum of persisted AI valuations; previous tab keeps
  // the official market sum. Computed over the visible (client-filtered) tiles
  // so the total matches what is listed, mirroring the existing official total.
  const isOwned = tab === "owned";
  const valuationTotals = useMemo(
    () => sumValuations(filteredItems.map((i) => i.valuation)),
    [filteredItems],
  );
  const totals = useMemo(
    () => sumOfficialUsd(filteredItems.map((i) => i.card?.priceUsd)),
    [filteredItems],
  );
  const displayTotal = isOwned ? valuationTotals.total : totals.total;
  const displayMissing = isOwned
    ? valuationTotals.skipped
    : totals.skipped;
  const totalFormatted = formatUsd(displayTotal);

  const emptyKey =
    tab === "previous" ? "binder.previousEmpty" : "binder.empty";
  const filterEmptyKey =
    tab === "previous"
      ? "binder.previousFilterEmpty"
      : "binder.filterEmpty";
  const totalLabelKey = isOwned
    ? "binder.valuationTotalLabel"
    : "binder.previousTotalLabel";
  const totalHintKey = isOwned
    ? "binder.valuationTotalHint"
    : "binder.previousTotalHint";

  return (
    <div className="binder-page" data-testid="binder-shell">
      <h1 className="page-title">{t("binder.title")}</h1>

      <div className="tabs" role="tablist" aria-label={t("binder.tabsLabel")}>
        <button
          type="button"
          className="tab"
          role="tab"
          aria-selected={tab === "owned"}
          data-testid="binder-tab-owned"
          onClick={() => selectTab("owned")}
        >
          {t("binder.tabOwned")}
        </button>
        <button
          type="button"
          className="tab history"
          role="tab"
          aria-selected={tab === "previous"}
          data-testid="binder-tab-previous"
          onClick={() => selectTab("previous")}
        >
          {t("binder.tabPrevious")}
        </button>
      </div>

      <div className="value-bar" data-testid="binder-value-bar">
        <div>
          <div className="label">{t(totalLabelKey)}</div>
          <div className="amount" data-testid="binder-total">
            {query.isPending
              ? t("catalog.loading")
              : totalFormatted
                ? t("catalog.price", { amount: totalFormatted })
                : t("catalog.priceUnavailable")}
          </div>
        </div>
        <p className="disclaimer">
          {t(totalHintKey, { missing: displayMissing })}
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
          data-testid="binder-filters"
        >
          <label className="chip chip--select">
            <span className="chip-dim">{t("filter.set")}</span>
            <select
              value={setFilter}
              data-testid="binder-filter-set"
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
              data-testid="binder-filter-rarity"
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
              data-testid="binder-filter-print"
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
        <p className="loading-state" data-testid="binder-loading">
          {t("catalog.loading")}
        </p>
      ) : null}

      {query.isError ? (
        <div className="error-state" data-testid="binder-error">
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
        <div
          data-testid={
            tab === "previous" ? "binder-previous-empty" : "binder-empty"
          }
        >
          <p>{t(emptyKey)}</p>
          <Link
            href="/catalog"
            className="btn btn-secondary"
            data-testid="binder-back"
          >
            {t("binder.back")}
          </Link>
        </div>
      ) : null}

      {!query.isPending &&
      !query.isError &&
      items.length > 0 &&
      filteredItems.length === 0 ? (
        <p data-testid="binder-filter-empty">{t(filterEmptyKey)}</p>
      ) : null}

      {filteredItems.length > 0 ? (
        <div className="card-grid" data-testid="binder-grid">
          {filteredItems.map((item) => (
            <BinderTile key={item.id} item={item} tab={tab} />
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

function BinderTile({
  item,
  tab,
}: {
  item: EnrichedCopyDto;
  tab: Tab;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  const name = item.card?.name ?? item.tcgdexCardId;
  const cond = item.conditionCode
    ? t(CONDITION_LABEL_KEYS[item.conditionCode].labelKey)
    : "";
  const valuation = item.valuation;
  const showValuation = tab === "owned" && valuation && valuation.status === "ok";
  const price = showValuation
    ? formatUsd(valuation.amountUsd)
    : tab === "owned"
      ? null
      : formatUsd(item.card?.priceUsd ?? null);
  const priceTestid = showValuation ? "binder-tile-valuation" : "binder-tile-price";
  const href =
    tab === "previous"
      ? `/previous/${encodeURIComponent(item.id)}`
      : `/owned/${encodeURIComponent(item.id)}`;

  return (
    <Link
      href={href}
      className="card-tile"
      data-testid="binder-tile"
      data-copy-id={item.id}
      onClick={() => stashCurrentBrowseUrl(pathname)}
    >
      {item.card?.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="card-art" src={item.card.imageUrl} alt="" />
      ) : (
        <div className="card-art" />
      )}
      <p className="card-name">
        {name}
        {item.conditionCode ? ` · ${item.conditionCode}` : ""}
        {cond ? (
          <span className="sr-only">
            {" "}
            {cond}
          </span>
        ) : null}
      </p>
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
      <p className="card-price" data-testid={priceTestid}>
        {price
          ? t("catalog.price", { amount: price })
          : tab === "owned"
            ? t("binder.valuationUnavailable")
            : t("catalog.priceUnavailable")}
      </p>
    </Link>
  );
}
