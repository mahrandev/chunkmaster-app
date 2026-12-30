-- Non-unique candidate index. Keep all legacy punctuation variants and FSRS histories.
CREATE INDEX "Card_userId_lookup_idx" ON "Card" ("userId", (left(regexp_replace(lower(translate("chunk" COLLATE "C", U&'\212A', 'k')), U&'[^a-z0-9\0600-\06FF]', '', 'g'), 128)));
