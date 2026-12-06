import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { IStorageBackend } from "./i-storage-backend";

/**
 * Hook 存储后端函数集合。
 */
export interface HookStorageBackendHooks {
    /**
     * 读取字符串值。
     * @param key 完整后端键。
     * @returns 字符串值；不存在时返回 null。
     */
    getItem?(key: string): string | null;

    /**
     * 写入字符串值。
     * @param key 完整后端键。
     * @param value 字符串值。
     */
    setItem?(key: string, value: string): void;

    /**
     * 删除字符串值。
     * @param key 完整后端键。
     */
    removeItem?(key: string): void;

    /**
     * 清空后端。
     */
    clear?(): void;

    /**
     * 枚举全部后端键。
     * @returns 完整后端键列表。
     */
    getAllKeys?(): string[];
}

/**
 * Hook 存储后端参数。
 */
export interface HookStorageBackendOptions {
    /** 后端名称，用于错误提示。 */
    name?: string;
}

/**
 * 基于宿主 hook 的键值存储后端。
 */
export class HookStorageBackend implements IStorageBackend {
    private readonly _name: string;

    constructor(
        private readonly _hooks: HookStorageBackendHooks,
        options: HookStorageBackendOptions = {}
    ) {
        this._name = options.name ?? "HookStorageBackend";
    }

    /**
     * 通过宿主 hook 读取指定键的字符串值。
     * @param key 完整后端键。
     * @returns 字符串值；不存在时返回 `null`。
     */
    getItem(key: string): string | null {
        this.ensureHook("getItem", this._hooks.getItem);
        return this._hooks.getItem(key);
    }

    /**
     * 通过宿主 hook 写入指定键的字符串值。
     * @param key 完整后端键。
     * @param value 字符串值。
     */
    setItem(key: string, value: string): void {
        this.ensureHook("setItem", this._hooks.setItem);
        this._hooks.setItem(key, value);
    }

    /**
     * 通过宿主 hook 删除指定键的存储项。
     * @param key 完整后端键。
     */
    removeItem(key: string): void {
        this.ensureHook("removeItem", this._hooks.removeItem);
        this._hooks.removeItem(key);
    }

    /**
     * 通过宿主 hook 清空全部存储项。
     */
    clear(): void {
        this.ensureHook("clear", this._hooks.clear);
        this._hooks.clear();
    }

    /**
     * 通过宿主 hook 获取全部后端键名。
     * @returns 完整后端键名数组。
     */
    getAllKeys(): string[] {
        this.ensureHook("getAllKeys", this._hooks.getAllKeys);
        return this._hooks.getAllKeys();
    }

    private ensureHook<TFunction extends Function | undefined>(name: string, hook: TFunction): asserts hook is Exclude<TFunction, undefined> {
        if (typeof hook !== "function") {
            throw new FlFrameworkException(`${this._name} missing ${name} hook.`);
        }
    }
}
