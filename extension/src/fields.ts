// 버튼과 파일 첨부는 채울 대상이 아니고, 비밀번호는 건드리지 않는다
const EXCLUDED_INPUT_TYPES = new Set([
  "hidden",
  "password",
  "submit",
  "button",
  "reset",
  "image",
  "file",
]);

export function isSupportedInputType(type: string): boolean {
  return !EXCLUDED_INPUT_TYPES.has(type);
}

export function countFields(root: ParentNode): number {
  const fields = root.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    "input, select, textarea",
  );
  return [...fields].filter(
    (field) =>
      isSupportedInputType(field.type) &&
      !field.matches(":disabled") && // 비활성화된 fieldset 안의 칸도 제외한다
      field.checkVisibility({ checkVisibilityCSS: true }),
  ).length;
}
