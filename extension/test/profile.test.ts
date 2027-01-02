import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { isProfile } from "../src/profile.ts";

const readExample = (name: string) =>
  JSON.parse(readFileSync(new URL(`../../shared/examples/${name}.json`, import.meta.url), "utf8"));

test("스키마에 맞는 프로필을 받는다", () => {
  assert.equal(isProfile(readExample("profile-minimal")), true);
  assert.equal(isProfile(readExample("profile-full")), true);
});

test("스키마에 맞지 않는 프로필을 거부한다", () => {
  const profile = readExample("profile-full");
  const invalid = {
    "빈 객체": {},
    "모르는 버전": { ...profile, schemaVersion: 2 },
    "정의하지 않은 항목": { ...profile, residentNumber: "000000-0000000" },
    "없는 날짜": { ...profile, personal: { ...profile.personal, birthDate: "2001-02-29" } },
    "이메일 형식이 아님": { ...profile, personal: { ...profile.personal, email: "gildong" } },
  };
  for (const [name, value] of Object.entries(invalid)) assert.equal(isProfile(value), false, name);
  assert.equal(isProfile(undefined), false);
});
