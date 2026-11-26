import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export interface StorageAdapter {
  put(key: string, bytes: Buffer): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
}

export function isValidStorageKey(key: string): boolean {
  return /^[A-Za-z0-9_-]{1,80}\.(txt|pdf|bin)$/.test(key);
}

function fullPath(key: string): string {
  if (!isValidStorageKey(key)) throw new Error("Invalid storage key");
  return path.join(process.cwd(), "data", "documents", key);
}

export const localStorage: StorageAdapter = {
  async put(key, bytes) {
    await mkdir(path.join(process.cwd(), "data", "documents"), {
      recursive: true,
    });
    await writeFile(fullPath(key), bytes, { flag: "wx" });
  },
  async get(key) {
    try {
      return await readFile(fullPath(key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  },
  async delete(key) {
    try {
      await unlink(fullPath(key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  },
};

export const storage: StorageAdapter = localStorage;
