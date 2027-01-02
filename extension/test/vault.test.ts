import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";
import { encrypt, parse, serialize } from "../src/encryption.ts";
import { importKey } from "../src/key.ts";
import { Session } from "../src/session.ts";
import { Vault } from "../src/vault.ts";
import { MemoryStorage } from "./memory-storage.ts";

const PASSWORD = "Tr7#kQz9!m";
const profile = JSON.parse(
  readFileSync(new URL("../../shared/examples/profile-full.json", import.meta.url), "utf8"),
);

let local: MemoryStorage;
let memory: MemoryStorage;
let now: number;
let vault: Vault;

// 저장소는 그대로 두고 새로 만들면 service worker가 다시 시작된 것과 같다
const startWorker = () =>
  new Vault(
    local,
    new Session(memory, { create: async () => {}, clear: async () => true }, () => now),
  );

beforeEach(() => {
  local = new MemoryStorage();
  memory = new MemoryStorage();
  now = 1_000_000;
  vault = startWorker();
});

const failure = (reason: string) => ({ ok: false, reason });
const success = { ok: true, value: undefined };

test("저장하고 잠근 뒤 비밀번호로 다시 연다", async () => {
  assert.equal(await vault.status(), "empty");
  assert.deepEqual(await vault.create(PASSWORD, profile), success);
  assert.equal(await vault.status(), "unlocked");

  await vault.lock();
  assert.equal(await vault.status(), "locked");
  assert.deepEqual(await vault.unlock(PASSWORD), success);
  assert.deepEqual(await vault.load(), { ok: true, value: profile });
});

test("저장된 데이터에 평문과 비밀번호가 없다", async () => {
  await vault.create(PASSWORD, profile);
  const stored = [...local.items.values()];
  const { ciphertext, ...rest } = stored[0] as Record<string, string>;
  const text = JSON.stringify(stored) + Buffer.from(ciphertext!, "base64").toString("utf8");
  for (const secret of ["길동", "gildong", "01000000000", "schemaVersion", PASSWORD]) {
    assert.equal(text.includes(secret), false, secret);
  }
  assert.deepEqual(Object.keys(rest).sort(), ["formatVersion", "iterations", "iv", "salt"]);

  const key = (memory.items.get("session") as { key: string }).key;
  assert.equal(text.includes(key), false, "키");
  assert.equal(JSON.stringify([...memory.items]).includes(PASSWORD), false, "메모리의 비밀번호");
});

test("틀린 비밀번호로는 열리지 않는다", async () => {
  await vault.create(PASSWORD, profile);
  await vault.lock();
  assert.deepEqual(await vault.unlock("Tr7#kQz9!n"), failure("unlock-failed"));
  assert.equal(await vault.status(), "locked");
});

test("잠긴 뒤에는 읽거나 저장할 수 없다", async () => {
  await vault.create(PASSWORD, profile);
  const before = await local.get("profile");
  await vault.lock();
  assert.equal(memory.items.size, 0);
  assert.deepEqual(await vault.load(), failure("locked"));
  assert.deepEqual(await vault.save(profile), failure("locked"));
  assert.deepEqual(await local.get("profile"), before);
});

test("15분 동안 쓰지 않으면 잠긴다", async () => {
  await vault.create(PASSWORD, profile);
  now += 15 * 60_000;
  await vault.lockIfIdle();
  assert.equal(memory.items.size, 0);
  assert.deepEqual(await vault.load(), failure("locked"));
});

test("알람이 울려도 그사이 썼다면 잠그지 않는다", async () => {
  await vault.create(PASSWORD, profile);
  now += 14 * 60_000;
  await vault.load();
  now += 60_000;
  await vault.lockIfIdle();
  assert.equal(await vault.status(), "unlocked");
});

test("service worker가 다시 시작돼도 잠금 해제가 유지된다", async () => {
  await vault.create(PASSWORD, profile);
  assert.deepEqual(await startWorker().load(), { ok: true, value: profile });
});

test("브라우저를 닫으면 잠긴다", async () => {
  await vault.create(PASSWORD, profile);
  memory = new MemoryStorage();
  assert.deepEqual(await startWorker().load(), failure("locked"));
});

test("고친 프로필을 저장하고 같은 비밀번호로 연다", async () => {
  await vault.create(PASSWORD, profile);
  const changed = { ...profile, personal: { ...profile.personal, mobilePhone: "01011111111" } };
  assert.deepEqual(await vault.save(changed), success);
  await vault.lock();
  await vault.unlock(PASSWORD);
  assert.deepEqual(await vault.load(), { ok: true, value: changed });
});

test("약한 비밀번호와 잘못된 프로필은 저장하지 않는다", async () => {
  assert.deepEqual(await vault.create("Password1!", profile), failure("weak-password"));
  assert.deepEqual(await vault.create(PASSWORD, {}), failure("invalid-profile"));
  assert.equal(local.items.size, 0);

  await vault.create(PASSWORD, profile);
  assert.deepEqual(await vault.save({}), failure("invalid-profile"));
  assert.deepEqual(await vault.load(), { ok: true, value: profile });
});

test("이미 저장한 프로필을 새 비밀번호로 덮어쓰지 않는다", async () => {
  await vault.create(PASSWORD, profile);
  await vault.lock();
  assert.deepEqual(await vault.create("other#Kq83!zv", profile), failure("already-exists"));
  assert.deepEqual(await vault.unlock(PASSWORD), success);
});

test("바뀐 데이터는 읽거나 덮어쓰지 않는다", async () => {
  await vault.create(PASSWORD, profile);
  const stored = (await local.get("profile")) as Record<string, unknown>;

  const changed = { ...stored, ciphertext: Buffer.alloc(64).toString("base64") };
  await local.set("profile", changed);
  assert.deepEqual(await vault.load(), failure("corrupted"));
  assert.deepEqual(await vault.save(profile), failure("corrupted"));
  assert.deepEqual(await local.get("profile"), changed);
  assert.deepEqual(await vault.unlock(PASSWORD), failure("unlock-failed"));

  await local.set("profile", { ...stored, iterations: 1 });
  assert.deepEqual(await vault.unlock(PASSWORD), failure("corrupted"));
});

test("풀었어도 스키마에 맞지 않는 데이터는 돌려주지 않는다", async () => {
  await vault.create(PASSWORD, profile);
  const { key } = memory.items.get("session") as { key: string };
  const { params } = parse(await local.get("profile"))!;
  const newer = JSON.stringify({ ...profile, schemaVersion: 2 });
  await local.set("profile", serialize(await encrypt((await importKey(key))!, params, newer)));
  assert.deepEqual(await vault.load(), failure("corrupted"));
});

test("불러오는 중에 잠가도 키가 되살아나지 않는다", async () => {
  await vault.create(PASSWORD, profile);
  await Promise.all([vault.load(), vault.lock(), vault.load()]);
  assert.equal(memory.items.size, 0);
  assert.equal(await vault.status(), "locked");
});

test("프로필이 없으면 열 수 없다", async () => {
  assert.deepEqual(await vault.unlock(PASSWORD), failure("empty"));
  assert.deepEqual(await vault.load(), failure("locked"));
});
