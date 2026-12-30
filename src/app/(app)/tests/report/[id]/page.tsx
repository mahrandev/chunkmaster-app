import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { TestReportClient } from "./report-client";

export const metadata: Metadata = {
  title: "تقرير الاختبار التفصيلي | Exam Report",
  description: "تقرير التقييم التفصيلي وملاحظات المصحح الذكي.",
  robots: { index: false, follow: false },
};

interface TestReportPageProps {
  params: Promise<{ id: string }>;
}

export default async function TestReportPage({ params }: TestReportPageProps) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/tests");
  }

  const { id } = await params;
  return <TestReportClient attemptId={id} />;
}
