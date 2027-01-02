export type Bytes = Uint8Array<ArrayBuffer>;

// 저장소에는 바이트를 그대로 넣을 수 없어 base64 문자열로 바꾼다
export function toBase64(bytes: Bytes): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function fromBase64(text: string): Bytes | undefined {
  try {
    return Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
  } catch {
    return undefined;
  }
}
