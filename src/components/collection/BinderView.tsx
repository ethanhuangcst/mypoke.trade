"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import { CONDITION_LABEL_KEYS } from "@/lib/collection/conditions";
import { sumOfficialUsd } from "@/lib/collection/total";
import type { EnrichedCopyDto, ListCopiesResult } from "@/lib/collection/service";
import { formatUsd } from "@/lib/tcgdex/map";
import type { PrintLangFilter } from "@/lib/tcgdex/langs";

type Tab = "owned" | "previous";

async function fetchOwned(): Promise<ListCopiesResult> {
  const params = new URLSearchParams({
    status: "owned",
    page: "1",
    pageSize: "48",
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
  const [tab, setTab] = useState<Tab>("owned");
  const [printLang, setPrintLang] = useState<PrintLangFilter>("all");
  const [setFilter, setSetFilter] = useState("all");
  const [rarity, setRarity] = useState("all");

  const query = useQuery({
    queryKey: ["me-copies", "owned"],
    queryFn: () => fetchOwned(),
    enabled: tab === "owned",
  });

  const setOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of query.data?.items ?? []) {
      if (item.card?.setId) {
        map.set(item.card.setId, item.card.setName ?? item.card.setId);
      }
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [query.data?.items]);

  const rarityOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of query.data?.items ?? []) {
      if (item.card?.rarity) set.add(item.card.rarity);
    }
    return [...set].sort();
  }, [query.data?.items]);

  const filteredItems = useMemo(() => {
    const items = query.data?.items ?? [];
    return items.filter((item) => {
      if (
        setFilter !== "all" &&
        (item.card?.setId ?? "") !== setFilter
      ) {
        return false;
      }
      if (
        rarity !== "all" &&
        (item.card?.rarity ?? "") !== rarity
      ) {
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
  }, [query.data?.items, setFilter, rarity, printLang]);

  const totals = useMemo(
    () => sumOfficialUsd(filteredItems.map((i) => i.card?.priceUsd)),
    [filteredItems],
  );
  const totalFormatted = formatUsd(totals.total);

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
          onClick={() => setTab("owned")}
        >
          {t("binder.tabOwned")}
        </button>
        <button
          type="button"
          className="tab history"
          role="tab"
          aria-selected={tab === "previous"}
          data-testid="binder-tab-previous"
          onClick={() => setTab("previous")}
        >
          {t("binder.tabPrevious")}
        </button>
      </div>

      {tab === "previous" ? (
        <div className="binder-previous-empty" data-testid="binder-previous-empty">
          <p>{t("binder.previousEmpty")}</p>
          <Link href="/catalog" className="btn btn-secondary">
            {t("binder.back")}
          </Link>
        </div>
      ) : (
        <>
          <div className="value-bar" data-testid="binder-value-bar">
            <div>
              <div className="label">{t("binder.officialTotalLabel")}</div>
              <div className="amount" data-testid="binder-total">
                {query.isLoading
                  ? t("catalog.loading")
                  : totalFormatted
                    ? t("catalog.price", { amount: totalFormatted })
                    : t("catalog.priceUnavailable")}
              </div>
            </div>
            <p className="disclaimer">
              {t("binder.officialTotalHint", {
                missing: totals.skipped,
              })}
            </p>
          </div>

          <div
            className="filters"
            role="group"
            aria-label={t("catalog.filters")}
            data-testid="binder-filters"
          >
            <label className="chip chip--select">
              <span>{t("filter.set")}</span>
              <select
                value={setFilter}
                data-testid="binder-filter-set"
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
              <span>{t("filter.rarity")}</span>
              <select
                value={rarity}
                data-testid="binder-filter-rarity"
                onChange={(e) => setRarity(e.target.value)}
              >
                <option value="all">{t("filter.all")}</option>
                {rarityOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="chip chip--select">
              <span>{t("filter.printLang")}</span>
              <select
                value={printLang}
                data-testid="binder-filter-print"
                onChange={(e) =>
                  setPrintLang(e.target.value as PrintLangFilter)
                }
              >
                <option value="all">{printLangLabel(t, "all")}</option>
                <option value="en">{printLangLabel(t, "en")}</option>
                <option value="zh-tw">{printLangLabel(t, "zh-tw")}</option>
                <option value="ja">{printLangLabel(t, "ja")}</option>
              </select>
            </label>
          </div>

          {query.isLoading ? (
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

          {!query.isLoading &&
          !query.isError &&
          (query.data?.items.length ?? 0) === 0 ? (
            <div data-testid="binder-empty">
              <p>{t("binder.empty")}</p>
              <Link
                href="/catalog"
                className="btn btn-secondary"
                data-testid="binder-back"
              >
                {t("binder.back")}
              </Link>
            </div>
          ) : null}

          {!query.isLoading &&
          !query.isError &&
          (query.data?.items.length ?? 0) > 0 &&
          filteredItems.length === 0 ? (
            <p data-testid="binder-filter-empty">{t("binder.filterEmpty")}</p>
          ) : null}

          {filteredItems.length > 0 ? (
            <div className="card-grid" data-testid="binder-grid">
              {filteredItems.map((item) => (
                <BinderTile key={item.id} item={item} />
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function BinderTile({ item }: { item: EnrichedCopyDto }) {
  const t = useTranslations();
  const name = item.card?.name ?? item.tcgdexCardId;
  const cond = item.conditionCode
    ? t(CONDITION_LABEL_KEYS[item.conditionCode].labelKey)
    : "";
  const price = formatUsd(item.card?.priceUsd ?? null);
  const href = `/cards/${encodeURIComponent(item.tcgdexCardId)}`;

  return (
    <Link
      href={href}
      className="card-tile"
      data-testid="binder-tile"
      data-copy-id={item.id}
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
      <p className="card-price">
        {price
          ? t("catalog.price", { amount: price })
          : t("catalog.priceUnavailable")}
      </p>
    </Link>
  );
}
