import { setRequestLocale } from "next-intl/server";
import { BinderView } from "@/components/collection/BinderView";
import { requireUser } from "@/lib/auth/require-user";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function BinderPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireUser("/binder");
  return <BinderView />;
}
