-- AlterTable
ALTER TABLE "Card"
ADD COLUMN IF NOT EXISTS "meaningAr" TEXT;

-- AlterTable
ALTER TABLE "UserPreference"
ADD COLUMN IF NOT EXISTS "showArabicAlways" BOOLEAN NOT NULL DEFAULT false;
