import assert from "node:assert/strict";
import { before, test } from "node:test";
import { decrypt, encrypt, parse, serialize } from "../src/encryption.ts";
import { createKeyParams, deriveKey } from "../src/key.ts";

const TEXT = JSON.stringify({ name: "홍길동", phone: "01000000000" });
const params = createKeyParams();
let key: CryptoKey;

before(async () => {
  key = await deriveKey("password", params);
});

const store = async () => serialize(await encrypt(key, params, TEXT));

test("저장한 형식을 읽어 원래 내용으로 되돌린다", async () => {
  const stored = JSON.parse(JSON.stringify(await store()));
  assert.equal(await decrypt(key, parse(stored)!), TEXT);
});

test("같은 내용도 저장할 때마다 IV와 암호문이 다르다", async () => {
  const [first, second] = [await store(), await store()];
  assert.notEqual(first.iv, second.iv);
  assert.notEqual(first.ciphertext, second.ciphertext);
});

test("다른 키로는 풀리지 않는다", async () => {
  const other = await deriveKey("passwore", params);
  assert.equal(await decrypt(other, await encrypt(key, params, TEXT)), undefined);
});

test("한 바이트라도 바뀌면 풀리지 않는다", async () => {
  const flip = (text: unknown) => {
    const bytes = Buffer.from(String(text), "base64");
    bytes[0]! ^= 1;
    return bytes.toString("base64");
  };
  const stored = await store();
  const changed = {
    iv: { ...stored, iv: flip(stored.iv) },
    ciphertext: { ...stored, ciphertext: flip(stored.ciphertext) },
    // 키를 이미 가진 상태에서도 함께 저장한 값이 바뀐 것을 알아챈다
    salt: { ...stored, salt: flip(stored.salt) },
    iterations: { ...stored, iterations: 600_001 },
  };
  for (const [name, value] of Object.entries(changed)) {
    assert.equal(await decrypt(key, parse(value)!), undefined, name);
  }
});

test("형식이 다른 데이터를 거부한다", async () => {
  const stored = await store();
  const invalid = {
    "값이 없음": undefined,
    "객체가 아님": "text",
    "모르는 버전": { ...stored, formatVersion: 2 },
    "낮춘 반복 횟수": { ...stored, iterations: 1 },
    "문자열 반복 횟수": { ...stored, iterations: "600000" },
    "짧은 IV": { ...stored, iv: "AAAA" },
    "base64가 아님": { ...stored, salt: "!" },
    "암호문이 없음": { ...stored, ciphertext: undefined },
  };
  for (const [name, value] of Object.entries(invalid)) assert.equal(parse(value), undefined, name);
});
