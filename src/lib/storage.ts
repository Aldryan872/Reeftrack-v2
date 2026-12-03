import { del, put } from '@vercel/blob';
import { mkdir, unlink, writeFile } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const SAFE_UPLOAD_FILENAME_RE = /^[0-9a-f-]{36}\.(png|jpg|webp|pdf)$/;

export class UploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadValidationError';
  }
}

export interface UploadedMediaResult {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageUrl: string;
}

/**
 * Authoritative magic-byte sniffer for monitoring uploads.
 * Never trusts client-supplied MIME types or filename extensions.
 */
export function detectAllowedUploadType(
  buffer: Buffer
): { ext: 'png' | 'jpg' | 'webp' | 'pdf'; mime: string } | null {
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { ext: 'pdf', mime: 'application/pdf' };
  }
  return null;
}

export function getLocalMonitoringUploadDir(): string {
  return path.join(process.cwd(), 'storage', 'uploads', 'monitoring');
}

export async function uploadMonitoringFile(file: File): Promise<UploadedMediaResult> {
  if (file.size <= 0) {
    throw new UploadValidationError(`File "${file.name}" is empty.`);
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new UploadValidationError(`File "${file.name}" exceeds the 5 MB upload limit.`);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectAllowedUploadType(buffer);
  if (!detected) {
    throw new UploadValidationError(
      `Unsupported or invalid file content for "${file.name}". Only verified JPG, PNG, WebP, and PDF files are allowed.`
    );
  }

  const displayName =
    path
      .basename(file.name)
      .replace(/[\r\n<>"]/g, '_')
      .slice(0, 120) || `attachment.${detected.ext}`;
  const uniqueName = `${crypto.randomUUID()}.${detected.ext}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`monitoring/${uniqueName}`, buffer, {
      access: 'public',
      contentType: detected.mime,
    });
    return {
      fileName: displayName,
      mimeType: detected.mime,
      sizeBytes: buffer.length,
      storageUrl: blob.url,
    };
  }

  const dir = getLocalMonitoringUploadDir();
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, uniqueName), buffer);

  return {
    fileName: displayName,
    mimeType: detected.mime,
    sizeBytes: buffer.length,
    storageUrl: `/api/uploads/${uniqueName}`,
  };
}

export async function deleteUploadedFile(storageUrl: string): Promise<void> {
  try {
    if (storageUrl.startsWith('/api/uploads/')) {
      const filename = storageUrl.slice('/api/uploads/'.length);
      if (!SAFE_UPLOAD_FILENAME_RE.test(filename)) return;
      await unlink(path.join(getLocalMonitoringUploadDir(), filename));
    } else if (process.env.BLOB_READ_WRITE_TOKEN && storageUrl.startsWith('https://')) {
      await del(storageUrl);
    }
  } catch {
    // Ignore cleanup errors (e.g. file already absent)
  }
}
