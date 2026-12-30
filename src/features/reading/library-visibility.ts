export const HIDDEN_READING_ITEM_IDS = [
  "interpretation_of_dreams",
  "psychology_unconscious",
  "the_little_prince_a1",
  "animal_farm",
  "nineteen_eighty_four",
  "how_to_win_friends",
  "pawns_on_the_chessboard",
  "the_prince",
  "the_crowd",
  "division_of_labour",
  "legal_english_in_action",
  "small_steps_big_days_a1",
  "amazing_animals_planet_a1",
  "prisoner_of_zenda",
] as const;

export function isHiddenReadingItemId(id: string) {
  return (HIDDEN_READING_ITEM_IDS as readonly string[]).includes(id);
}
