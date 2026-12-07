import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildMediaCategoryFromMime,
  sanitizeSvgContent,
} from '../shared/cmsLogic';
import type { MediaCategory } from '../shared/cmsTypes';

export const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB hard ceiling

export interface StoredFileDescriptor {
  filename: string;
  relativePath: string;
  url: string;
  category: MediaCategory;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  sha256: string;
  providerName: string;
}

export interface MediaStorageProvider {
  readonly name: string;
  saveBuffer(params: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
  }): Promise<StoredFileDescriptor>;
  replaceBuffer(params: {
    existingRelativeUrl: string;
    buffer: Buffer;
    originalName: string;
    mimeType: string;
  }): Promise<StoredFileDescriptor>;
  deleteByUrl(url: string): Promise<void>;
}

export function ensureUploadsDirectories(): void {
  for (const sub of ['image', 'audio', 'video'] as const) {
    const dir = path.join(UPLOADS_ROOT, sub);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

export function resolveSafeUploadPath(relativeUrl: string): string | null {
  if (!relativeUrl.startsWith('/uploads/')) return null;
  const subPath = relativeUrl.slice('/uploads/'.length);
  if (!subPath || subPath.includes('..') || path.isAbsolute(subPath)) {
    return null;
  }
  const resolved = path.resolve(UPLOADS_ROOT, subPath);
  if (!resolved.startsWith(UPLOADS_ROOT + path.sep)) {
    return null;
  }
  return resolved;
}

function matchesMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 4) return ext === '.svg';
  switch (ext) {
    case '.png':
      return (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47
      );
    case '.jpg':
    case '.jpeg':
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case '.gif':
      return buf.subarray(0, 3).toString('ascii') === 'GIF';
    case '.webp':
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case '.svg': {
      const head = buf.subarray(0, 1024).toString('utf8').trim().toLowerCase();
      return head.includes('<svg');
    }
    case '.wav':
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WAVE'
      );
    case '.ogg':
      return buf.subarray(0, 4).toString('ascii') === 'OggS';
    case '.flac':
      return buf.subarray(0, 4).toString('ascii') === 'fLaC';
    case '.mp3':
      return (
        buf.subarray(0, 3).toString('ascii') === 'ID3' ||
        (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
      );
    case '.mp4':
    case '.m4a':
    case '.mov':
      return (
        buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp'
      );
    case '.webm':
      return (
        buf[0] === 0x1a &&
        buf[1] === 0x45 &&
        buf[2] === 0xdf &&
        buf[3] === 0xa3
      );
    default:
      return false;
  }
}

export function extractImageDimensions(
  buf: Buffer,
  ext: string,
): { width: number | null; height: number | null } {
  try {
    if (ext === '.png' && buf.length >= 24) {
      return {
        width: buf.readUInt32BE(16),
        height: buf.readUInt32BE(20),
      };
    }
    if (ext === '.gif' && buf.length >= 10) {
      return {
        width: buf.readUInt16LE(6),
        height: buf.readUInt16LE(8),
      };
    }
    if ((ext === '.jpg' || ext === '.jpeg') && buf.length >= 4) {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) break;
        const marker = buf[i + 1];
        if (marker >= 0xc0 && marker <= 0xc3 && i + 8 < buf.length) {
          return {
            height: buf.readUInt16BE(i + 5),
            width: buf.readUInt16BE(i + 7),
          };
        }
        const segLen = buf.readUInt16BE(i + 2);
        if (segLen < 2) break;
        i += 2 + segLen;
      }
    }
    if (ext === '.webp' && buf.length >= 30) {
      const chunk = buf.subarray(12, 16).toString('ascii');
      if (chunk === 'VP8X') {
        const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        return { width: w, height: h };
      }
    }
  } catch {
    // fallback cleanly
  }
  return { width: null, height: null };
}

export class LocalDiskStorageProvider implements MediaStorageProvider {
  readonly name = 'local-disk';

  async saveBuffer(params: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
  }): Promise<StoredFileDescriptor> {
    ensureUploadsDirectories();

    if (!params.buffer || params.buffer.length === 0) {
      throw new Error('Uploaded file is empty.');
    }
    if (params.buffer.length > MAX_UPLOAD_BYTES) {
      throw new Error('File exceeds the 50 MB server upload limit.');
    }

    const ext = path.extname(params.originalName || '').toLowerCase();
    const category = buildMediaCategoryFromMime(params.mimeType, ext);
    if (!category) {
      throw new Error(
        'Unsupported or disallowed file type. Allowed: JPG, PNG, WebP, GIF, SVG, MP3, WAV, OGG, FLAC, MP4, WebM.',
      );
    }

    if (!matchesMagicBytes(params.buffer, ext)) {
      throw new Error(
        `File signature does not match declared ${ext} format.`,
      );
    }

    let finalBuffer = params.buffer;
    if (ext === '.svg') {
      const cleanedSvg = sanitizeSvgContent(params.buffer.toString('utf8'));
      finalBuffer = Buffer.from(cleanedSvg, 'utf8');
    }

    const baseSlug =
      path
        .basename(params.originalName, ext)
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || 'asset';
    const uniqueSuffix = crypto.randomBytes(4).toString('hex');
    const safeFilename = `${baseSlug}-${uniqueSuffix}${ext}`;
    const targetDir = path.join(UPLOADS_ROOT, category);
    const resolvedTarget = path.resolve(targetDir, safeFilename);

    if (!resolvedTarget.startsWith(targetDir + path.sep)) {
      throw new Error('Invalid destination path.');
    }

    await fs.promises.writeFile(resolvedTarget, finalBuffer);

    const sha256 = crypto
      .createHash('sha256')
      .update(finalBuffer)
      .digest('hex');
    const dims =
      category === 'image'
        ? extractImageDimensions(finalBuffer, ext)
        : { width: null, height: null };

    return {
      filename: safeFilename,
      relativePath: `${category}/${safeFilename}`,
      url: `/uploads/${category}/${safeFilename}`,
      category,
      mimeType: params.mimeType,
      extension: ext,
      sizeBytes: finalBuffer.length,
      width: dims.width,
      height: dims.height,
      sha256,
      providerName: this.name,
    };
  }

  async replaceBuffer(params: {
    existingRelativeUrl: string;
    buffer: Buffer;
    originalName: string;
    mimeType: string;
  }): Promise<StoredFileDescriptor> {
    const saved = await this.saveBuffer({
      buffer: params.buffer,
      originalName: params.originalName,
      mimeType: params.mimeType,
    });
    if (params.existingRelativeUrl !== saved.url) {
      await this.deleteByUrl(params.existingRelativeUrl);
    }
    return saved;
  }

  async deleteByUrl(url: string): Promise<void> {
    const safePath = resolveSafeUploadPath(url);
    if (!safePath) return;
    try {
      if (fs.existsSync(safePath)) {
        await fs.promises.unlink(safePath);
      }
    } catch {
      // ignore missing file cleanup error
    }
  }
}

export const mediaStorage: MediaStorageProvider = new LocalDiskStorageProvider();
