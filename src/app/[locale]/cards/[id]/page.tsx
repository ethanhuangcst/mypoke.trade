import { setRequestLocale } from "next-intl/server";
import { OfficialCard } from "@/components/catalog/OfficialCard";

type Props = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function CardPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <OfficialCard cardId={decodeURIComponent(id)} />;
}
