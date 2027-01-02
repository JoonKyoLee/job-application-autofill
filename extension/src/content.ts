import { isAllowedUrl } from "./allowed-hosts.ts";
import { countFields } from "./fields.ts";
import { isCountFieldsRequest, isFromExtensionPage, type ScanResult } from "./messages.ts";
import { mentionsRestriction, readNoticeText } from "./restriction.ts";

declare global {
  var contentScriptReady: boolean | undefined;
}

// 버튼을 누를 때마다 주입되므로 리스너가 겹치지 않게 한 번만 등록한다.
// 이 변수는 익스텐션 전용 영역(isolated world)에 있어 페이지가 바꿀 수 없다
if (!globalThis.contentScriptReady) {
  globalThis.contentScriptReady = true;

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!isFromExtensionPage(sender, chrome.runtime.id) || !isCountFieldsRequest(message)) return;
    sendResponse(scan());
  });
}

function scan(): ScanResult {
  // service worker가 확인한 뒤 페이지가 이동했을 수 있어 실행 중인 문서에서 다시 확인한다
  if (!isAllowedUrl(location.href)) return { ok: false, reason: "not-allowed" };
  if (mentionsRestriction(readNoticeText(document))) return { ok: false, reason: "restricted" };
  return { ok: true, fieldCount: countFields(document) };
}
