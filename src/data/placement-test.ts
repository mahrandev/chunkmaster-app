/**
 * IMMUTABILITY CONTRACT — DO NOT MODIFY RELEASED FORMS (`form_a` through `form_d`):
 * `PlacementQuestionReview` (Answer Key) is reconstructed dynamically on the server
 * via `getPlacementFormById(formId)` + persisted `submittedAnswers` on historical
 * `TestAttempt` records.
 *
 * Production forms are stored encrypted in `src/data/placement-forms.enc.json`
 * and decrypted on the server using `PLACEMENT_BANK_KEY`. When the key is unset
 * (open-source forks, local dev without secrets, CI), the public synthetic demo
 * bank in `src/data/placement-demo.ts` is served automatically.
 */
import type { PlacementTestForm } from "./placement-types";
import {
  getPlacementFormById,
  getPlacementForms,
  isProductionPlacementBankLoaded,
  pickNextPlacementForm,
} from "@/lib/placement-bank.server";

export {
  placementFormIds,
  stripAnswersForClient,
  type CefrLevel,
  type ClientPlacementListeningClip,
  type ClientPlacementMcqQuestion,
  type ClientPlacementReadingPassage,
  type ClientPlacementTestPaper,
  type ExamRecording,
  type PlacementFormId,
  type PlacementListeningClip,
  type PlacementMcqQuestion,
  type PlacementReadingPassage,
  type PlacementScene,
  type PlacementTestForm,
  type PlacementWritingTask,
} from "./placement-types";

export {
  getPlacementFormById,
  getPlacementForms,
  isProductionPlacementBankLoaded,
  pickNextPlacementForm,
};

export const PLACEMENT_FORMS: readonly PlacementTestForm[] = new Proxy(
  [] as readonly PlacementTestForm[],
  {
    get(_target, prop) {
      const forms = getPlacementForms();
      const value = Reflect.get(forms, prop, forms);
      return typeof value === "function" ? value.bind(forms) : value;
    },
    has(_target, prop) {
      return Reflect.has(getPlacementForms(), prop);
    },
    ownKeys() {
      return Reflect.ownKeys(getPlacementForms());
    },
    getOwnPropertyDescriptor(_target, prop) {
      return Reflect.getOwnPropertyDescriptor(getPlacementForms(), prop);
    },
  }
);
