import { fromBase64, toBase64, type Bytes } from "./bytes.ts";

// 새로 만드는 키의 반복 횟수. 늘려도 기존 프로필은 함께 저장한 횟수로 풀 수 있다
export const ITERATIONS = 600_000;

// 저장된 횟수가 이 범위를 벗어나면 거부한다.
// 낮추면 대입이 쉬워지고, 지나치게 높이면 잠금 해제가 끝나지 않는다
const MIN_ITERATIONS = 600_000;
const MAX_ITERATIONS = 10_000_000;

const SALT_BYTES = 16;
const KEY_BYTES = 32;

export type KeyParams = { salt: Bytes; iterations: number };

export function createKeyParams(): KeyParams {
  return { salt: crypto.getRandomValues(new Uint8Array(SALT_BYTES)), iterations: ITERATIONS };
}

export function areKeyParamsValid({ salt, iterations }: KeyParams): boolean {
  return (
    salt.length === SALT_BYTES &&
    Number.isSafeInteger(iterations) &&
    iterations >= MIN_ITERATIONS &&
    iterations <= MAX_ITERATIONS
  );
}

export async function deriveKey(password: string, { salt, iterations }: KeyParams): Promise<CryptoKey> {
  // 같은 글자도 기기에 따라 다르게 표현될 수 있어 하나로 맞춘다
  const secret = new TextEncoder().encode(password.normalize("NFC"));
  const material = await crypto.subtle.importKey("raw", secret, "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: KEY_BYTES * 8 },
    true, // service worker가 종료돼도 쓸 수 있게 메모리 저장소로 내보낸다
    ["encrypt", "decrypt"],
  );
}

export async function exportKey(key: CryptoKey): Promise<string> {
  return toBase64(new Uint8Array(await crypto.subtle.exportKey("raw", key)));
}

export async function importKey(text: string): Promise<CryptoKey | undefined> {
  const bytes = fromBase64(text);
  if (bytes?.length !== KEY_BYTES) return undefined;
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", true, ["encrypt", "decrypt"]);
}
