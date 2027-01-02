import assert from "node:assert/strict";
import { test } from "node:test";
import { handleVaultRequest, isVaultRequest, type VaultRequest } from "../src/vault-messages.ts";
import type { Vault } from "../src/vault.ts";

const requests: VaultRequest[] = [
  { type: "vault-status" },
  { type: "create-vault", password: "password", profile: {} },
  { type: "unlock-vault", password: "password" },
  { type: "lock-vault" },
  { type: "load-profile" },
  { type: "save-profile", profile: {} },
];

test("정해진 형식의 요청만 받는다", () => {
  for (const request of requests) assert.equal(isVaultRequest(request), true, request.type);
  const invalid = [
    undefined,
    null,
    "load-profile",
    {},
    { type: "scan" },
    { type: "unlock-vault" },
    { type: "unlock-vault", password: 1 },
    { type: "create-vault", password: "password" },
    { type: "create-vault", profile: {} },
    { type: "save-profile" },
  ];
  for (const message of invalid) assert.equal(isVaultRequest(message), false, JSON.stringify(message));
});

test("요청을 알맞은 동작으로 연결한다", async () => {
  const calls: unknown[][] = [];
  const record =
    (name: string, result?: unknown) =>
    async (...args: unknown[]) => (calls.push([name, ...args]), result);
  const done = { ok: true, value: undefined };
  const vault = {
    status: record("status", "locked"),
    create: record("create", done),
    unlock: record("unlock", done),
    lock: record("lock"),
    load: record("load", done),
    save: record("save", done),
  } as unknown as Vault;

  const responses = [];
  for (const request of requests) responses.push(await handleVaultRequest(vault, request));
  assert.deepEqual(responses[0], { ok: true, value: "locked" });
  for (const response of responses.slice(1)) assert.deepEqual(response, done);
  assert.deepEqual(calls, [
    ["status"],
    ["create", "password", {}],
    ["unlock", "password"],
    ["lock"],
    ["load"],
    ["save", {}],
  ]);
});
