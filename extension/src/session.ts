import { exportKey, importKey } from "./key.ts";
import type { Storage } from "./storage.ts";

export const IDLE_LIMIT_MINUTES = 15;
export const LOCK_ALARM = "lock";

const SESSION_KEY = "session";
const IDLE_LIMIT_MS = IDLE_LIMIT_MINUTES * 60 * 1000;

type Alarms = {
  create(name: string, info: { delayInMinutes: number }): Promise<void>;
  clear(name: string): Promise<boolean>;
};

// 잠금이 풀려 있는 동안만 키를 메모리 저장소에 둔다
export class Session {
  readonly #storage: Storage;
  readonly #alarms: Alarms;
  readonly #now: () => number;

  constructor(storage: Storage, alarms: Alarms, now: () => number = Date.now) {
    this.#storage = storage;
    this.#alarms = alarms;
    this.#now = now;
  }

  async open(key: CryptoKey): Promise<void> {
    await this.#keep(await exportKey(key));
  }

  // 키를 쓸 때마다 잠금 시간이 미뤄진다
  async useKey(): Promise<CryptoKey | undefined> {
    const key = await this.#readKey();
    if (key === undefined) return undefined;
    await this.#keep(key);
    return importKey(key);
  }

  async isOpen(): Promise<boolean> {
    return (await this.#readKey()) !== undefined;
  }

  async close(): Promise<void> {
    await this.#storage.remove(SESSION_KEY);
    await this.#alarms.clear(LOCK_ALARM);
  }

  async #keep(key: string): Promise<void> {
    await this.#storage.set(SESSION_KEY, { key, lastUsedAt: this.#now() });
    await this.#alarms.create(LOCK_ALARM, { delayInMinutes: IDLE_LIMIT_MINUTES });
  }

  // 절전 등으로 알람이 늦을 수 있어 읽을 때도 시간을 확인한다
  async #readKey(): Promise<string | undefined> {
    const value = await this.#storage.get(SESSION_KEY);
    if (value === undefined) return undefined;
    const { key, lastUsedAt } = value as { key: string; lastUsedAt: number };
    const idle = this.#now() - lastUsedAt;
    // 시계를 뒤로 돌려 잠금을 미루지 못하게 음수도 만료로 본다
    if (idle >= 0 && idle < IDLE_LIMIT_MS) return key;
    await this.close();
    return undefined;
  }
}
