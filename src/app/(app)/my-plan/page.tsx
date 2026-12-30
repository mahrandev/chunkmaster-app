import type { Metadata } from "next";
import { PlanClient } from "@/components/study-plan/plan-client";

export const metadata: Metadata = {
  title: "Your Study Plan",
  robots: { index: false, follow: false },
};

export default function StudyPlanPage() {
  return <PlanClient />;
}
