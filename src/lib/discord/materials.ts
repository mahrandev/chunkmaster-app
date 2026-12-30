import { z } from "zod";
import { snowflake } from "./config";
import { materialWords, wordHeader, wordsId } from "./material-words";
import { message, type Reply } from "./practice-commands";

export const MAX_PDF_BYTES = 10 * 1024 * 1024;
const ALLOWED_ATTACHMENT_HOSTS = new Set(["cdn.discordapp.com", "media.discordapp.net"]);
const PDF_MAGIC = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]); // "%PDF-"

export type ResolvedAttachment = {
  id: string;
  filename: string;
  size: number;
  url: string;
  content_type?: string;
};

export type PublishMaterialJob = {
  kind: "publish-material";
  user: string;
  lessonTitle: string;
  notes: string;
  words?: string;
  attachment: ResolvedAttachment;
};

export function isAllowedAttachmentUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === "https:" &&
      ALLOWED_ATTACHMENT_HOSTS.has(parsed.hostname.toLowerCase()) &&
      !parsed.username &&
      !parsed.password &&
      !parsed.port &&
      parsed.pathname.startsWith("/attachments/")
    );
  } catch {
    return false;
  }
}

export function validatePdfAttachment(att?: ResolvedAttachment): string | null {
  if (!att) return "Attach a PDF file to publish.";
  if (!Number.isInteger(att.size) || att.size <= 0 || att.size > MAX_PDF_BYTES) {
    return "The PDF must be between 1 byte and 10 MB.";
  }
  if (!att.filename.toLowerCase().endsWith(".pdf")) {
    return "Only PDF files (.pdf) are allowed.";
  }
  if (att.content_type && !att.content_type.toLowerCase().startsWith("application/pdf")) {
    return "Only PDF files (application/pdf) are allowed.";
  }
  if (!isAllowedAttachmentUrl(att.url)) {
    return "Unsupported attachment source. Upload the PDF directly through Discord.";
  }
  return null;
}

export function sanitizePdfFilename(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .replace(/[^\w.-]/g, "_")
    .replace(/^\.+/, "")
    .slice(0, 100);
  if (!cleaned) return "session-material.pdf";
  const withExt = cleaned.toLowerCase().endsWith(".pdf") ? cleaned : cleaned.slice(0, 96) + ".pdf";
  return withExt.length <= 4 ? "session-material.pdf" : withExt;
}

async function readBoundedBytes(res: Response): Promise<Uint8Array<ArrayBuffer> | null> {
  const headerLength = res.headers.get("content-length");
  if (headerLength !== null) {
    const parsed = Number(headerLength);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_PDF_BYTES) {
      await res.body?.cancel().catch(() => undefined);
      return null;
    }
  }
  const reader = res.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_PDF_BYTES) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  if (total === 0) return null;
  const buf = new ArrayBuffer(total);
  const out = new Uint8Array(buf);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

const postedMessageSchema = z.object({ id: snowflake });

export async function publishMaterial(
  job: PublishMaterialJob,
  c: {
    guildId: string;
    bot: string;
    materialsChannelId: string;
    apiBase?: string;
    timeouts?: { downloadMs?: number; uploadMs?: number };
  },
): Promise<Reply> {
  const invalid = validatePdfAttachment(job.attachment);
  if (invalid) return message(invalid);

  const downloadMs = c.timeouts?.downloadMs ?? 12000;
  const uploadMs = c.timeouts?.uploadMs ?? 15000;
  const apiBase = (c.apiBase ?? "https://discord.com/api/v10").replace(/\/+$/, "");

  let download: Response;
  try {
    download = await fetch(job.attachment.url, {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(downloadMs),
    });
  } catch {
    return message("Could not download the uploaded PDF from Discord. Try again.");
  }
  if (!download.ok) {
    return message("Could not download the uploaded PDF from Discord. Try again.");
  }

  const bytes = await readBoundedBytes(download);
  if (!bytes) {
    return message("The PDF must be between 1 byte and 10 MB.");
  }
  const hasPdfMagic =
    bytes.byteLength >= PDF_MAGIC.byteLength &&
    PDF_MAGIC.every((b, idx) => bytes[idx] === b);
  if (!hasPdfMagic) {
    return message("The uploaded file is not a valid PDF.");
  }

  const pack = job.words ? materialWords(job.words) : null;
  if (job.words && !pack) return message("Invalid vocabulary list. Check the words and try again.");
  const content = ["**Session Material · " + job.lessonTitle + "**", job.notes]
    .filter(Boolean)
    .join("\n\n") + (pack ? wordHeader + pack.text : "");
  const components = pack ? [{ type: 1, components: [{
    type: 2, style: 1, label: "Add to My Cards (" + pack.cards.length + ")", custom_id: wordsId(pack.text),
  }] }] : [];
  const filename = sanitizePdfFilename(job.attachment.filename);
  const form = new FormData();
  form.set(
    "payload_json",
    JSON.stringify({ content, components, allowed_mentions: { parse: [] } }),
  );
  form.set(
    "files[0]",
    new Blob([bytes], { type: "application/pdf" }),
    filename,
  );

  let post: Response;
  try {
    post = await fetch(
      apiBase + "/channels/" + c.materialsChannelId + "/messages",
      {
        method: "POST",
        headers: { Authorization: "Bot " + c.bot },
        body: form,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(uploadMs),
      },
    );
  } catch {
    return message("Failed to publish the PDF to the materials channel. Check bot permissions and retry.");
  }
  if (!post.ok) {
    return message("Discord rejected the upload to the materials channel. Check Send Messages and Attach Files permissions.");
  }

  let posted: z.infer<typeof postedMessageSchema>;
  try {
    posted = postedMessageSchema.parse(await post.json());
  } catch {
    return message("The PDF may have been posted, but confirmation could not be read. Check the materials channel.");
  }

  const url =
    "https://discord.com/channels/" +
    c.guildId +
    "/" +
    c.materialsChannelId +
    "/" +
    posted.id;
  return message(
    "Published **" + job.lessonTitle + "** to <#" + c.materialsChannelId + ">.\n" + url,
  );
}
