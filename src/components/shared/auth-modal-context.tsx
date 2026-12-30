"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

interface AuthModalContextType {
  isOpen: boolean;
  promptReason: string | null;
  returnToPlan: boolean;
  openPlanLogin: (reason: string) => void;
  openModal: (reason?: unknown) => void;
  closeModal: () => void;
}

const AuthModalContext = createContext<AuthModalContextType | undefined>(undefined);

export function AuthModalProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [returnToPlan, setReturnToPlan] = useState(false);
  const [promptReason, setPromptReason] = useState<string | null>(null);

  const openModal = (reason?: unknown) => {
    setReturnToPlan(false);
    setPromptReason(typeof reason === "string" && reason.trim() ? reason.trim() : null);
    setIsOpen(true);
  };
  const openPlanLogin = (reason: string) => {
    setPromptReason(reason);
    setReturnToPlan(true);
    setIsOpen(true);
  };
  const closeModal = () => {
    setIsOpen(false);
    setPromptReason(null);
  };

  // Check URL query parameters client-side to see if we need to open the auth modal.
  // Using native window.location.search here avoids de-optimizing the parent layout
  // with Next.js useSearchParams Suspense boundaries.
  useEffect(() => {
    if (typeof window !== "undefined") {
      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.get("auth") === "show") {
        const timer = setTimeout(() => setIsOpen(true), 0);
        // Clean URL parameters gracefully without page refresh
        const cleanSearch = window.location.search
          .replace(/[?&]auth=show/, "")
          .replace(/^&/, "?");
        const newUrl = window.location.pathname + (cleanSearch === "?" ? "" : cleanSearch);
        window.history.replaceState({}, "", newUrl);
        return () => clearTimeout(timer);
      }
    }
  }, []);

  return (
    <AuthModalContext.Provider value={{ isOpen, promptReason, openModal, closeModal, returnToPlan, openPlanLogin }}>
      {children}
    </AuthModalContext.Provider>
  );
}

export function useAuthModal() {
  const context = useContext(AuthModalContext);
  if (!context) {
    throw new Error("useAuthModal must be used within an AuthModalProvider");
  }
  return context;
}
