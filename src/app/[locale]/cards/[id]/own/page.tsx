import { setRequestLocale } from "next-intl/server";
import { OwnEdit } from "@/components/collection/OwnEdit";
import { requireUser } from "@/lib/auth/require-user";

type Props = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function OwnCardPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const cardId = decodeURIComponent(id);
  await requireUser(`/cards/${encodeURIComponent(cardId)}/own`);
  return <OwnEdit cardId={cardId} />;
}
