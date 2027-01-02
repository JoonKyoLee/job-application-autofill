import { ZxcvbnFactory } from "@zxcvbn-ts/core";
import { adjacencyGraphs, dictionary } from "@zxcvbn-ts/language-common";
import { KOREAN_PASSWORDS } from "./korean-passwords.ts";

export const MIN_PASSWORD_LENGTH = 10;

export type PasswordStrength = "weak" | "medium" | "strong";

let checker: ZxcvbnFactory | undefined;

// weak이면 잠금 비밀번호로 쓸 수 없다
export function measurePassword(password: string): PasswordStrength {
  if (Array.from(password).length < MIN_PASSWORD_LENGTH) return "weak";

  // 사전이 커서 service worker가 깨어날 때마다 읽지 않고 처음 검사할 때 만든다
  checker ??= new ZxcvbnFactory({
    dictionary: { ...dictionary, korean: KOREAN_PASSWORDS },
    graphs: adjacencyGraphs,
  });
  // 점수는 0~4이고, 3은 추정 시도 횟수가 1억 번 이상이라는 뜻이다
  const { score } = checker.check(password);
  if (score < 3) return "weak";
  return score === 3 ? "medium" : "strong";
}
