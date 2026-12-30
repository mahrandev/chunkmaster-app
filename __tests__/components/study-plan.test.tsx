// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/components/shared/language-context";
import {
  AuthModalProvider,
  useAuthModal,
} from "@/components/shared/auth-modal-context";
import { PlanInvite } from "@/components/study-plan/plan-invite";
import { Survey } from "@/components/study-plan/survey";
import { PlanReader } from "@/components/study-plan/plan-reader";
import { makeSchedule } from "@/lib/study-plan/schedule";
import {
  exampleAnswers,
  exampleCoach,
  exampleLevelMeta,
  exampleV1Plan,
} from "../helpers/study-plan";
import {
  awaitPlacementSync,
  finishPlacementSync,
} from "@/lib/study-plan/claim";
import { GUEST_PLACEMENT_STORAGE_KEY } from "@/lib/share-utils";

// LanguageProvider normally reads the session from the root layout.
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
}));
afterEach(() => {
  cleanup();
  localStorage.clear();
});

it("waits for pending placement claims and recognises an already saved guest result", async () => {
  const signal = new AbortController().signal;
  localStorage.setItem(GUEST_PLACEMENT_STORAGE_KEY, "pending");
  const pending = awaitPlacementSync("owner", signal);
  localStorage.removeItem(GUEST_PLACEMENT_STORAGE_KEY);
  finishPlacementSync("owner", "saved");
  expect(await pending).toBe("saved");
  expect(await awaitPlacementSync("owner", signal)).toBe("saved");
  expect(await awaitPlacementSync("another", signal)).toBe("missing");
});

it("presents the fluent Arabic questionnaire with the saved exam instead of self-rating", () => {
  document.cookie = "chunkmaster_language=ar; path=/";
  render(
    <LanguageProvider defaultLocale="ar">
      <Survey
        pending={false}
        submit={vi.fn()}
        placement={{
          id: "placement",
          level: "A2",
          date: "2026-01-01",
          estimated: true,
        }}
      />
    </LanguageProvider>,
  );
  expect(screen.getByText(/نتيجة تحديد المستوى/).textContent).toContain("A2");
  expect(
    screen.getByText("ما هدفك الأساسي خلال الأشهر الثلاثة القادمة؟"),
  ).toBeTruthy();
  document.cookie = "chunkmaster_language=en; path=/";
});

function LoginState() {
  const { isOpen, returnToPlan, closeModal } = useAuthModal();
  return isOpen && returnToPlan ? (
    <button onClick={closeModal}>Cancel plan login</button>
  ) : null;
}

it("lets a guest cancel Google sign-in without entering the survey", () => {
  render(
    <LanguageProvider>
      <AuthModalProvider>
        <PlanInvite guest />
        <LoginState />
      </AuthModalProvider>
    </LanguageProvider>,
  );
  fireEvent.click(screen.getByText("Make Me a Plan"));
  fireEvent.click(screen.getByText("Cancel plan login"));
  expect(screen.queryByText("Cancel plan login")).toBeNull();
  expect(screen.getByText("Make Me a Plan")).toBeTruthy();
});

it("walks through the streamlined v2 survey with placement shortcut and waits for explicit confirmation", () => {
  const submit = vi.fn();
  render(
    <LanguageProvider>
      <Survey placement={null} submit={submit} pending={false} />
    </LanguageProvider>,
  );
  expect(
    document.querySelector('a[href="/tests"]')?.textContent,
  ).toContain("Take the Placement Test");

  const click = (name: string) => fireEvent.click(screen.getByText(name));
  for (const option of [
    "I follow simple everyday sentences but struggle with fast speech",
    "Use English for work and interviews",
    "Client calls and meetings",
    "I understand but freeze or translate when speaking",
    "Busy schedule and limited time",
    "4 days per week",
    "30 minutes — balanced & ideal",
    "Mostly in quiet places — keep practice silent",
  ]) {
    click(option);
    click("Continue");
  }
  click("Check your answers");
  expect(submit).not.toHaveBeenCalled();
  click("Make Me a Plan");
  expect(submit).toHaveBeenCalledWith({
    choices: {
      level: "A2",
      goal: "work",
      work: "calls",
      obstacle: "speaking_freeze",
      barrier: "time",
      daysPerWeek: "4",
      minutesPerDay: "30",
      speakingMode: "quiet",
    },
    note: "",
  });
});

it("renders the Arabic v2 plan with numbered days, immersion examples, continuity rules, playbook and a later tip", () => {
  const plan = makeSchedule(
    exampleCoach(4),
    exampleAnswers({ speakingMode: "solo" }),
    "ar",
    exampleLevelMeta({ needsPlacementCheck: true }),
  );
  render(
    <LanguageProvider>
      <PlanReader
        plan={plan}
        state={{
          status: "active",
          enabled: true,
          plan,
          renewAt: null,
          discord: false,
          placement: null,
          tip: { en: "Listen twice." },
        }}
      />
    </LanguageProvider>,
  );
  expect(screen.getByRole("article").getAttribute("dir")).toBe("rtl");
  expect(screen.getAllByText("اليوم الأول")).toHaveLength(3);
  expect(screen.getByText(/I'm going to pour myself a cup of tea\./)).toBeTruthy();
  expect(screen.getByText("قواعد ذهبية للاستمرارية")).toBeTruthy();
  expect(screen.getByText("كيف تذاكر على كل قسم في ChunkMaster؟")).toBeTruthy();
  expect(screen.getByText("Listen twice.")).toBeTruthy();
  expect(document.querySelector('a[href="/api/discord/open"]')).toBeNull();
});

it("adds optional partner links only alongside speaking tasks in v2 plans", () => {
  const plan = makeSchedule(
    exampleCoach(4),
    exampleAnswers({ speakingMode: "partner" }),
    "en",
    exampleLevelMeta(),
  );
  render(
    <LanguageProvider>
      <PlanReader
        plan={plan}
        state={{
          status: "active",
          enabled: true,
          plan,
          renewAt: null,
          discord: true,
          placement: null,
          tip: null,
        }}
      />
    </LanguageProvider>,
  );
  const links = document.querySelectorAll('a[href="/api/discord/open"]');
  expect(links).toHaveLength(3);
  links.forEach((link) =>
    expect(link.closest("li")?.textContent).toContain("warm-up questions"),
  );
  expect(screen.getAllByText("Practise alone")).toHaveLength(3);
});

it("still renders legacy v1 plans cleanly without crashing", () => {
  const legacy = exampleV1Plan();
  render(
    <LanguageProvider>
      <PlanReader
        plan={legacy}
        state={{
          status: "active",
          enabled: true,
          plan: legacy,
          renewAt: null,
          discord: false,
          placement: null,
          tip: null,
        }}
      />
    </LanguageProvider>,
  );
  expect(screen.getByText("Legacy focus summary.")).toBeTruthy();
  expect(screen.getAllByText("Saturday")).toHaveLength(3);
});
