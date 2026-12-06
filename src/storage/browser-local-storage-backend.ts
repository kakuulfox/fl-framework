import { IStorageBackend, StorageLike } from "./i-storage-backend";
import { MemoryStorageBackend } from "./memory-storage-backend";

/**
 * 浏览器 localStorage 后端参数。
 */
export interface BrowserLocalStorageBackendOptions {
    /** 显式传入的 localStorage 兼容对象。 */
    storage?: StorageLike | null;

    /** localStorage 不可用时是否回退到内存后端。 */
    fallbackToMemory?: boolean;
}

/**
 * 浏览器 localStorage 键值存储后端。
 */
export class BrowserLocalStorageBackend implements IStorageBackend {
    private readonly _memory = new MemoryStorageBackend();

    constructor(private readonly _options: BrowserLocalStorageBackendOptions = {}) {
    }

    /**
     * 读取指定键的字符串值。
     * @param key 完整后端键。
     * @returns 字符串值；不存在时返回 `null`。
     */
    getItem(key: string): string | null {
        const storage = this.resolveStorage();
        return storage ? storage.getItem(key) : this.resolveMemory()?.getItem(key) ?? null;
    }

    /**
     * 写入指定键的字符串值。
     * @param key 完整后端键。
     * @param value 字符串值。
     */
    setItem(key: string, value: string): void {
        const storage = this.resolveStorage();
        if (storage) {
            storage.setItem(key, value);
            return;
        }
        this.resolveMemory()?.setItem(key, value);
    }

    /**
     * 删除指定键的存储项。
     * @param key 完整后端键。
     */
    removeItem(key: string): void {
        const storage = this.resolveStorage();
        if (storage) {
            storage.removeItem(key);
            return;
        }
        this.resolveMemory()?.removeItem(key);
    }

    /**
     * 清空全部存储项。
     */
    clear(): void {
        const storage = this.resolveStorage();
        if (storage) {
            storage.clear?.();
            return;
        }
        this.resolveMemory()?.clear();
    }

    /**
     * 获取当前存储后端中的全部键名。
     * @returns 完整后端键名数组。
     */
    getAllKeys(): string[] {
        const storage = this.resolveStorage();
        if (!storage) {
            return this.resolveMemory()?.getAllKeys() ?? [];
        }

        const keys: string[] = [];
        if (typeof storage.key === "function") {
            const length = storage.length ?? 0;
            for (let i = 0; i < length; i++) {
                const key = storage.key(i);
                if (key != null) {
                    keys.push(key);
                }
            }
            return keys;
        }

        const reserved = new Set(["length", "key", "getItem", "setItem", "removeItem", "clear"]);
        for (const prop of Object.keys(storage)) {
            if (!reserved.has(prop) && typeof (storage as unknown as Record<string, unknown>)[prop] !== "function") {
                keys.push(prop);
            }
        }
        return keys;
    }

    private resolveStorage(): StorageLike | null {
        if (this._options.storage) {
            return this._options.storage;
        }

        try {
            const storage = (globalThis as { localStorage?: StorageLike }).localStorage;
            if (storage) {
                return storage;
            }
        } catch {
            // Some hosts throw when localStorage is probed.
        }

        return null;
    }

    private resolveMemory(): MemoryStorageBackend | null {
        return this._options.fallbackToMemory === false ? null : this._memory;
    }
}
