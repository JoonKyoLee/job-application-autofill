import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

const schema = readJson("../profile.schema.json");
const minimal = readJson("../examples/profile-minimal.json");
const full = readJson("../examples/profile-full.json");

// strictRequired는 if/then 안의 required를 지원하지 않아 끈다
const ajv = new Ajv2020({ strict: true, strictRequired: false, allErrors: true });
addFormats.default(ajv); // 이것이 없으면 날짜와 이메일 형식을 검사하지 않는다
const validate = ajv.compile(schema);

// 전체 예시를 복사해 한 곳만 바꾼다
const fullWith = (change) => {
  const profile = structuredClone(full);
  change(profile);
  return profile;
};

const accepts = (name, change) =>
  test(name, () => {
    const valid = validate(fullWith(change));
    assert.ok(valid, ajv.errorsText(validate.errors));
  });

// 다른 이유로 거부되는 것을 막기 위해 오류 위치와 규칙까지 확인한다
const rejects = (name, change, path, keyword) =>
  test(name, () => {
    assert.equal(validate(fullWith(change)), false, "거부되어야 한다");
    const found = validate.errors.map((error) => `${error.instancePath} ${error.keyword}`);
    assert.ok(found.includes(`${path} ${keyword}`), `실제 오류: ${found.join(", ")}`);
  });

describe("예시 파일", () => {
  for (const [name, profile] of Object.entries({ minimal, full })) {
    test(`${name} 예시는 통과한다`, () => {
      assert.ok(validate(profile), ajv.errorsText(validate.errors));
    });
  }

  test("전체 예시는 최상위 항목을 모두 포함한다", () => {
    assert.deepEqual(Object.keys(full).sort(), Object.keys(schema.properties).sort());
  });
});

describe("공통 규칙", () => {
  rejects("모르는 버전", (p) => (p.schemaVersion = 2), "/schemaVersion", "const");
  rejects("버전 누락", (p) => delete p.schemaVersion, "", "required");
  rejects("정의하지 않은 최상위 항목", (p) => (p.memo = "메모"), "", "additionalProperties");
  rejects("자격증 목록 누락", (p) => delete p.certificates, "", "required");
});

describe("인적사항", () => {
  rejects("주민등록번호 항목", (p) => (p.personal.residentNumber = "000000"), "/personal", "additionalProperties");
  rejects("이름 누락", (p) => delete p.personal.name, "/personal", "required");
  rejects("공백뿐인 이름", (p) => (p.personal.name.given = " "), "/personal/name/given", "pattern");
  rejects("없는 날짜", (p) => (p.personal.birthDate = "2001-02-29"), "/personal/birthDate", "format");
  rejects("잘못된 이메일", (p) => (p.personal.email = "gildong"), "/personal/email", "format");
  rejects("하이픈이 있는 휴대폰 번호", (p) => (p.personal.mobilePhone = "010-0000-0000"), "/personal/mobilePhone", "pattern");
});

describe("학력", () => {
  const university = (p) => p.education[1];

  accepts("만점 학점", (p) => (university(p).gpa = { score: 4.5, scale: 4.5 }));
  accepts("학교명이 없는 검정고시", (p) => {
    p.education = [{ type: "highSchoolEquivalency", status: "graduated", graduationDate: "2018-04-10" }];
  });

  rejects("연월만 있는 입학일", (p) => (university(p).admissionDate = "2019-03"), "/education/1/admissionDate", "format");
  rejects("줄바꿈이 있는 학교명", (p) => (university(p).schoolName = "예시\n대학교"), "/education/1/schoolName", "pattern");
  rejects("화면 문구로 저장한 상태", (p) => (university(p).status = "졸업"), "/education/1/status", "enum");
  rejects("졸업일이 없는 졸업", (p) => delete university(p).graduationDate, "/education/1", "required");
  rejects("학교명 누락", (p) => delete university(p).schoolName, "/education/1", "required");
  rejects("만점 기준이 없는 학점", (p) => delete university(p).gpa.scale, "/education/1/gpa", "required");
  for (const [scale, score] of [[4, 4.1], [4.3, 4.4], [4.5, 4.6], [100, 101]]) {
    rejects(`${scale} 만점을 넘는 학점`, (p) => (university(p).gpa = { score, scale }), "/education/1/gpa/score", "maximum");
  }
  rejects("학위 과정이 없는 대학원", (p) => delete p.education[2].degree, "/education/2", "required");
  rejects("대학교에 지정한 대학원 학위", (p) => (university(p).degree = "master"), "/education/1/degree", "false schema");
  rejects("학교명이 있는 검정고시", (p) => (p.education[0].type = "highSchoolEquivalency"), "/education/0/schoolName", "false schema");
});

