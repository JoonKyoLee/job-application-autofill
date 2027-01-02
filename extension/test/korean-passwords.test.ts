import assert from "node:assert/strict";
import { test } from "node:test";
import { KOREAN_PASSWORDS, toKeystrokes } from "../src/korean-passwords.ts";

test("한글을 두벌식 자판의 영문 키로 바꾼다", () => {
  const cases = {
    안녕하세요: "dkssudgktpdy",
    비밀번호: "qlalfqjsgh",
    꽃: "Rhc",
    값: "rkqt",
    의왕: "dmldhkd",
    "봄 2027!": "qha 2027!",
  };
  for (const [text, keys] of Object.entries(cases)) assert.equal(toKeystrokes(text), keys, text);
});

test("자모가 나뉜 한글도 같은 키로 바꾼다", () => {
  assert.equal(toKeystrokes("안녕".normalize("NFD")), "dkssud");
});

test("사전에는 소문자만 겹치지 않게 넣는다", () => {
  for (const word of KOREAN_PASSWORDS) assert.equal(word, word.toLowerCase());
  assert.equal(new Set(KOREAN_PASSWORDS).size, KOREAN_PASSWORDS.length);
});
