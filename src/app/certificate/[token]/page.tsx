import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { buildPublicCertificateData } from "@/lib/certificate";
import { absoluteUrl } from "@/lib/seo";
import { CertificateView } from "@/components/tests/certificate-view";

interface CertificatePageProps {
  params: Promise<{ token: string }>;
}

async function getCertificateByToken(token: string) {
  const attempt = await prisma.testAttempt.findUnique({
    where: { shareToken: token },
    select: {
      shareToken: true,
      testType: true,
      trackKey: true,
      cefrLevel: true,
      overallScore: true,
      sectionScores: true,
      details: true,
      createdAt: true,
      user: {
        select: {
          name: true,
        },
      },
    },
  });

  if (!attempt) return null;
  return buildPublicCertificateData(attempt);
}

export async function generateMetadata({
  params,
}: CertificatePageProps): Promise<Metadata> {
  const { token } = await params;
  const certificate = await getCertificateByToken(token);

  if (!certificate) {
    return {
      title: "Certificate Not Found",
      robots: { index: false, follow: false },
    };
  }

  const title = certificate.cefrLevel
    ? `${certificate.holderName} achieved CEFR ${certificate.cefrLevel} (${certificate.overallScore}%)`
    : `${certificate.holderName} scored ${certificate.overallScore}% in ${certificate.titleEn}`;

  const socialTitle = `${title} | ChunkMaster`;

  const description = certificate.cefrLevel
    ? `Verified ChunkMaster CEFR ${certificate.cefrLevel} English assessment certificate (${certificate.overallScore}%). Test your real English level free in 10 minutes — اختبر مستواك مجاناً على ChunkMaster.`
    : `Verified ChunkMaster ${certificate.titleEn} assessment certificate (${certificate.overallScore}%). Challenge yourself free on ChunkMaster.`;

  const shareUrl = absoluteUrl(`/certificate/${certificate.token}`);

  return {
    title,
    description,
    alternates: {
      canonical: `/certificate/${certificate.token}`,
    },
    robots: {
      index: false,
      follow: true,
    },
    openGraph: {
      type: "website",
      url: shareUrl,
      title: socialTitle,
      description,
      siteName: "ChunkMaster",
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
    },
  };
}

export default async function PublicCertificatePage({
  params,
}: CertificatePageProps) {
  const { token } = await params;
  const certificate = await getCertificateByToken(token);

  if (!certificate) {
    notFound();
  }

  const shareUrl = absoluteUrl(`/certificate/${certificate.token}`);
  return <CertificateView certificate={certificate} shareUrl={shareUrl} />;
}
