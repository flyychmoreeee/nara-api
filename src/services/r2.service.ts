import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import crypto from 'crypto';
import path from 'path';
import { env } from '../config/env';

class R2Service {
  private client: S3Client | null = null;

  public isConfigured(): boolean {
    return Boolean(
      env.r2.accountId &&
        env.r2.accessKeyId &&
        env.r2.secretAccessKey &&
        env.r2.bucketName &&
        env.r2.publicUrl
    );
  }

  private getClient(): S3Client {
    if (!this.isConfigured()) {
      throw new Error(
        'Cloudflare R2 belum dikonfigurasi. Lengkapi R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, dan R2_PUBLIC_URL di .env'
      );
    }

    if (!this.client) {
      this.client = new S3Client({
        region: 'auto',
        endpoint: `https://${env.r2.accountId}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId: env.r2.accessKeyId,
          secretAccessKey: env.r2.secretAccessKey,
        },
      });
    }

    return this.client;
  }

  /**
   * Upload any file buffer to a specified folder in Cloudflare R2 and return its public URL
   */
  public async uploadFile(file: Express.Multer.File, folder: string): Promise<string> {
    const client = this.getClient();
    const ext = path.extname(file.originalname || '').toLowerCase() || this.mimeToExt(file.mimetype);
    const uniqueId = crypto.randomUUID();
    const cleanFolder = folder.replace(/^\/+|\/+$/g, '');
    const key = `${cleanFolder}/${Date.now()}-${uniqueId}${ext}`;

    await client.send(
      new PutObjectCommand({
        Bucket: env.r2.bucketName,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );

    return `${env.r2.publicUrl}/${key}`;
  }

  /**
   * Upload a receipt image buffer to Cloudflare R2 and return its public URL
   */
  public async uploadReceipt(file: Express.Multer.File): Promise<string> {
    return this.uploadFile(file, 'receipts');
  }

  /**
   * Upload an announcement attachment (PDF or image) to Cloudflare R2 and return its public URL
   */
  public async uploadAnnouncementAttachment(file: Express.Multer.File): Promise<string> {
    return this.uploadFile(file, 'announcements');
  }

  /**
   * Delete an existing object from Cloudflare R2 by its public URL or object key
   */
  public async deleteFile(urlOrKey: string | null | undefined): Promise<void> {
    if (!urlOrKey || !this.isConfigured()) return;

    const key = this.extractKey(urlOrKey);
    if (!key) return;

    try {
      const client = this.getClient();
      await client.send(
        new DeleteObjectCommand({
          Bucket: env.r2.bucketName,
          Key: key,
        })
      );
    } catch (err) {
      console.warn(`[R2] Failed to delete object "${key}":`, err);
    }
  }

  /**
   * Delete an existing receipt image from Cloudflare R2
   */
  public async deleteReceipt(urlOrKey: string | null | undefined): Promise<void> {
    return this.deleteFile(urlOrKey);
  }

  private extractKey(urlOrKey: string): string | null {
    const trimmed = urlOrKey.trim();
    if (!trimmed) return null;

    if (/^https?:\/\//i.test(trimmed)) {
      if (env.r2.publicUrl && trimmed.startsWith(env.r2.publicUrl)) {
        return trimmed.slice(env.r2.publicUrl.length).replace(/^\/+/, '');
      }
      try {
        const parsed = new URL(trimmed);
        return parsed.pathname.replace(/^\/+/, '');
      } catch {
        return null;
      }
    }

    return trimmed.replace(/^\/+/, '');
  }

  private mimeToExt(mime: string): string {
    switch (mime) {
      case 'application/pdf':
        return '.pdf';
      case 'image/png':
        return '.png';
      case 'image/webp':
        return '.webp';
      case 'image/jpeg':
      case 'image/jpg':
      default:
        return '.jpg';
    }
  }
}

export const r2Service = new R2Service();
