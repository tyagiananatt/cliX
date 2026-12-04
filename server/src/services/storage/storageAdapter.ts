import fs from 'fs';
import path from 'path';
import { env } from '../../config/env.js';

export interface StorageAdapter {
  saveFile(localTempPath: string, targetFilename: string, folder: 'uploads' | 'exports'): Promise<{
    path: string;
    url: string;
  }>;
  deleteFile(filePath: string): Promise<void>;
}

class LocalStorageAdapter implements StorageAdapter {
  async saveFile(
    localTempPath: string,
    targetFilename: string,
    folder: 'uploads' | 'exports'
  ): Promise<{ path: string; url: string }> {
    const destDir = folder === 'uploads' ? env.uploadsDir : env.exportsDir;
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }
    const destPath = path.join(destDir, targetFilename);
    if (path.resolve(localTempPath) !== path.resolve(destPath)) {
      fs.copyFileSync(localTempPath, destPath);
    }
    return {
      path: destPath,
      url: `/${folder}/${targetFilename}`,
    };
  }

  async deleteFile(filePath: string): Promise<void> {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

// Cloud object storage adapter stub (ready for S3 / GCS / R2)
class CloudStorageAdapter implements StorageAdapter {
  private fallback = new LocalStorageAdapter();

  async saveFile(
    localTempPath: string,
    targetFilename: string,
    folder: 'uploads' | 'exports'
  ): Promise<{ path: string; url: string }> {
    // In production, upload to S3/R2/GCS bucket and return CDN URL
    return this.fallback.saveFile(localTempPath, targetFilename, folder);
  }

  async deleteFile(filePath: string): Promise<void> {
    return this.fallback.deleteFile(filePath);
  }
}

export const storageAdapter: StorageAdapter =
  env.storageDriver === 'cloud' ? new CloudStorageAdapter() : new LocalStorageAdapter();
