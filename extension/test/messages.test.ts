import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isCountFieldsRequest,
  isFromExtensionPage,
  isFromPopup,
  isScanRequest,
  isScanResult,
} from "../src/messages.ts";

const id = "a".repeat(32);
const popupUrl = `chrome-extension://${id}/popup.html`;
const tab = { id: 1 } as chrome.tabs.Tab;

test("팝업이 보낸 메시지만 받는다", () => {
  assert.equal(isFromPopup({ id, url: popupUrl }, id), true);
});

test("팝업이 아닌 곳에서 보낸 메시지를 거부한다", () => {
  const otherId = "b".repeat(32);
  const senders = {
    "content script": { id, url: "https://a.example.com/", tab },
    "팝업 주소를 쓴 탭": { id, url: popupUrl, tab },
    "다른 익스텐션": { id: otherId, url: `chrome-extension://${otherId}/popup.html` },
    "익스텐션의 다른 페이지": { id, url: `chrome-extension://${id}/other.html` },
    "주소가 없는 발신자": { id },
    "ID가 없는 발신자": { url: popupUrl },
  };
  for (const [name, sender] of Object.entries(senders)) {
    assert.equal(isFromPopup(sender, id), false, name);
  }
});

test("content script는 탭과 다른 익스텐션이 보낸 메시지를 거부한다", () => {
  assert.equal(isFromExtensionPage({ id }, id), true);
  assert.equal(isFromExtensionPage({ id, tab }, id), false);
  assert.equal(isFromExtensionPage({ id: "b".repeat(32) }, id), false);
});

test("정해진 형식의 요청만 받는다", () => {
  assert.equal(isScanRequest({ type: "scan" }), true);
  assert.equal(isCountFieldsRequest({ type: "count-fields" }), true);
  for (const message of [undefined, null, "scan", {}, { type: "get-profile" }]) {
    assert.equal(isScanRequest(message), false);
    assert.equal(isCountFieldsRequest(message), false);
  }
});

test("정해진 형식의 결과만 받는다", () => {
  assert.equal(isScanResult({ ok: true, fieldCount: 0 }), true);
  assert.equal(isScanResult({ ok: false, reason: "not-allowed" }), true);
  assert.equal(isScanResult({ ok: false, reason: "restricted" }), true);
  const invalid = [
    undefined,
    null,
    { ok: true },
    { ok: true, fieldCount: "3" },
    { ok: true, fieldCount: -1 },
    { ok: true, fieldCount: 1.5 },
    { ok: false },
    { ok: false, reason: "other" },
  ];
  for (const value of invalid) assert.equal(isScanResult(value), false, JSON.stringify(value));
});
