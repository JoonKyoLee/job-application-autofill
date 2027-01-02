import assert from "node:assert/strict";
import { test } from "node:test";
import { isSupportedInputType } from "../src/fields.ts";

test("비밀번호와 숨은 칸, 버튼, 파일 첨부는 제외한다", () => {
  for (const type of ["password", "hidden", "submit", "button", "reset", "image", "file"]) {
    assert.equal(isSupportedInputType(type), false, type);
  }
});

test("값을 입력하거나 고르는 칸은 포함한다", () => {
  for (const type of ["text", "email", "tel", "date", "radio", "checkbox", "select-one", "textarea"]) {
    assert.equal(isSupportedInputType(type), true, type);
  }
});
