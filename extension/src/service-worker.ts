import { isAllowedUrl } from "./allowed-hosts.ts";
import {
  isFromPopup,
  isScanRequest,
  isScanResult,
  type CountFieldsRequest,
  type ScanResult,
} from "./messages.ts";

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!isFromPopup(sender, chrome.runtime.id) || !isScanRequest(message)) return;

  scanActiveTab().then(sendResponse, () => {
    sendResponse({ ok: false, reason: "failed" } satisfies ScanResult);
  });
  return true; // 응답을 나중에 보낸다
});

async function scanActiveTab(): Promise<ScanResult> {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab?.id === undefined || !isAllowedUrl(tab.url)) return { ok: false, reason: "not-allowed" };

  // frameIds를 주지 않으면 iframe을 뺀 최상위 문서에만 주입된다
  const [injected] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["content.js"],
  });
  if (injected?.documentId === undefined) return { ok: false, reason: "failed" };

  // 탭이 아니라 주입한 문서를 지정해, 그사이 이동한 다른 페이지로 메시지가 가지 않게 한다
  const response: unknown = await chrome.tabs.sendMessage(
    tab.id,
    { type: "count-fields" } satisfies CountFieldsRequest,
    { documentId: injected.documentId },
  );
  return isScanResult(response) ? response : { ok: false, reason: "failed" };
}
