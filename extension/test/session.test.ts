import assert from "node:assert/strict";
import { test } from "node:test";
import { createKeyParams, deriveKey, exportKey } from "../src/key.ts";
import { Session } from "../src/session.ts";
import { MemoryStorage } from "./memory-storage.ts";

const MINUTE = 60_000;
const key = await deriveKey("password", createKeyParams());

async function openSession() {
  const storage = new MemoryStorage();
  const alarms = new Map<string, number>();
  const clock = { now: 1_000_000 };
  const session = new Session(
    storage,
    {
      create: async (name, { delayInMinutes }) => void alarms.set(name, clock.now + delayInMinutes * MINUTE),
      clear: async (name) => alarms.delete(name),
    },
    () => clock.now,
  );
  await session.open(key);
  return { session, storage, alarms, clock };
}

test("열려 있는 동안 같은 키를 돌려준다", async () => {
  const { session } = await openSession();
  assert.equal(await exportKey((await session.useKey())!), await exportKey(key));
});

test("닫으면 키와 알람을 지운다", async () => {
  const { session, storage, alarms } = await openSession();
  await session.close();
  assert.equal(await session.useKey(), undefined);
  assert.equal(storage.items.size, 0);
  assert.equal(alarms.size, 0);
});

test("15분 동안 쓰지 않으면 키를 지운다", async () => {
  const { session, storage, clock } = await openSession();
  clock.now += 15 * MINUTE - 1;
  assert.equal(await session.isOpen(), true);
  clock.now += 1;
  assert.equal(await session.useKey(), undefined);
  assert.equal(storage.items.size, 0);
});

test("키를 쓰면 잠금 시간이 미뤄지고, 상태만 확인하면 미뤄지지 않는다", async () => {
  const { session, alarms, clock } = await openSession();
  clock.now += 10 * MINUTE;
  await session.useKey();
  assert.equal(alarms.get("lock"), clock.now + 15 * MINUTE);

  clock.now += 10 * MINUTE;
  assert.equal(await session.isOpen(), true);
  clock.now += 5 * MINUTE;
  assert.equal(await session.isOpen(), false);
});

test("시계를 뒤로 돌리면 잠근다", async () => {
  const { session, clock } = await openSession();
  clock.now -= 1;
  assert.equal(await session.isOpen(), false);
});
