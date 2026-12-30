"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Volume2,
  ArrowLeft,
  Save,
  ChevronDown,
  ChevronUp,
  Check,
  SlidersHorizontal,
  Lock,
} from "lucide-react";
import { ArabicHint } from "@/components/shared/arabic-hint";
import { useCardForm, type CardFormInitialData } from "@/hooks/use-card-form";
import { isArabicText } from "@/lib/tts";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import {
  CANONICAL_WORD_TYPES,
  formatWordTypeOptionLabel,
} from "@/lib/word-type";
import { useTranslation } from "@/hooks/use-translation";
import { useAuthModal } from "@/components/shared/auth-modal-context";

interface CardFormProps {
  initialData?: CardFormInitialData;
  categories: string[];
  title?: string;
  isGuest?: boolean;
}

export function CardForm({ initialData, categories, title, isGuest = false }: CardFormProps) {
  const router = useRouter();
  const { t, isRTL } = useTranslation();
  const { openModal } = useAuthModal();
  const resolvedTitle = title ?? (initialData ? t("cards.editTitle") : t("cards.addNewTitle"));

  useEffect(() => {
    const nativeSelects = [
      { name: "wordType", id: "word-type-native", labelledBy: "word-type-label" },
    ];

    const syncNativeSelectLabels = () => {
      for (const { name, id, labelledBy } of nativeSelects) {
        const nativeSelect = document.querySelector<HTMLSelectElement>(
          `form[data-card-form] select[name="${name}"][aria-hidden="true"]`
        );

        nativeSelect?.setAttribute("id", id);
        nativeSelect?.setAttribute("aria-labelledby", labelledBy);

        const label = document.getElementById(labelledBy);
        label?.setAttribute("for", id);
      }
    };

    syncNativeSelectLabels();

    const form = document.querySelector<HTMLFormElement>("form[data-card-form]");
    const observer = new MutationObserver(syncNativeSelectLabels);
    const animationFrame = requestAnimationFrame(syncNativeSelectLabels);
    const timeout = window.setTimeout(syncNativeSelectLabels, 250);

    if (form) {
      observer.observe(form, { childList: true, subtree: true });
    }

    return () => {
      observer.disconnect();
      cancelAnimationFrame(animationFrame);
      window.clearTimeout(timeout);
    };
  }, []);

  const {
    chunk,
    setChunk,
    ipa,
    setIpa,
    meaning,
    setMeaning,
    meaningAr,
    setMeaningAr,
    example,
    setExample,
    category,
    setCategory,
    wordType,
    setWordType,
    conclusions,
    setConclusions,
    showOptionalDetails,
    setShowOptionalDetails,
    showCategorySuggestions,
    setShowCategorySuggestions,
    catContainerRef,
    filteredSuggestedCategories,
    handleSubmit,
    loading,
    aiLoading,
    handleAiFill,
  } = useCardForm({
    initialData,
    categories,
    isGuest,
    onRequireAuth: (reason) => openModal(reason),
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={isRTL ? "العودة إلى البطاقات" : "Back to cards"}
          onClick={() => router.push("/cards")}
          className="text-muted-foreground hover:text-foreground hover:bg-accent"
        >
          <ArrowLeft className="size-5 rtl:rotate-180" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">{resolvedTitle}</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {initialData
              ? (isRTL ? "تعديل خصائص البطاقة" : "Modify card properties")
              : (isRTL ? "إضافة عبارة أو كلمة جديدة إلى مكتبتك" : "Add a new phrase or word to your library")}
          </p>
        </div>
      </div>

      <Card className="border-border bg-card/50 !overflow-visible">
        <CardContent className="pt-6">
          <form data-card-form onSubmit={handleSubmit} className="space-y-5">
            {/* Chunk */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="chunk" className="text-foreground font-medium">
                  {isRTL ? "الكلمة، العبارة، أو الجملة *" : "Word, Phrase, or Sentence *"}
                </Label>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAiFill}
                    disabled={isGuest ? false : (!chunk.trim() || aiLoading || loading)}
                    className={`h-7 px-2.5 text-xs font-medium transition-all shadow-sm ${
                      isGuest
                        ? "cursor-pointer border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300"
                        : "border-blue-500/30 bg-blue-50/50 hover:bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-950/30 dark:hover:bg-blue-950/50 dark:text-blue-300"
                    }`}
                    title={isGuest
                      ? (isRTL ? "سجّل الدخول لتفعيل التوليد بالذكاء الاصطناعي ✨" : "Sign in to enable AI generation ✨")
                      : (isRTL ? "تعبئة تفاصيل البطاقة تلقائياً بالذكاء الاصطناعي" : "Auto-fill card details with AI")}
                  >
                    {aiLoading ? (
                      <span className="flex items-center gap-1">
                        <span className="size-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin dark:border-blue-400 dark:border-t-transparent"></span>
                        {isRTL ? "جاري التوليد..." : "Generating..."}
                      </span>
                    ) : isGuest ? (
                      <span className="flex items-center gap-1">
                        <Lock className="size-3" />
                        {isRTL ? "✨ التوليد بالذكاء الاصطناعي" : "✨ Auto-fill with AI"}
                      </span>
                    ) : (
                      isRTL ? "✨ التوليد بالذكاء الاصطناعي" : "✨ Auto-fill with AI"
                    )}
                  </Button>
                  <ListenAccentButton
                    text={chunk}
                    variant="ghost"
                    size="sm"
                    disabled={!chunk.trim() || isArabicText(chunk)}
                    ariaLabel={isRTL ? "استمع" : "Listen"}
                    className="h-7 px-2.5 text-muted-foreground hover:text-foreground hover:bg-accent text-xs transition-colors"
                  >
                    <Volume2 className="size-3.5 me-1" /> {isRTL ? "استمع" : "Listen"}
                  </ListenAccentButton>
                </div>
              </div>
              <Textarea
                id="chunk"
                dir="ltr"
                placeholder={isRTL ? "أدخل الكلمة أو العبارة لتعلمها..." : "Enter word or phrase to learn..."}
                value={chunk}
                onChange={(e) => setChunk(e.target.value)}
                required
                className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground/70 focus-visible:ring-blue-500"
                rows={2}
              />
            </div>

            {/* Meaning */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="meaning" className="text-foreground font-medium">
                  {isRTL ? "المعنى / التعريف *" : "Meaning / Definition *"}
                </Label>
                <ListenAccentButton
                  text={meaning}
                  variant="ghost"
                  size="sm"
                  disabled={!meaning.trim() || isArabicText(meaning)}
                  ariaLabel={isRTL ? "استمع" : "Listen"}
                  className="h-7 px-2.5 text-muted-foreground hover:text-foreground hover:bg-accent text-xs transition-colors"
                >
                  <Volume2 className="size-3.5 me-1" /> {isRTL ? "استمع" : "Listen"}
                </ListenAccentButton>
              </div>
              <Textarea
                id="meaning"
                dir="ltr"
                placeholder={isRTL ? "اشرح المعنى أو التعريف بلغة إنجليزية بسيطة..." : "Explain the meaning or definition in simple English..."}
                value={meaning}
                onChange={(e) => setMeaning(e.target.value)}
                required
                className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground/70 focus-visible:ring-blue-500"
                rows={2}
              />
            </div>

            {/* Optional Arabic Meaning behind globe toggle */}
            <div className="space-y-2">
              <Label htmlFor="meaning-ar" className="text-foreground font-medium">
                {isRTL ? "المعنى بالعربية (اختياري)" : "Arabic Meaning (Optional)"}
              </Label>
              <ArabicHint
                meaningAr={meaningAr}
                showToggleWhenEmpty
                className="w-full items-center"
              >
                <Input
                  id="meaning-ar"
                  dir="rtl"
                  lang="ar"
                  value={meaningAr}
                  onChange={(e) => setMeaningAr(e.target.value)}
                  placeholder={isRTL ? "المعنى المختصر بالعربية (اختياري)" : "Concise Arabic meaning (optional)"}
                  className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground/70 focus-visible:ring-blue-500"
                />
              </ArabicHint>
            </div>

            {/* Collapsible Optional Details */}
            <div className="pt-2 border-t border-border/50">
              <button
                type="button"
                onClick={() => setShowOptionalDetails(!showOptionalDetails)}
                className="flex items-center justify-between w-full py-3 text-foreground hover:text-foreground/80 font-medium text-sm transition-colors focus:outline-none"
              >
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="size-4 text-blue-600 dark:text-blue-400" />
                  <span>{isRTL ? "تفاصيل اختيارية" : "Optional Details"}</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span>{showOptionalDetails ? (isRTL ? "إخفاء الخيارات" : "Hide options") : (isRTL ? "عرض الخيارات" : "Show options")}</span>
                  {showOptionalDetails ? (
                    <ChevronUp className="size-4" />
                  ) : (
                    <ChevronDown className="size-4" />
                  )}
                </div>
              </button>

              <div
                className={`transition-all duration-300 ease-in-out ${
                  showOptionalDetails
                    ? "max-h-[1000px] opacity-100 mt-2 space-y-5 overflow-visible"
                    : "max-h-0 opacity-0 pointer-events-none overflow-hidden"
                }`}
              >
                {/* Example */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="example" className="text-foreground font-medium">
                      {isRTL ? "جملة مثال (اختياري)" : "Example Sentence (Optional)"}
                    </Label>
                    <ListenAccentButton
                      text={example}
                      variant="ghost"
                      size="sm"
                      disabled={!example.trim() || isArabicText(example)}
                      ariaLabel={isRTL ? "استمع" : "Listen"}
                      className="h-7 px-2.5 text-muted-foreground hover:text-foreground hover:bg-accent text-xs transition-colors"
                    >
                      <Volume2 className="size-3.5 me-1" /> {isRTL ? "استمع" : "Listen"}
                    </ListenAccentButton>
                  </div>
                  <Textarea
                    id="example"
                    dir="ltr"
                    placeholder={isRTL ? "أدخل جملة توضيحية تستخدم الكلمة أو العبارة..." : "Provide a sentence using the word or phrase..."}
                    value={example}
                    onChange={(e) => setExample(e.target.value)}
                    className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground/70 focus-visible:ring-blue-500"
                    rows={2}
                  />
                </div>

                {/* IPA & Word Type */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="ipa" className="text-muted-foreground">
                      {isRTL ? "الكتابة الصوتية IPA (اختياري)" : "IPA Transcription (Optional)"}
                    </Label>
                    <Input
                      id="ipa"
                      dir="ltr"
                      type="text"
                      placeholder="e.g. əˈɡriː"
                      value={ipa}
                      onChange={(e) => setIpa(e.target.value)}
                      className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground/70 focus-visible:ring-blue-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label id="word-type-label" className="text-muted-foreground">
                      {isRTL ? "نوع الكلمة (اختياري)" : "Word Type (Optional)"}
                    </Label>
                    <Select name="wordType" value={wordType} onValueChange={setWordType}>
                      <SelectTrigger id="word-type" aria-labelledby="word-type-label" className="w-full bg-muted/50 border-border text-foreground">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border-border text-popover-foreground max-h-72">
                        <SelectItem value="N/A">
                          {isRTL ? "غير محدد / عبارة" : "N/A / Unspecified"}
                        </SelectItem>
                        {CANONICAL_WORD_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {formatWordTypeOptionLabel(type, isRTL)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Category */}
                <div className="space-y-2" ref={catContainerRef}>
                  <Label htmlFor="category" className="text-muted-foreground">
                    {isRTL ? "التصنيف / الموضوع (اختياري)" : "Category / Topic (Optional)"}
                  </Label>
                  <div className="relative">
                    <Input
                      id="category"
                      type="text"
                      placeholder={isRTL ? "مثال: عمل، سفر" : "e.g. Business, Travel"}
                      value={category}
                      onChange={(e) => {
                        setCategory(e.target.value);
                        setShowCategorySuggestions(true);
                      }}
                      onFocus={() => setShowCategorySuggestions(true)}
                      className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground/70 focus-visible:ring-blue-500 pe-10 font-outfit"
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      aria-label={isRTL ? "عرض اقتراحات التصنيف" : "Show category suggestions"}
                      onClick={() => setShowCategorySuggestions(!showCategorySuggestions)}
                      className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-transform duration-200"
                      style={{ transform: `translateY(-50%) ${showCategorySuggestions ? "rotate(180deg)" : ""}` }}
                    >
                      <ChevronDown className="size-4" />
                    </button>

                    {showCategorySuggestions && (
                      <div className="absolute z-50 w-full mt-2 top-full start-0 bg-popover/95 backdrop-blur-md border border-border rounded-xl shadow-2xl max-h-60 overflow-y-auto p-1.5 space-y-0.5 custom-scrollbar">
                        {filteredSuggestedCategories.length > 0 ? (
                          filteredSuggestedCategories.map((c) => (
                            <button
                              key={c}
                              type="button"
                              className="w-full text-start px-3.5 py-2.5 text-sm rounded-lg text-foreground hover:bg-accent hover:text-accent-foreground transition-all duration-200 flex items-center justify-between font-outfit select-none"
                              onClick={() => {
                                setCategory(c);
                                setShowCategorySuggestions(false);
                              }}
                            >
                              <span>{c}</span>
                              {category === c && <Check className="size-4 text-blue-600 dark:text-blue-400" />}
                            </button>
                          ))
                        ) : (
                          <div className="px-3.5 py-2.5 text-xs text-muted-foreground italic font-outfit">
                            {isRTL
                              ? `اضغط Enter أو اكتب لإضافة تصنيف مخصص "${category}"`
                              : `Press Enter/Type to add custom category "${category}"`}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Conclusions */}
                <div className="space-y-2">
                  <Label htmlFor="conclusions" className="text-muted-foreground">
                    {isRTL ? "ملاحظات القواعد / نصائح التذكر (اختياري)" : "Conclusions / Grammar Notes (Optional)"}
                  </Label>
                  <Textarea
                    id="conclusions"
                    placeholder={isRTL ? "أضف نصائح شخصية، تذكيرات، أو ملاحظات قواعدية..." : "Add personal tips, reminders, or grammar notes..."}
                    value={conclusions}
                    onChange={(e) => setConclusions(e.target.value)}
                    className="bg-muted/50 border-border text-foreground placeholder:text-muted-foreground/70 focus-visible:ring-blue-500"
                    rows={3}
                  />
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex gap-4 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/cards")}
                className="flex-1 border-border bg-muted hover:bg-accent text-foreground"
              >
                {isRTL ? "إلغاء" : "Cancel"}
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="flex-[2] bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold shadow-md shadow-blue-600/20"
              >
                <Save className="size-4 me-2" />
                {loading ? (isRTL ? "جاري الحفظ..." : "Saving...") : (isRTL ? "حفظ البطاقة" : "Save Card")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
