export type HostRule =
  | { kind: "exact"; host: string }
  // 회사마다 서브도메인이 다른 채용 플랫폼용. 도메인 자체의 허용 여부는 따로 정한다
  | { kind: "subdomains"; domain: string; includeApex: boolean };

export const ALLOWED_HOSTS: readonly HostRule[] = [
  { kind: "subdomains", domain: "incruit.com", includeApex: false },
  { kind: "subdomains", domain: "recruiter.co.kr", includeApex: false },
];

export function isAllowedUrl(
  value: string | undefined,
  rules: readonly HostRule[] = ALLOWED_HOSTS,
): boolean {
  if (value === undefined || !URL.canParse(value)) return false;

  const url = new URL(value);
  // 기본 포트(443)면 port가 빈 문자열이다
  if (url.protocol !== "https:" || url.port !== "") return false;

  return rules.some((rule) => matches(url.hostname, rule));
}

function matches(hostname: string, rule: HostRule): boolean {
  if (rule.kind === "exact") return hostname === rule.host;
  if (hostname === rule.domain) return rule.includeApex;
  // 점까지 비교해야 evil-example.com이 example.com으로 통과하지 않는다
  return hostname.endsWith(`.${rule.domain}`);
}
