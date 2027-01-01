import { isScanResult, type FailureReason, type ScanRequest } from "./messages.ts";

const button = document.querySelector<HTMLButtonElement>("#scan")!;
const output = document.querySelector<HTMLParagraphElement>("#result")!;

const FAILURE_MESSAGES: Record<FailureReason, string> = {
  "not-allowed": "지원하지 않는 사이트입니다.",
  restricted: "자동 입력을 제한하는 안내가 있어 동작하지 않습니다. 지원서의 유의사항을 확인해 주세요.",
  failed: "확인하지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요.",
};

button.addEventListener("click", async () => {
  button.disabled = true;
  output.textContent = "확인하는 중입니다.";
  output.textContent = await requestScan();
  button.disabled = false;
});

async function requestScan(): Promise<string> {
  try {
    const response: unknown = await chrome.runtime.sendMessage({ type: "scan" } satisfies ScanRequest);
    if (!isScanResult(response)) return FAILURE_MESSAGES.failed;
    if (response.ok) return `입력 칸 ${response.fieldCount}개를 찾았습니다.`;
    return FAILURE_MESSAGES[response.reason];
  } catch {
    return FAILURE_MESSAGES.failed;
  }
}
