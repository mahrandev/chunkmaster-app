import { useLanguage } from "@/components/shared/language-context";

export function useTranslation() {
  const { locale, setLocale, showArabicAlways, setShowArabicAlways, t, isRTL, isPending } =
    useLanguage();
  return { locale, setLocale, showArabicAlways, setShowArabicAlways, t, isRTL, isPending };
}
