"use client";

import { useState, useEffect } from "react";
import { getGuestDb, type GuestCard } from "@/lib/db/guest-db";
import { CardsClient } from "./cards-client";

export function CardsGuestClient() {
  const [cards, setCards] = useState<GuestCard[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadCards() {
    try {
      const db = getGuestDb();
      const allCards = await db.guestCards.orderBy("chunk").toArray();
      const cats = [...new Set(allCards.map((c) => c.category).filter(Boolean) as string[])].sort();
      // Serialize dates for CardsClient compatibility
      const serialized = allCards.map((c) => ({
        ...c,
        userId: "guest",
        due: c.due,
        lastReview: c.lastReview ?? null,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      }));
      setCards(serialized);
      setCategories(cats);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadCards(); }, []);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 bg-muted rounded w-40" />
        <div className="h-10 bg-muted/60 rounded border border-border/60" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-40 bg-muted/40 rounded-xl border border-border/60" />
          ))}
        </div>
      </div>
    );
  }

  return <CardsClient initialCards={cards} categories={categories} isGuest />;
}
