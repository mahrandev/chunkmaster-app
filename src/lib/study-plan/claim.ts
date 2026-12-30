import { GUEST_PLACEMENT_STORAGE_KEY } from "@/lib/share-utils";

type Outcome = "saved" | "failed" | "missing";
let lastSync: { userId: string; outcome: Outcome } | undefined;
const eventName = "study-plan-claim-ended";

export function finishPlacementSync(userId: string, outcome: Outcome) {
  if (outcome !== "missing" || lastSync?.userId !== userId)
    lastSync = { userId, outcome };
  window.dispatchEvent(new Event(eventName));
}

// AuthSync may finish before the plan page mounts or after its first render.
export async function awaitPlacementSync(
  userId: string,
  signal: AbortSignal,
): Promise<Outcome> {
  try {
    if (!localStorage.getItem(GUEST_PLACEMENT_STORAGE_KEY)) {
      return lastSync?.userId === userId ? lastSync.outcome : "missing";
    }
  } catch {
    return "failed";
  }
  return new Promise((resolve) => {
    const end = () => {
      clearTimeout(timer);
      window.removeEventListener(eventName, end);
      signal.removeEventListener("abort", end);
      resolve(lastSync?.userId === userId ? lastSync.outcome : "failed");
    };
    const timer = setTimeout(end, 5000);
    signal.addEventListener("abort", end, { once: true });
    window.addEventListener(eventName, end);
  });
}
