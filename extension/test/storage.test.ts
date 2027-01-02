import assert from "node:assert/strict";
import { test } from "node:test";
import { restrictStorage } from "../src/storage.ts";

function fakeArea(setAccessLevel: (options: unknown) => Promise<void>) {
  const calls: string[] = [];
  const area = {
    setAccessLevel,
    get: async (key: string) => (calls.push("get"), { [key]: 1 }),
    set: async () => void calls.push("set"),
    remove: async () => void calls.push("remove"),
  } as unknown as Parameters<typeof restrictStorage>[0];
  return { area, calls };
}

test("content script의 접근을 막은 뒤에 저장소를 쓴다", async () => {
  let resolve = () => {};
  const promise = new Promise<void>((done) => (resolve = done));
  const levels: unknown[] = [];
  const { area, calls } = fakeArea((options) => (levels.push(options), promise));
  const { storage } = restrictStorage(area);

  const reading = storage.get("profile");
  await new Promise(setImmediate);
  assert.deepEqual(levels, [{ accessLevel: "TRUSTED_CONTEXTS" }]);
  assert.deepEqual(calls, []);

  resolve();
  assert.equal(await reading, 1);
});

test("접근을 막지 못하면 읽거나 쓰지 않는다", async () => {
  const { area, calls } = fakeArea(() => Promise.reject(new Error("실패")));
  const { storage } = restrictStorage(area);
  await assert.rejects(storage.get("profile"));
  await assert.rejects(storage.set("profile", 1));
  await assert.rejects(storage.remove("profile"));
  assert.deepEqual(calls, []);
});
