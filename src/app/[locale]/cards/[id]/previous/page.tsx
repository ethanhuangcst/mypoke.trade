import { setRequestLocale } from "next-intl/server";
import { PreviousEdit } from "@/components/collection/PreviousEdit";
import { requireUser } from "@/lib/auth/require-user";

type Props = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ fromOwned?: string }>;
};

export default async function PreviousCreatePage({
  params,
  searchParams,
}: Props) {
  const { locale, id } = await params;
  const { fromOwned } = await searchParams;
  setRequestLocale(locale);
  const cardId = decodeURIComponent(id);
  await requireUser(`/cards/${encodeURIComponent(cardId)}/previous`);
  return (
    <PreviousEdit
      mode="create"
      cardId={cardId}
      ownedCopyId={fromOwned || undefined}
    />
  );
}
