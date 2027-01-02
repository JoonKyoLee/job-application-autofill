// 팝업 → service worker
export type ScanRequest = { type: "scan" };

// service worker → content script
export type CountFieldsRequest = { type: "count-fields" };

const FAILURE_REASONS = ["not-allowed", "restricted", "failed"] as const;

export type FailureReason = (typeof FAILURE_REASONS)[number];

export type ScanResult = { ok: true; fieldCount: number } | { ok: false; reason: FailureReason };

type Sender = Pick<chrome.runtime.MessageSender, "id" | "url" | "tab">;

export function isScanRequest(message: unknown): message is ScanRequest {
  return hasType(message, "scan");
}

export function isCountFieldsRequest(message: unknown): message is CountFieldsRequest {
  return hasType(message, "count-fields");
}

// content script는 페이지와 같은 프로세스에서 실행되므로 그 응답도 확인하고 쓴다
export function isScanResult(value: unknown): value is ScanResult {
  if (typeof value !== "object" || value === null || !("ok" in value)) return false;
  if (value.ok === true) {
    return "fieldCount" in value && Number.isSafeInteger(value.fieldCount) && Number(value.fieldCount) >= 0;
  }
  return (
    value.ok === false &&
    "reason" in value &&
    FAILURE_REASONS.some((reason) => reason === value.reason)
  );
}

export function isFromPopup(sender: Sender, extensionId: string): boolean {
  return (
    isFromExtensionPage(sender, extensionId) &&
    sender.url === `chrome-extension://${extensionId}/popup.html`
  );
}

// 탭에서 보낸 메시지에는 tab이 있다. content script가 보낸 메시지를 여기서 거른다
export function isFromExtensionPage(sender: Sender, extensionId: string): boolean {
  return sender.id === extensionId && sender.tab === undefined;
}

function hasType(message: unknown, type: string): boolean {
  return typeof message === "object" && message !== null && "type" in message && message.type === type;
}
