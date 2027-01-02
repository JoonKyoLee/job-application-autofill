import assert from "node:assert/strict";
import { test } from "node:test";
import { measurePassword } from "../src/password.ts";

test("10자보다 짧으면 약하다", () => {
  assert.equal(measurePassword("Tr7#kQz9!"), "weak");
  assert.notEqual(measurePassword("Tr7#kQz9!m"), "weak");
});

test("문자 종류를 섞어도 흔한 비밀번호는 약하다", () => {
  const passwords = ["Password1!", "Qwer1234!!", "1q2w3e4r5t!", "aaaaaaaaaaaaaaa", "123456789012345", "dragon8421!"];
  for (const password of passwords) assert.equal(measurePassword(password), "weak", password);
});

test("한글을 영문 자판으로 친 흔한 말은 약하다", () => {
  const passwords = [
    "dkssudgktpdy", // 안녕하세요
    "dkssudgktpdy1!",
    "Dkssudgktpdy1!",
    "qlalfqjsgh123", // 비밀번호123
    "tkfkdgody1234", // 사랑해요1234
    "안녕하세요안녕하세요",
  ];
  for (const password of passwords) assert.equal(measurePassword(password), "weak", password);
});

test("문자 종류가 적어도 추측하기 어려우면 받는다", () => {
  // 우산, 자전거, 국수를 영문 자판으로 이어 친 것
  assert.equal(measurePassword("dntkswkwjsrjrnrtn"), "strong");
});
