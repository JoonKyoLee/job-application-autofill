import { isScanResult, type ScanRequest } from "./messages.ts";

const button = document.querySelector<HTMLButtonElement>("#scan")!;
const output = document.querySelector<HTMLParagraphElement>("#result")!;

button.addEventListener("click", async () => {
  button.disabled = true;
  output.textContent = "확인하는 중입니다.";
  output.textContent = await requestScan();
  button.disabled = false;
});

async function requestScan(): Promise<string> {
  const failed = "확인하지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요.";
  try {
    const response: unknown = await chrome.runtime.sendMessage({ type: "scan" } satisfies ScanRequest);
    if (!isScanResult(response)) return failed;
    if (response.ok) return `입력 칸 ${response.fieldCount}개를 찾았습니다.`;
    return response.reason === "not-allowed" ? "지원하지 않는 사이트입니다." : failed;
  } catch {
    return failed;
  }
}
