const TOOL =
  /자동화\s*(?:된\s*)?(?:프로그램|도구|수단|방법|툴)|자동\s*(?:입력|기입|완성)\s*(?:프로그램|도구|기능)|매크로|확장\s*프로그램/g;
const LIMIT =
  /금지|자제|삼가|불가|제한|불이익|비정상|허용하지|(?:사용|이용)할\s*수\s*없|하지\s*(?:마|말|않)|취소|무효/;

// "자동 입력을 금지합니다"처럼 도구 이름이 없는 안내는 제한하는 말이 바로 이어질 때만 찾는다.
// "주소는 자동 입력되며 수정이 불가합니다" 같은 일반 안내와 구분하기 위해서다
const DIRECT_LIMIT =
  /자동\s*(?:입력|기입|완성)\s*(?:사용\s*)?[을를은는]?\s*(?:금지|자제|삼가|허용하지|하지\s*(?:마|말))/;

// 도구를 가리키는 말과 제한하는 말이 이 거리 안에 함께 있으면 제한 안내로 본다
const DISTANCE = 80;

// 놓치는 것보다 잘못 멈추는 쪽이 안전하므로 넓게 찾는다
export function mentionsRestriction(text: string): boolean {
  const normalized = text.replace(/\s+/g, " ");
  if (DIRECT_LIMIT.test(normalized)) return true;

  for (const match of normalized.matchAll(TOOL)) {
    const start = Math.max(0, match.index - DISTANCE);
    const end = match.index + match[0].length + DISTANCE;
    if (LIMIT.test(normalized.slice(start, end))) return true;
  }
  return false;
}

// 접혀 있는 유의사항도 찾도록 보이지 않는 글까지 읽는다. 사용자가 쓴 답변은 읽지 않는다
export function readNoticeText(document: Document): string {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (node) =>
    node instanceof Element &&
    (node.matches("script, style, noscript, textarea") ||
      (node instanceof HTMLElement && node.isContentEditable))
      ? NodeFilter.FILTER_REJECT
      : NodeFilter.FILTER_ACCEPT,
  );
  let text = "";
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node instanceof Text) text += node.data;
  }
  return text;
}
