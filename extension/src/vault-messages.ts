import type { Vault, VaultFailure, VaultResult, VaultStatus } from "./vault.ts";

// 팝업 → service worker
export type VaultRequest =
  | { type: "vault-status" }
  | { type: "create-vault"; password: string; profile: unknown }
  | { type: "unlock-vault"; password: string }
  | { type: "lock-vault" }
  | { type: "load-profile" }
  | { type: "save-profile"; profile: unknown };

export type VaultResponse =
  | VaultResult<unknown>
  | { ok: true; value: VaultStatus }
  | { ok: false; reason: VaultFailure | "failed" };

export function isVaultRequest(message: unknown): message is VaultRequest {
  if (typeof message !== "object" || message === null || !("type" in message)) return false;
  switch (message.type) {
    case "vault-status":
    case "lock-vault":
    case "load-profile":
      return true;
    case "unlock-vault":
      return hasPassword(message);
    case "create-vault":
      return hasPassword(message) && "profile" in message;
    case "save-profile":
      return "profile" in message;
    default:
      return false;
  }
}

export async function handleVaultRequest(vault: Vault, request: VaultRequest): Promise<VaultResponse> {
  switch (request.type) {
    case "vault-status":
      return { ok: true, value: await vault.status() };
    case "create-vault":
      return vault.create(request.password, request.profile);
    case "unlock-vault":
      return vault.unlock(request.password);
    case "lock-vault":
      await vault.lock();
      return { ok: true, value: undefined };
    case "load-profile":
      return vault.load();
    case "save-profile":
      return vault.save(request.profile);
  }
}

function hasPassword(message: object): boolean {
  return "password" in message && typeof message.password === "string";
}
