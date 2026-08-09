"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { hashTranslateFields } from "@/lib/agent/fields-hash";
import { shouldTranslateCard } from "@/lib/agent/should-translate";
import { formatCardDisplayName } from "@/lib/catalog/format-card-display-name";

type TranslateOk = {
  ok: true;
  fields: Record<string, string>;
};

async function fetchTranslate(input: {
  cardId: string;
  locale: string;
  fields: Record<string, string>;
}): Promise<TranslateOk> {
  const res = await fetch("/api/agent/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      cardId: input.cardId,
      fields: input.fields,
      source_locale: "en",
      target_locale: input.locale,
    }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      message_key?: string;
    };
    const err = new Error(
      body.message_key ?? "error.agent.translate_failed",
    ) as Error & { messageKey?: string };
    err.messageKey = body.message_key ?? "error.agent.translate_failed";
    throw err;
  }
  return res.json() as Promise<TranslateOk>;
}

type CardFields = {
  name: string;
  description?: string | null;
  setName?: string | null;
  printLanguage: string;
};

export function useCardTranslation(
  cardId: string | null | undefined,
  card: CardFields | null | undefined,
) {
  const locale = useLocale();

  const sourceFields = (() => {
    if (!card) return null;
    const fields: Record<string, string> = { name: card.name };
    if (card.description) fields.description = card.description;
    if (card.setName) fields.setName = card.setName;
    return fields;
  })();

  const needsTranslate =
    Boolean(cardId) &&
    Boolean(card) &&
    Boolean(sourceFields) &&
    shouldTranslateCard(locale, card!.printLanguage);

  const fieldsHash = sourceFields ? hashTranslateFields(sourceFields) : "";

  const translateQuery = useQuery({
    queryKey: ["translate", cardId, locale, fieldsHash],
    queryFn: () =>
      fetchTranslate({
        cardId: cardId!,
        locale,
        fields: sourceFields!,
      }),
    enabled: needsTranslate && Boolean(sourceFields),
    retry: false,
  });

  const translated = translateQuery.data?.fields;
  const printName = card?.name ?? "";
  const displayName = formatCardDisplayName(printName, translated?.name);
  const displayDescription =
    translated?.description ?? card?.description ?? "—";
  const displaySetName = translated?.setName ?? card?.setName ?? "—";
  const translateFailed = needsTranslate && translateQuery.isError;
  const translating =
    needsTranslate && translateQuery.isFetching && !translated;

  return {
    displayName,
    displayDescription,
    displaySetName,
    translating,
    translateFailed,
    needsTranslate,
  };
}
