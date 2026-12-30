"use client";

import React, { createContext, useContext, useState } from "react";

export type FeedbackCategory = "bug" | "feature" | "general";

interface FeedbackModalContextType {
  isOpen: boolean;
  defaultCategory: FeedbackCategory;
  openFeedbackModal: (category?: FeedbackCategory) => void;
  closeFeedbackModal: () => void;
}

const FeedbackModalContext = createContext<FeedbackModalContextType | undefined>(
  undefined
);

export function FeedbackModalProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [defaultCategory, setDefaultCategory] =
    useState<FeedbackCategory>("general");

  const openFeedbackModal = (category?: FeedbackCategory) => {
    if (
      category === "bug" ||
      category === "feature" ||
      category === "general"
    ) {
      setDefaultCategory(category);
    } else {
      setDefaultCategory("general");
    }
    setIsOpen(true);
  };

  const closeFeedbackModal = () => {
    setIsOpen(false);
  };

  return (
    <FeedbackModalContext.Provider
      value={{ isOpen, defaultCategory, openFeedbackModal, closeFeedbackModal }}
    >
      {children}
    </FeedbackModalContext.Provider>
  );
}

export function useFeedbackModal() {
  const context = useContext(FeedbackModalContext);
  if (!context) {
    throw new Error(
      "useFeedbackModal must be used within a FeedbackModalProvider"
    );
  }
  return context;
}
