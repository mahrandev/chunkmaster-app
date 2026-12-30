export const GUEST_PLACEMENT_STORAGE_KEY = "chunkmaster_guest_placement_result";

export interface PublicCertificateSection {
  key: string;
  labelEn: string;
  labelAr: string;
  score: number;
}

export interface PublicCertificateData {
  token: string;
  certificateCode: string;
  holderName: string;
  testType: "PLACEMENT";
  trackKey: string | null;
  titleEn: string;
  titleAr: string;
  cefrLevel: string | null;
  overallScore: number;
  passed: boolean | null;
  sections: PublicCertificateSection[];
  issuedAt: string;
}

export function buildShareUrls({
  url,
  title,
  text,
}: {
  url: string;
  title: string;
  text: string;
}) {
  const safeText = text || title;
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${safeText}\n${url}`)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(safeText)}&url=${encodeURIComponent(url)}`,
  };
}
