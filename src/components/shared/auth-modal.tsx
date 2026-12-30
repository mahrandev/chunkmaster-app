"use client";

import React, { useState } from "react";
import { signIn } from "next-auth/react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAuthModal } from "./auth-modal-context";
import { useTranslation } from "@/hooks/use-translation";
import { clearKnownGuestFlag } from "@/components/shared/smart-session-provider";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export function AuthModal() {
  const { isOpen, promptReason, closeModal, returnToPlan } = useAuthModal();
  const { locale, isRTL } = useTranslation();
  
  const [oauthLoading, setOauthLoading] = useState(false);

  // Construct current URL as callback to return user here after authentication
  const callbackUrl = typeof window !== "undefined" 
    ? window.location.pathname + window.location.search
    : "/";

  async function handleGoogleSignIn() {
    setOauthLoading(true);
    try {
      clearKnownGuestFlag();
      await signIn("google", { callbackUrl: returnToPlan ? "/my-plan" : callbackUrl });
    } catch (err) {
      console.error("Failed to sign in with Google:", err);
      toast.error(
        locale === "ar" 
          ? "فشل تسجيل الدخول باستخدام Google. يرجى المحاولة مرة أخرى." 
          : "Google Sign-In failed. Please try again."
      );
      setOauthLoading(false);
    }
  }

  // Static translations matching the mockup text
  const text = {
    title: locale === "ar" ? "تسجيل الدخول أو إنشاء حساب" : "Log in or sign up",
    subtitle: locale === "ar"
      ? "احفظ تقدمك الدراسي، وسلسلة أيامك، وفعّل مساعد المعلم الذكي! ✨"
      : "Save your study progress, streaks, and unlock the AI Tutor Assistant! ✨",
    continueGoogle: locale === "ar" ? "المتابعة باستخدام Google" : "Continue with Google",
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeModal()}>
      <DialogContent 
        showCloseButton={true}
        className="dark bg-[#161616]/95 border-white/[0.08] text-white rounded-[24px] max-w-[400px] w-full p-8 gap-6 backdrop-blur-2xl shadow-2xl transition-all duration-300"
      >
        {/* Glow ambient background inside the modal */}
        <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header Title & Subtitle */}
        <div className={`flex flex-col gap-2 mt-2 ${isRTL ? "text-right" : "text-left"}`}>
          <DialogTitle className="text-2xl font-bold tracking-tight text-white select-none">
            {text.title}
          </DialogTitle>
          <DialogDescription className={promptReason ? "text-xs text-blue-200 leading-relaxed font-medium" : "text-xs text-neutral-400 leading-relaxed font-normal"}>
            {promptReason || text.subtitle}
          </DialogDescription>
        </div>

        {/* Action Buttons & Forms */}
        <div className="flex flex-col gap-4">
          {/* Google Social Login */}
          <Button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={oauthLoading}
            className={`w-full flex items-center justify-center gap-3 bg-[#232323] hover:bg-[#2e2e2e] active:scale-[0.98] border border-white/[0.06] text-white text-sm font-semibold py-6 rounded-full cursor-pointer transition-all duration-200 ${isRTL ? "flex-row-reverse" : "flex-row"}`}
          >
            {oauthLoading ? (
              <Loader2 className="size-4 animate-spin text-neutral-400" />
            ) : (
              <svg className="size-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.114-5.136 4.114-3.41 0-6.19-2.78-6.19-6.19s2.78-6.19 6.19-6.19c1.54 0 2.94.57 4.03 1.5l2.92-2.92C18.66 2.055 15.65 1 12 1 5.925 1 1 5.925 1 12s4.925 11 11 11c6.3 0 10.5-4.43 10.5-10.715 0-.715-.08-1.4-.24-2H12.24z"/>
              </svg>
            )}
            <span>{text.continueGoogle}</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
