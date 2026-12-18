import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { getDictionary } from "@/content/dictionary";
import type { Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = getDictionary(locale);
  return pageMetadata({ locale, key: "privacy", title: t.legal.privacy.title, description: t.legal.privacy.title, noindex: true });
}

export default async function PrivacyPage({ params }: Props) {
  const t = getDictionary((await params).locale as Locale);
  return <LegalPage title={t.legal.privacy.title} sections={t.legal.privacy.sections} notice={t.legal.draftNotice} />;
}
