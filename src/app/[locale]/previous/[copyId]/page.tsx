import { setRequestLocale } from "next-intl/server";
import { PreviousEdit } from "@/components/collection/PreviousEdit";
import { requireUser } from "@/lib/auth/require-user";

type Props = {
  params: Promise<{ locale: string; copyId: string }>;
};

export default async function PreviousViewPage({ params }: Props) {
  const { locale, copyId } = await params;
  setRequestLocale(locale);
  await requireUser(`/previous/${encodeURIComponent(copyId)}`);
  return <PreviousEdit mode="view" copyId={copyId} />;
}
