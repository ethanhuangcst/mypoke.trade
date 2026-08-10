import { setRequestLocale } from "next-intl/server";
import { OwnEdit } from "@/components/collection/OwnEdit";
import { requireUser } from "@/lib/auth/require-user";
import { getSessionUser } from "@/lib/auth/session";
import { getCopyForUser } from "@/lib/collection/service";
import { notFound, redirect } from "next/navigation";

type Props = {
  params: Promise<{ locale: string; copyId: string }>;
};

export default async function OwnedEditPage({ params }: Props) {
  const { locale, copyId } = await params;
  setRequestLocale(locale);
  await requireUser(`/owned/${encodeURIComponent(copyId)}`);
  const user = await getSessionUser();
  if (!user) {
    redirect(`/${locale}/login`);
  }
  let copy;
  try {
    copy = await getCopyForUser(user.id, copyId);
  } catch {
    notFound();
  }
  if (copy.status !== "owned") {
    notFound();
  }
  const initialValuation =
    copy.valuation && copy.valuation.status === "ok"
      ? {
          valueUsd: copy.valuation.amountUsd,
          summary: copy.valuation.summary ?? "",
          sources: copy.valuation.sources ?? [],
        }
      : undefined;
  return (
    <OwnEdit
      cardId={copy.tcgdexCardId}
      copyId={copy.id}
      initialCondition={copy.conditionCode ?? undefined}
      initialCustomImageUrl={copy.customImageUrl}
      initialValuation={initialValuation}
    />
  );
}