describe("병역", () => {
  accepts("입력하지 않음", (p) => delete p.military);
  accepts("비대상", (p) => (p.military = { status: "notApplicable" }));
  accepts("미필", (p) => (p.military = { status: "notServed" }));
  accepts("면제", (p) => (p.military = { status: "exempted", exemptionReason: "예시 사유" }));
  accepts("복무중", (p) => (p.military = { status: "serving", branch: "navy", startDate: "2026-01-01" }));

  rejects("복무 기간이 없는 군필", (p) => delete p.military.endDate, "/military", "required");
  rejects("면제 사유가 있는 군필", (p) => (p.military.exemptionReason = "예시 사유"), "/military/exemptionReason", "false schema");
  rejects("군별이 있는 비대상", (p) => (p.military = { status: "notApplicable", branch: "army" }), "/military/branch", "false schema");
  rejects("전역 구분이 있는 복무중", (p) => (p.military = { status: "serving", dischargeType: "medical" }), "/military/dischargeType", "false schema");
});

describe("자격증과 어학", () => {
  rejects("발행처 누락", (p) => delete p.certificates[0].issuer, "/certificates/0", "required");
  rejects("점으로 구분한 취득일", (p) => (p.certificates[0].acquiredDate = "2024.06.01"), "/certificates/0/acquiredDate", "format");
  rejects("점수와 등급이 모두 없는 성적", (p) => delete p.languageTests[0].score, "/languageTests/0", "anyOf");
  rejects("문자열로 저장한 점수", (p) => (p.languageTests[0].score = "900"), "/languageTests/0/score", "type");
  rejects("코드가 아닌 언어", (p) => (p.languageTests[0].language = "영어"), "/languageTests/0/language", "pattern");
  rejects("성적 조회용 비밀번호", (p) => (p.languageTests[0].password = "x"), "/languageTests/0", "additionalProperties");
  rejects("수준이 없는 언어 활용", (p) => (p.languageSkills = [{ language: "en" }]), "/languageSkills/0", "minProperties");
  rejects("정의하지 않은 활용 수준", (p) => (p.languageSkills[0].speaking = "상"), "/languageSkills/0/speaking", "enum");
});

describe("보훈, 장애, 비상연락처", () => {
  accepts("입력하지 않음", (p) => {
    delete p.veteran;
    delete p.disability;
    delete p.emergencyContact;
  });
  accepts("비대상", (p) => {
    p.veteran = { eligible: false };
    p.disability = { registered: false };
  });

  rejects("가점 비율이 있는 보훈 비대상", (p) => (p.veteran.eligible = false), "/veteran/bonusRate", "false schema");
  rejects("정의하지 않은 가점 비율", (p) => (p.veteran.bonusRate = 7), "/veteran/bonusRate", "enum");
  rejects("유형이 있는 장애 비대상", (p) => (p.disability.registered = false), "/disability/type", "false schema");
  rejects("등록 여부가 없는 장애", (p) => delete p.disability.registered, "/disability", "required");
  rejects("번호가 없는 비상연락처", (p) => delete p.emergencyContact.phone, "/emergencyContact", "required");
  rejects("하이픈이 있는 비상연락처", (p) => (p.emergencyContact.phone = "02-000-0000"), "/emergencyContact/phone", "pattern");
});
