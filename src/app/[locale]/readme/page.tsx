import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArchitectureReadme } from "@/components/readme/ArchitectureReadme";
import { redirect } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "readme" });
  return {
    title: t("title"),
  };
}

export default async function ReadmePage({ params }: Props) {
  const { locale } = await params;
  if (locale === "ja") {
    redirect({ href: "/readme", locale: "zh-CN" });
  }
  setRequestLocale(locale as AppLocale);
  return <ArchitectureReadme />;
}
