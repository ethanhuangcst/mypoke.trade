import { setRequestLocale } from "next-intl/server";
import { WantView } from "@/components/collection/WantView";
import { requireUser } from "@/lib/auth/require-user";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function WantPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireUser("/want");
  return <WantView />;
}
