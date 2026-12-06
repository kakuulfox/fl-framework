import { IStorageBackend } from "./i-storage-backend";

/**
 * 内存键值存储后端。
 */
export class MemoryStorageBackend implements IStorageBackend {
    private readonly _items = new Map<string, string>();

    /**
     * 读取内存存储中的字符串值。
     * @param key 完整后端键。
     * @returns 字符串值；不存在时返回 `null`。
     */
    getItem(key: string): string | null {
        return this._items.get(key) ?? null;
    }

    /**
     * 写入内存存储的字符串值。
     * @param key 完整后端键。
     * @param value 字符串值。
     */
    setItem(key: string, value: string): void {
        this._items.set(key, value);
    }

    /**
     * 删除内存存储中的指定键。
     * @param key 完整后端键。
     */
    removeItem(key: string): void {
        this._items.delete(key);
    }

    /**
     * 清空内存存储的全部键值对。
     */
    clear(): void {
        this._items.clear();
    }

    /**
     * 获取内存存储中的全部键名。
     * @returns 完整后端键名数组。
     */
    getAllKeys(): string[] {
        return Array.from(this._items.keys());
    }
}
