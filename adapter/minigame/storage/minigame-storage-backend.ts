import * as fl from "../../../src/fl-framework-core";
import { MiniGameHost, tryResolveMiniGameHost } from "../minigame-types";

/**
 * 小游戏同步存储后端初始化参数。
 */
export interface MiniGameStorageBackendOptions {
    /** 可选显式注入的小游戏宿主对象（如 `wx` 或 `tt`）。 */
    host?: MiniGameHost | null;

    /** 当宿主存储 API 不可用时是否回退到内存存储，默认 `true`。 */
    fallbackToMemory?: boolean;
}

/**
 * 基于微信/抖音小游戏 `getStorageSync` / `setStorageSync` / `getStorageInfoSync().keys` 的存储后端。
 * 彻底解决小游戏模拟 `localStorage` 缺少 `key(i)` 导致 `StorageModule.clearScope()` 无法遍历键列表的问题。
 */
export class MiniGameStorageBackend implements fl.storage.IStorageBackend {
    private readonly _memoryFallback = new fl.storage.MemoryStorageBackend();

    constructor(private readonly _options: MiniGameStorageBackendOptions = {}) {
    }

    /**
     * 读取指定键的字符串值。
     * @param key 完整存储键。
     * @returns 字符串值，不存在时返回 `null`。
     */
    public getItem(key: string): string | null {
        const host = this.resolveValidHost();
        if (!host) {
            return this.resolveMemory()?.getItem(key) ?? null;
        }
        try {
            const value = host.getStorageSync!(key);
            if (value === undefined || value === null || value === "") {
                if (value === "") {
                    const keys = this.readHostKeys(host);
                    return keys.includes(key) ? "" : null;
                }
                return null;
            }
            return typeof value === "string" ? value : JSON.stringify(value);
        } catch {
            return null;
        }
    }

    /**
     * 写入指定键的字符串值。
     * @param key 完整存储键。
     * @param value 待存储文本。
     */
    public setItem(key: string, value: string): void {
        const host = this.resolveValidHost();
        if (!host) {
            this.resolveMemory()?.setItem(key, value);
            return;
        }
        host.setStorageSync!(key, value);
    }

    /**
     * 删除指定键。
     * @param key 完整存储键。
     */
    public removeItem(key: string): void {
        const host = this.resolveValidHost();
        if (!host) {
            this.resolveMemory()?.removeItem(key);
            return;
        }
        host.removeStorageSync?.(key);
    }

    /**
     * 清空全部存储内容。
     */
    public clear(): void {
        const host = this.resolveValidHost();
        if (!host) {
            this.resolveMemory()?.clear();
            return;
        }
        host.clearStorageSync?.();
    }

    /**
     * 获取当前小游戏存储中的全部键名列表。
     * @returns 全部键名数组。
     */
    public getAllKeys(): string[] {
        const host = this.resolveValidHost();
        if (!host) {
            return this.resolveMemory()?.getAllKeys() ?? [];
        }
        return this.readHostKeys(host);
    }

    private readHostKeys(host: MiniGameHost): string[] {
        try {
            const info = host.getStorageInfoSync?.();
            if (Array.isArray(info?.keys)) {
                return [...info.keys];
            }
        } catch {
        }
        return [];
    }

    private resolveValidHost(): MiniGameHost | null {
        const host = tryResolveMiniGameHost(this._options.host);
        if (host && typeof host.getStorageSync === "function" && typeof host.setStorageSync === "function") {
            return host;
        }
        return null;
    }

    private resolveMemory(): fl.storage.MemoryStorageBackend | null {
        return this._options.fallbackToMemory === false ? null : this._memoryFallback;
    }
}
