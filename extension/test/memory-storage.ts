import type { Storage } from "../src/storage.ts";

// chrome.storage처럼 값을 복사해 보관한다
export class MemoryStorage implements Storage {
  readonly items = new Map<string, unknown>();

  async get(key: string): Promise<unknown> {
    return structuredClone(this.items.get(key));
  }
  async set(key: string, value: unknown): Promise<void> {
    this.items.set(key, JSON.parse(JSON.stringify(value)));
  }
  async remove(key: string): Promise<void> {
    this.items.delete(key);
  }
}
