import React from "react";
import { Languages } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";

interface FloatingSelectionPopupProps {
  selectedChunk: string;
  popupCoords: { top: number; left: number } | null;
  handleSelectionLookup: () => Promise<void>;
}

export function FloatingSelectionPopup({
  selectedChunk,
  popupCoords,
  handleSelectionLookup,
}: FloatingSelectionPopupProps) {
  const { t } = useTranslation();

  if (!selectedChunk || !popupCoords) return null;

  return (
    <button
      onMouseDown={(e) => {
        e.preventDefault();
        handleSelectionLookup();
      }}
      onTouchStart={(e) => {
        e.preventDefault();
        handleSelectionLookup();
      }}
      onClick={(e) => {
        e.preventDefault();
      }}
      style={{
        position: "absolute",
        top: `${popupCoords.top}px`,
        left: `${popupCoords.left}px`,
        transform: "translateX(-50%)",
        zIndex: 100,
      }}
      className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold py-2 px-4 rounded-xl shadow-lg border border-blue-400/20 flex items-center gap-1.5 animate-in fade-in-0 zoom-in-95 cursor-pointer"
    >
      <Languages className="size-3.5" />
      {t("reading.translateSelected")}
    </button>
  );
}
