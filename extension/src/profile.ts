import validate from "../generated/validate-profile.js";

// 자세한 구조는 shared/profile.schema.json이 정한다
export type Profile = { schemaVersion: 1; [key: string]: unknown };

export function isProfile(value: unknown): value is Profile {
  return validate(value);
}
