import { decrypt, encrypt, parse, serialize, type Encrypted } from "./encryption.ts";
import { createKeyParams, deriveKey, type KeyParams } from "./key.ts";
import { measurePassword } from "./password.ts";
import { isProfile, type Profile } from "./profile.ts";
import type { Session } from "./session.ts";
import type { Storage } from "./storage.ts";

const PROFILE_KEY = "profile";

export type VaultStatus = "empty" | "locked" | "unlocked";

export type VaultFailure =
  | "weak-password"
  | "invalid-profile"
  | "already-exists"
  | "empty"
  | "locked"
  | "unlock-failed" // 비밀번호가 틀렸거나 데이터가 바뀜
  | "corrupted";

export type VaultResult<T = undefined> = { ok: true; value: T } | { ok: false; reason: VaultFailure };

const DONE: VaultResult = { ok: true, value: undefined };

// 프로필을 암호화해 저장하고, 잠금이 풀려 있을 때만 꺼낸다
export class Vault {
  readonly #storage: Storage;
  readonly #session: Session;
  #last: Promise<unknown> = Promise.resolve();

  constructor(storage: Storage, session: Session) {
    this.#storage = storage;
    this.#session = session;
  }

  status(): Promise<VaultStatus> {
    return this.#inOrder(async () => {
      if ((await this.#storage.get(PROFILE_KEY)) === undefined) return "empty";
      return (await this.#session.isOpen()) ? "unlocked" : "locked";
    });
  }

  create(password: string, profile: unknown): Promise<VaultResult> {
    return this.#inOrder(async () => {
      // 이미 있으면 덮어쓰지 않는다. 비밀번호를 모르는 사람이 프로필을 지울 수 있기 때문이다
      if ((await this.#storage.get(PROFILE_KEY)) !== undefined) return fail("already-exists");
      if (measurePassword(password) === "weak") return fail("weak-password");
      if (!isProfile(profile)) return fail("invalid-profile");

      const params = createKeyParams();
      const key = await deriveKey(password, params);
      await this.#write(key, params, profile);
      await this.#session.open(key);
      return DONE;
    });
  }

  unlock(password: string): Promise<VaultResult> {
    return this.#inOrder(async () => {
      const stored = await this.#read();
      if (!stored.ok) return stored;
      const key = await deriveKey(password, stored.value.params);
      if ((await decrypt(key, stored.value)) === undefined) return fail("unlock-failed");
      await this.#session.open(key);
      return DONE;
    });
  }

  lock(): Promise<void> {
    return this.#inOrder(() => this.#session.close());
  }

  // 알람이 울리는 사이에 다시 썼다면 잠그지 않는다
  async lockIfIdle(): Promise<void> {
    await this.#inOrder(() => this.#session.isOpen());
  }

  load(): Promise<VaultResult<Profile>> {
    return this.#inOrder(async () => {
      const key = await this.#session.useKey();
      if (!key) return fail("locked");
      const stored = await this.#read();
      if (!stored.ok) return stored;
      const profile = parseJson(await decrypt(key, stored.value));
      return isProfile(profile) ? { ok: true, value: profile } : fail("corrupted");
    });
  }

  save(profile: unknown): Promise<VaultResult> {
    return this.#inOrder(async () => {
      const key = await this.#session.useKey();
      if (!key) return fail("locked");
      if (!isProfile(profile)) return fail("invalid-profile");
      const stored = await this.#read();
      if (!stored.ok) return stored;
      // 지금 키로 풀리지 않는 데이터를 덮어쓰면 비밀번호로 다시 열 수 없게 된다
      if ((await decrypt(key, stored.value)) === undefined) return fail("corrupted");
      await this.#write(key, stored.value.params, profile);
      return DONE;
    });
  }

  async #read(): Promise<VaultResult<Encrypted>> {
    const value = await this.#storage.get(PROFILE_KEY);
    if (value === undefined) return fail("empty");
    const stored = parse(value);
    return stored ? { ok: true, value: stored } : fail("corrupted");
  }

  async #write(key: CryptoKey, params: KeyParams, profile: Profile): Promise<void> {
    await this.#storage.set(PROFILE_KEY, serialize(await encrypt(key, params, JSON.stringify(profile))));
  }

  // 잠그는 도중에 다른 요청이 키를 다시 저장하지 않도록 요청을 차례로 처리한다
  #inOrder<T>(task: () => Promise<T>): Promise<T> {
    const result = this.#last.then(task);
    this.#last = result.catch(() => {});
    return result;
  }
}

function fail(reason: VaultFailure): { ok: false; reason: VaultFailure } {
  return { ok: false, reason };
}

function parseJson(text: string | undefined): unknown {
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
