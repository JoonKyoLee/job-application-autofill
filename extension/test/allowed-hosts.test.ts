import assert from "node:assert/strict";
import { test } from "node:test";
import { ALLOWED_HOSTS, isAllowedUrl, type HostRule } from "../src/allowed-hosts.ts";

const exact: HostRule[] = [{ kind: "exact", host: "apply.example.com" }];
const subdomains: HostRule[] = [{ kind: "subdomains", domain: "example.com", includeApex: false }];
const withApex: HostRule[] = [{ kind: "subdomains", domain: "example.com", includeApex: true }];

const cases: [name: string, rules: HostRule[], url: string | undefined, expected: boolean][] = [
  ["정확한 호스트", exact, "https://apply.example.com/form?step=1", true],
  ["대문자 호스트", exact, "https://APPLY.EXAMPLE.COM/", true],
  ["목록에 없는 서브도메인", exact, "https://other.example.com/", false],
  ["허용한 호스트의 하위 호스트", exact, "https://a.apply.example.com/", false],
  ["상위 도메인", exact, "https://example.com/", false],

  ["서브도메인", subdomains, "https://a.example.com/", true],
  ["여러 단계 서브도메인", subdomains, "https://a.b.example.com/", true],
  ["허용하지 않은 도메인 자체", subdomains, "https://example.com/", false],
  ["따로 허용한 도메인 자체", withApex, "https://example.com/", true],

  ["뒤에 다른 도메인을 붙인 주소", subdomains, "https://example.com.evil.test/", false],
  ["앞에 글자를 붙인 도메인", subdomains, "https://evil-example.com/", false],
  ["경로에 넣은 도메인", subdomains, "https://evil.test/a.example.com", false],
  ["사용자 정보에 넣은 도메인", subdomains, "https://a.example.com@evil.test/", false],
  ["비슷한 글자(키릴 문자 а)", subdomains, "https://a.ex\u0430mple.com/", false],
  ["http", subdomains, "http://a.example.com/", false],
  ["기본이 아닌 포트", subdomains, "https://a.example.com:8443/", false],
  ["blob 주소", subdomains, "blob:https://a.example.com/id", false],
  ["빈 페이지", subdomains, "about:blank", false],
  ["주소가 아닌 값", subdomains, "a.example.com", false],
  ["읽을 수 없는 주소", subdomains, undefined, false],
];

for (const [name, rules, url, expected] of cases) {
  test(`${expected ? "허용" : "거부"}: ${name}`, () => {
    assert.equal(isAllowedUrl(url, rules), expected);
  });
}

test("내장 허용 목록의 도메인은 소문자 호스트 형식이다", () => {
  for (const rule of ALLOWED_HOSTS) {
    const host = rule.kind === "exact" ? rule.host : rule.domain;
    assert.equal(new URL(`https://${host}`).hostname, host);
    assert.ok(host.includes("."), host);
  }
});
