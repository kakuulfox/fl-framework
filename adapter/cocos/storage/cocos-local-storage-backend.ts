import { sys } from "cc";
import * as fl from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { StorageLike } from "../../../src/storage/i-storage-backend";

/**
 * Cocos 本地存储后端参数。
 */
export interface CocosLocalStorageBackendOptions {
    /** 显式传入的 sys.localStorage 兼容对象。 */
    storage?: StorageLike | null;
}

/**
 * 基于 Cocos `sys.localStorage` 的键值存储后端。
 */
export class CocosLocalStorageBackend implements fl.storage.IStorageBackend {
    constructor(private readonly _options: CocosLocalStorageBackendOptions = {}) {
    }

    getItem(key: string): string | null {
        return this.resolveStorage().getItem(key);
    }

    setItem(key: string, value: string): void {
        this.resolveStorage().setItem(key, value);
    }

    removeItem(key: string): void {
        this.resolveStorage().removeItem(key);
    }

    clear(): void {
        this.resolveStorage().clear?.();
    }

    getAllKeys(): string[] {
        const storage = this.resolveStorage();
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

    private resolveStorage(): StorageLike {
        const storage = this._options.storage ?? sys.localStorage as StorageLike | undefined;
        if (!storage) {
            throw new FlFrameworkException("Cocos sys.localStorage is invalid.");
        }
        return storage;
    }
}
