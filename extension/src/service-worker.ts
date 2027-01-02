import { isAllowedUrl } from "./allowed-hosts.ts";
import {
  isFromPopup,
  isScanRequest,
  isScanResult,
  type CountFieldsRequest,
  type ScanResult,
} from "./messages.ts";
import { LOCK_ALARM, Session } from "./session.ts";
import { restrictStorage } from "./storage.ts";
import { handleVaultRequest, isVaultRequest } from "./vault-messages.ts";
import { Vault } from "./vault.ts";

const local = restrictStorage(chrome.storage.local);
const session = restrictStorage(chrome.storage.session);
const vault = new Vault(local.storage, new Session(session.storage, chrome.alarms));

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!isFromPopup(sender, chrome.runtime.id)) return;

  let response: Promise<unknown>;
  if (isScanRequest(message)) response = scanActiveTab();
  else if (isVaultRequest(message)) response = handleVaultRequest(vault, message);
  else return;

  response.then(sendResponse, () => sendResponse({ ok: false, reason: "failed" }));
  return true; // 응답을 나중에 보낸다
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === LOCK_ALARM) void vault.lockIfIdle();
});

async function scanActiveTab(): Promise<ScanResult> {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab?.id === undefined || !isAllowedUrl(tab.url)) return { ok: false, reason: "not-allowed" };

  // 저장소를 막기 전에는 페이지에 스크립트를 넣지 않는다
  await Promise.all([local.restricted, session.restricted]);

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
