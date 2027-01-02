import { fromBase64, toBase64, type Bytes } from "./bytes.ts";
import { areKeyParamsValid, type KeyParams } from "./key.ts";

const FORMAT_VERSION = 1;
const IV_BYTES = 12;

export type Encrypted = { params: KeyParams; iv: Bytes; ciphertext: Bytes };

export async function encrypt(key: CryptoKey, params: KeyParams, text: string): Promise<Encrypted> {
  // 같은 키에서 IV가 겹치면 내용이 드러날 수 있어 저장할 때마다 새로 만든다
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: describe(params) },
    key,
    new TextEncoder().encode(text),
  );
  return { params, iv, ciphertext: new Uint8Array(ciphertext) };
}

// 키가 다르거나 데이터가 바뀌었으면 undefined를 돌려준다. 둘 중 무엇인지는 구분할 수 없다
export async function decrypt(key: CryptoKey, data: Encrypted): Promise<string | undefined> {
  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: data.iv, additionalData: describe(data.params) },
      key,
      data.ciphertext,
    );
    return new TextDecoder().decode(plain);
  } catch {
    return undefined;
  }
}

// 암호문과 함께 저장하는 값은 암호화하지 않지만, 바뀌면 복호화에 실패하게 묶는다
function describe({ salt, iterations }: KeyParams): Bytes {
  return new TextEncoder().encode(JSON.stringify([FORMAT_VERSION, iterations, toBase64(salt)]));
}

export function serialize({ params, iv, ciphertext }: Encrypted): Record<string, unknown> {
  return {
    formatVersion: FORMAT_VERSION,
    iterations: params.iterations,
    salt: toBase64(params.salt),
    iv: toBase64(iv),
    ciphertext: toBase64(ciphertext),
  };
}

// 저장소의 값은 바뀌었을 수 있으므로 형식과 범위를 확인하고 쓴다
export function parse(value: unknown): Encrypted | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const record = value as Record<string, unknown>;
  if (record.formatVersion !== FORMAT_VERSION || typeof record.iterations !== "number") return undefined;

  const salt = readBytes(record.salt);
  const iv = readBytes(record.iv);
  const ciphertext = readBytes(record.ciphertext);
  if (!salt || !ciphertext || iv?.length !== IV_BYTES) return undefined;

  const params = { salt, iterations: record.iterations };
  return areKeyParamsValid(params) ? { params, iv, ciphertext } : undefined;
}

function readBytes(value: unknown): Bytes | undefined {
  return typeof value === "string" ? fromBase64(value) : undefined;
}
