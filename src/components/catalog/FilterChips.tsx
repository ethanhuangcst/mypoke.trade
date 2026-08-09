"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type { CatalogFilters } from "@/lib/catalog/filters";

type Meta = {
  sets: { id: string; name: string }[];
  rarities: string[];
  printLanguages: { id: string; labelKey: string }[];
};

async function fetchMeta(): Promise<Meta> {
  const res = await fetch("/api/filters/meta");
  if (!res.ok) throw new Error("meta failed");
  return res.json();
}

type Props = {
  value: CatalogFilters;
  onChange: (next: CatalogFilters) => void;
};

export function FilterChips({ value, onChange }: Props) {
  const t = useTranslations("filter");
  const { data } = useQuery({ queryKey: ["filters-meta"], queryFn: fetchMeta });
  const [open, setOpen] = useState<"set" | "rarity" | "printLang" | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const setMenuId = useId();

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(null);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const setLabel =
    value.set === "all"
      ? t("all")
      : (data?.sets.find((s) => s.id === value.set)?.name ?? value.set);
  const rarityLabel = value.rarity === "all" ? t("all") : value.rarity;
  const printLabel =
    value.printLang === "all"
      ? t("all")
      : value.printLang === "zh-tw"
        ? t("printZhTw")
        : value.printLang === "ja"
          ? t("printJa")
          : t("printEn");

  return (
    <div
      className="filters"
      data-filter-bar
      data-testid="filter-bar"
      role="group"
      aria-label={t("set")}
      ref={rootRef}
    >
      <Chip
        dimension={t("set")}
        valueLabel={setLabel}
        pressed={value.set !== "all"}
        open={open === "set"}
        menuId={setMenuId}
        onToggle={() => setOpen(open === "set" ? null : "set")}
        testId="filter-set"
      >
        {open === "set" && (
          <div className="chip-menu" id={setMenuId} role="listbox">
            <button
              type="button"
              data-selected={value.set === "all"}
              onClick={() => {
                onChange({ ...value, set: "all" });
                setOpen(null);
              }}
            >
              {t("all")}
            </button>
            {(data?.sets ?? []).slice(0, 80).map((s) => (
              <button
                key={s.id}
                type="button"
                data-selected={value.set === s.id}
                onClick={() => {
                  onChange({ ...value, set: s.id });
                  setOpen(null);
                }}
              >
                {s.name}
              </button>
            ))}
          </div>
        )}
      </Chip>

      <Chip
        dimension={t("rarity")}
        valueLabel={rarityLabel}
        pressed={value.rarity !== "all"}
        open={open === "rarity"}
        onToggle={() => setOpen(open === "rarity" ? null : "rarity")}
        testId="filter-rarity"
      >
        {open === "rarity" && (
          <div className="chip-menu" role="listbox">
            <button
              type="button"
              data-selected={value.rarity === "all"}
              onClick={() => {
                onChange({ ...value, rarity: "all" });
                setOpen(null);
              }}
            >
              {t("all")}
            </button>
            {(data?.rarities ?? []).map((r) => (
              <button
                key={r}
                type="button"
                data-selected={value.rarity === r}
                onClick={() => {
                  onChange({ ...value, rarity: r });
                  setOpen(null);
                }}
              >
                {r}
              </button>
            ))}
          </div>
        )}
      </Chip>

      <Chip
        dimension={t("printLang")}
        valueLabel={printLabel}
        pressed={value.printLang !== "en"}
        open={open === "printLang"}
        onToggle={() => setOpen(open === "printLang" ? null : "printLang")}
        testId="filter-print"
      >
        {open === "printLang" && (
          <div className="chip-menu" role="listbox">
            <button
              type="button"
              data-selected={value.printLang === "en"}
              onClick={() => {
                onChange({ ...value, printLang: "en" });
                setOpen(null);
              }}
            >
              {t("printEn")}
            </button>
            <button
              type="button"
              data-selected={value.printLang === "zh-tw"}
              onClick={() => {
                onChange({ ...value, printLang: "zh-tw" });
                setOpen(null);
              }}
            >
              {t("printZhTw")}
            </button>
            <button
              type="button"
              data-selected={value.printLang === "ja"}
              onClick={() => {
                onChange({ ...value, printLang: "ja" });
                setOpen(null);
              }}
            >
              {t("printJa")}
            </button>
            <button
              type="button"
              data-selected={value.printLang === "all"}
              onClick={() => {
                onChange({ ...value, printLang: "all" });
                setOpen(null);
              }}
            >
              {t("all")}
            </button>
          </div>
        )}
      </Chip>
    </div>
  );
}

function Chip({
  dimension,
  valueLabel,
  pressed,
  open,
  onToggle,
  children,
  testId,
  menuId,
}: {
  dimension: string;
  valueLabel: string;
  pressed: boolean;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  testId: string;
  menuId?: string;
}) {
  const t = useTranslations("filter");
  return (
    <div className="filter-chip-wrap">
      <button
        type="button"
        className="chip"
        data-testid={testId}
        aria-pressed={pressed}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={onToggle}
      >
        {t("chip", { dimension, value: valueLabel })}
      </button>
      {children}
    </div>
  );
}
