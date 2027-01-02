import assert from "node:assert/strict";
import { test } from "node:test";
import { areKeyParamsValid, createKeyParams, deriveKey, exportKey, importKey } from "../src/key.ts";

test("같은 비밀번호와 salt로 같은 키를 만든다", async () => {
  const params = createKeyParams();
  const key = await exportKey(await deriveKey("가나다 password", params));
  assert.equal(await exportKey(await deriveKey("가나다 password", params)), key);
  // 자모가 나뉘어 입력돼도 같은 비밀번호다
  assert.equal(await exportKey(await deriveKey("가나다 password".normalize("NFD"), params)), key);
  assert.notEqual(await exportKey(await deriveKey("가나다 passwore", params)), key);
});

test("표준 구현과 같은 키를 만든다", async () => {
  const { pbkdf2Sync } = await import("node:crypto");
  const params = createKeyParams();
  const expected = pbkdf2Sync("password", params.salt, params.iterations, 32, "sha256");
  assert.equal(await exportKey(await deriveKey("password", params)), expected.toString("base64"));
});

test("만들 때마다 salt가 다르고 반복 횟수는 60만 회 이상이다", () => {
  const first = createKeyParams();
  const second = createKeyParams();
  assert.notDeepEqual(first.salt, second.salt);
  assert.ok(first.iterations >= 600_000);
  assert.equal(areKeyParamsValid(first), true);
});

test("범위를 벗어난 반복 횟수와 salt를 거부한다", () => {
  const { salt } = createKeyParams();
  for (const iterations of [0, 1, 599_999, 10_000_001, 600_000.5, NaN, Infinity]) {
    assert.equal(areKeyParamsValid({ salt, iterations }), false, String(iterations));
  }
  assert.equal(areKeyParamsValid({ salt: new Uint8Array(8), iterations: 600_000 }), false);
});

test("길이가 다르거나 읽을 수 없는 키를 거부한다", async () => {
  assert.equal(await importKey("AAAA"), undefined);
  assert.equal(await importKey("!"), undefined);
});
