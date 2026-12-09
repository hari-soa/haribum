import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, resolve } from "node:path";

const allowedTypes = new Map<string, "image" | "video">([
  ["image/jpeg", "image"],
  ["image/png", "image"],
  ["image/gif", "image"],
  ["image/webp", "image"],
  ["video/mp4", "video"],
  ["video/quicktime", "video"],
  ["video/webm", "video"],
]);

const storageKeyPattern = /^[0-9a-f-]{36}(?:\.[a-z0-9]{1,8})?$/i;

export interface MediaStorage {
  save(data: Buffer, originalName: string): Promise<string>;
  read(storageKey: string): Promise<Buffer>;
  remove(storageKey: string): Promise<void>;
}

export const mediaTypeForContentType = (contentType: string): "image" | "video" | null =>
  allowedTypes.get(contentType) ?? null;

export const contentMatchesType = (data: Buffer, contentType: string): boolean => {
  if (contentType === "image/jpeg") {
    return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }
  if (contentType === "image/png") {
    return data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (contentType === "image/gif") {
    return data.subarray(0, 6).toString("ascii") === "GIF87a" || data.subarray(0, 6).toString("ascii") === "GIF89a";
  }
  if (contentType === "image/webp") {
    return data.subarray(0, 4).toString("ascii") === "RIFF" && data.subarray(8, 12).toString("ascii") === "WEBP";
  }
  if (contentType === "video/mp4" || contentType === "video/quicktime") {
    return data.subarray(4, 8).toString("ascii") === "ftyp";
  }
  if (contentType === "video/webm") {
    return data.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  }
  return false;
};

export const createLocalMediaStorage = (rootPath: string): MediaStorage => {
  const root = resolve(rootPath);
  return {
    save: async (data, originalName) => {
      const candidateExtension = extname(originalName).toLowerCase();
      const extension = /^\.[a-z0-9]{1,8}$/.test(candidateExtension) ? candidateExtension : "";
      const storageKey = `${randomUUID()}${extension}`;
      const target = resolve(root, storageKey);
      if (dirname(target) !== root) {
        throw new Error("Invalid media storage key");
      }
      await mkdir(root, { recursive: true });
      await writeFile(target, data, { flag: "wx" });
      return storageKey;
    },
    read: async (storageKey) => {
      if (basename(storageKey) !== storageKey || !storageKeyPattern.test(storageKey)) {
        throw new Error("Invalid media storage key");
      }
      return readFile(join(root, storageKey));
    },
    remove: async (storageKey) => {
      if (basename(storageKey) !== storageKey || !storageKeyPattern.test(storageKey)) {
        throw new Error("Invalid media storage key");
      }
      await unlink(join(root, storageKey)).catch((error: unknown) => {
        if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "ENOENT") {
          throw error;
        }
      });
    },
  };
};

export const createMediaStorage = (provider: string, rootPath: string): MediaStorage => {
  if (provider === 'local') {
    return createLocalMediaStorage(rootPath);
  }
  throw new Error(`Unsupported MEDIA_STORAGE provider: ${provider}`);
};

export const originalNameForStorage = (name: string): string => {
  const sanitized = name.replace(/[\\/]/g, "_").replace(/[\u0000-\u001f]/g, "").trim();
  return sanitized.slice(-180) || "upload";
};
