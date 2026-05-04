import { IStorageBackend } from "./i-storage-backend";

/**
 * 内存键值存储后端。
 */
export class MemoryStorageBackend implements IStorageBackend {
    private readonly _items = new Map<string, string>();

    getItem(key: string): string | null {
        return this._items.get(key) ?? null;
    }

    setItem(key: string, value: string): void {
        this._items.set(key, value);
    }

    removeItem(key: string): void {
        this._items.delete(key);
    }

    clear(): void {
        this._items.clear();
    }

    getAllKeys(): string[] {
        return Array.from(this._items.keys());
    }
}
