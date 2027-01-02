import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const manifest = JSON.parse(
  readFileSync(new URL("../public/manifest.json", import.meta.url), "utf8"),
);

// 권한을 늘리면 실패한다. 위협 모델을 먼저 고친 뒤 이 테스트를 바꾼다
test("정해진 권한만 요청한다", () => {
  assert.deepEqual(manifest.permissions, ["activeTab", "scripting", "storage", "alarms"]);
  const keys = [
    "host_permissions",
    "optional_permissions",
    "optional_host_permissions",
    "content_scripts",
    "externally_connectable",
    "web_accessible_resources",
    "content_security_policy",
  ];
  for (const key of keys) assert.equal(key in manifest, false, key);
});
