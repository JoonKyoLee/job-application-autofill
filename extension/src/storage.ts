export interface Storage {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

type StorageArea = Pick<chrome.storage.StorageArea, "setAccessLevel"> & {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
};

// chrome.storage.local은 기본으로 content script도 읽을 수 있다.
// 익스텐션 화면과 service worker만 쓰게 막고, 막지 못하면 저장소를 쓰지 않는다
export function restrictStorage(area: StorageArea): { storage: Storage; restricted: Promise<void> } {
  const restricted = area.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  restricted.catch(() => {}); // 실패는 저장소를 쓰는 쪽에서 처리한다

  const storage: Storage = {
    async get(key) {
      await restricted;
      return (await area.get(key))[key];
    },
    async set(key, value) {
      await restricted;
      await area.set({ [key]: value });
    },
    async remove(key) {
      await restricted;
      await area.remove(key);
    },
  };
  return { storage, restricted };
}
