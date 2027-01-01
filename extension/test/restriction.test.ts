import assert from "node:assert/strict";
import { test } from "node:test";
import { mentionsRestriction } from "../src/restriction.ts";

test("자동 입력을 제한하는 안내를 찾는다", () => {
  const notices = [
    "매크로 사용을 금지합니다.",
    "자동 입력을 금지합니다.",
    "자동완성 사용은 자제해 주세요.",
    "자동 기입하지 마십시오.",
    "자동화 프로그램을 이용한 작성은 자제해 주세요.",
    "자동화된 수단으로 접속하면 지원이 취소될 수 있습니다.",
    "비정상적인 접근(자동 입력 프로그램 등)이 확인되면 도움을 드릴 수 없습니다.",
    "브라우저 확장 프로그램을\n  사용하지 마십시오.",
  ];
  for (const notice of notices) assert.equal(mentionsRestriction(notice), true, notice);
});

test("제한과 관계없는 글에서는 멈추지 않는다", () => {
  const texts = [
    "",
    "중복 지원은 불가합니다. 연락 가능한 이메일을 입력해 주세요.",
    "자동화된 결정에 대해 거부하거나 설명을 요구할 수 있으며 일부 권리는 제한됩니다.",
    "주소는 자동 입력되며 수정이 불가합니다.",
    "자동 입력이 불가능한 경우 직접 입력해 주세요.",
    "담당 업무: 사내 업무 자동화 프로그램 개발 및 운영",
    `매크로 활용 능력 우대${" ".repeat(3)}${"가".repeat(100)} 중복 지원 불가`,
  ];
  for (const text of texts) assert.equal(mentionsRestriction(text), false, text);
});
