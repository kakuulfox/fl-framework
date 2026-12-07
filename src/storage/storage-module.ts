import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { IStorageBackend } from "./i-storage-backend";
import { MemoryStorageBackend } from "./memory-storage-backend";
import { ResolvedStorageKey, StorageScopeContext, StorageScopeInput, StorageScopeType } from "./storage-scope";

/**
 * 分级键值存储模块。
 */
export class StorageModule extends FLFrameworkModule {
    private _backend: IStorageBackend = new MemoryStorageBackend();
    private _namespace = "fl-framework";
    private _defaultScope: StorageScopeContext = { scope: StorageScopeType.Global };

    /**
     * 当前默认命名空间。
     *
     * @returns 命名空间。
     */
    get namespace(): string {
        return this._namespace;
    }

    /**
     * 当前存储后端。
     *
     * @returns 存储后端。
     */
    get backend(): IStorageBackend {
        return this._backend;
    }

    /**
     * 存储模块不参与每帧轮询。
     * @returns 固定返回 `false`。
     */
    override get needsUpdate(): boolean {
        return false;
    }

    /**
     * 更新存储模块。
     *
     * @param _elapseSeconds 逻辑帧间隔。
     * @param _realElapseSec 真实帧间隔。
     */
    override update(_elapseSeconds: number, _realElapseSec: number): void {
    }

    /**
     * 销毁模块并恢复默认内存后端。
     */
    override destroy(): void {
        this._backend = new MemoryStorageBackend();
        this._namespace = "fl-framework";
        this._defaultScope = { scope: StorageScopeType.Global };
    }

    /**
     * 设置存储后端。
     * @param backend 存储后端。
     */
    setBackend(backend: IStorageBackend): void {
        if (!backend) {
            throw new FlFrameworkException("Storage backend is invalid.");
        }
        this._backend = backend;
    }

    /**
     * 设置默认命名空间。
     * @param namespace 命名空间。
     */
    setNamespace(namespace: string): void {
        this._namespace = this.normalizePart(namespace, "Storage namespace is invalid.");
    }

    /**
     * 设置默认层级上下文。
     * @param context 默认层级上下文。
     */
    setDefaultScope(context: StorageScopeInput): void {
        this._defaultScope = { ...this.toScopeContext(context) };
    }

    /**
     * 解析完整后端键。
     * @param key 业务键。
     * @param context 层级上下文。
     * @returns 完整后端键信息。
     */
    resolveKey(key: string, context?: StorageScopeInput): ResolvedStorageKey {
        const sourceKey = this.normalizePart(key, "Storage key is invalid.");
        const mergedContext = this.mergeContext(context);
        const namespace = this.normalizePart(mergedContext.namespace ?? this._namespace, "Storage namespace is invalid.");
        const scopeParts = this.resolveScopeParts(mergedContext);
        const scopePrefix = `${namespace}:${scopeParts.map((part) => this.encodePart(part)).join(":")}`;
        return {
            fullKey: `${scopePrefix}:${this.encodePart(sourceKey)}`,
            namespace,
            scopePrefix: `${scopePrefix}:`,
            sourceKey,
            scopeParts
        };
    }

    /**
     * 读取字符串值。
     * @param key 业务键。
     * @param context 层级上下文。
     * @returns 字符串值；不存在时返回 null。
     */
    getString(key: string, context?: StorageScopeInput): string | null {
        return this._backend.getItem(this.resolveKey(key, context).fullKey);
    }

    /**
     * 写入字符串值。
     * @param key 业务键。
     * @param value 字符串值。
     * @param context 层级上下文。
     */
    setString(key: string, value: string, context?: StorageScopeInput): void {
        this._backend.setItem(this.resolveKey(key, context).fullKey, String(value));
    }

    /**
     * 读取 JSON 值。
     * @param key 业务键。
     * @param context 层级上下文。
     * @param defaultValue 默认值。
     * @returns JSON 值或默认值。
     */
    getJson<TValue>(key: string, context?: StorageScopeInput, defaultValue?: TValue): TValue | null {
        const value = this.getString(key, context);
        if (value == null) {
            return defaultValue ?? null;
        }

        try {
            return JSON.parse(value) as TValue;
        } catch (error) {
            throw new FlFrameworkException(`Storage JSON parse failed for ${key}: ${(error as Error).message}`);
        }
    }

    /**
     * 写入 JSON 值。
     * @param key 业务键。
     * @param value JSON 值。
     * @param context 层级上下文。
     */
    setJson(key: string, value: unknown, context?: StorageScopeInput): void {
        if (value === undefined) {
            this.removeItem(key, context);
            return;
        }
        const serialized = JSON.stringify(value);
        if (serialized === undefined) {
            this.removeItem(key, context);
            return;
        }
        this.setString(key, serialized, context);
    }

    /**
     * 判断键是否存在。
     * @param key 业务键。
     * @param context 层级上下文。
     * @returns 是否存在。
     */
    hasItem(key: string, context?: StorageScopeInput): boolean {
        return this.getString(key, context) != null;
    }

    /**
     * 删除单个键。
     * @param key 业务键。
     * @param context 层级上下文。
     */
    removeItem(key: string, context?: StorageScopeInput): void {
        this._backend.removeItem(this.resolveKey(key, context).fullKey);
    }

    /**
     * 清空指定层级下的全部键。
     * @param context 层级上下文。
     * @returns 删除数量。
     */
    clearScope(context?: StorageScopeInput): number {
        const prefix = this.resolveScopePrefix(context);
        return this.removeKeysByPrefix(prefix);
    }

    /**
     * 清空指定命名空间下的全部键。
     * @param namespace 命名空间；未传时使用默认命名空间。
     * @returns 删除数量。
     */
    clearNamespace(namespace = this._namespace): number {
        const normalizedNamespace = this.normalizePart(namespace, "Storage namespace is invalid.");
        return this.removeKeysByPrefix(`${normalizedNamespace}:`);
    }

    /**
     * 清空整个后端。
     */
    clearAll(): void {
        if (!this._backend.clear) {
            throw new FlFrameworkException("Storage backend does not support clear.");
        }
        this._backend.clear();
    }

    private resolveScopePrefix(context?: StorageScopeInput): string {
        const probeKey = "__scope_probe__";
        return this.resolveKey(probeKey, context).scopePrefix;
    }

    private removeKeysByPrefix(prefix: string): number {
        if (!this._backend.getAllKeys) {
            throw new FlFrameworkException("Storage backend does not support key enumeration.");
        }

        const keys = this._backend.getAllKeys();
        let removed = 0;
        for (const key of keys) {
            if (key.startsWith(prefix)) {
                this._backend.removeItem(key);
                removed++;
            }
        }
        return removed;
    }

    private mergeContext(context?: StorageScopeInput): StorageScopeContext {
        const scopeContext = this.toScopeContext(context);
        const merged: StorageScopeContext = {
            ...this._defaultScope,
            ...scopeContext,
            segments: scopeContext ? scopeContext.segments : this._defaultScope.segments
        };
        if (scopeContext) {
            if (scopeContext.characterId !== undefined && scopeContext.roleId === undefined) {
                delete merged.roleId;
            } else if (scopeContext.roleId !== undefined && scopeContext.characterId === undefined) {
                delete merged.characterId;
            }
        }
        return merged;
    }

    private toScopeContext(context?: StorageScopeInput): StorageScopeContext | undefined {
        if (context == null) {
            return undefined;
        }
        if (typeof context === "string") {
            return { scope: context };
        }
        return context;
    }

    private resolveScopeParts(context: StorageScopeContext): string[] {
        const scope = context.scope ?? StorageScopeType.Global;
        const parts: string[] = [];

        switch (scope) {
            case StorageScopeType.Global:
                parts.push(StorageScopeType.Global);
                break;
            case StorageScopeType.Account:
                parts.push(StorageScopeType.Account, this.requirePart(context.accountId, "Storage accountId is required for account scope."), "data");
                break;
            case StorageScopeType.Character: {
                const characterId = context.characterId ?? context.roleId;
                if (context.accountId != null && String(context.accountId).length > 0) {
                    parts.push(StorageScopeType.Account, this.requirePart(context.accountId, "Storage accountId is invalid for character scope."));
                }
                parts.push(StorageScopeType.Character, this.requirePart(characterId, "Storage characterId/roleId is required for character scope."));
                break;
            }
            case StorageScopeType.Session:
                parts.push(StorageScopeType.Session, this.requirePart(context.sessionId, "Storage sessionId is required for session scope."));
                break;
            case StorageScopeType.Custom:
                parts.push(StorageScopeType.Custom);
                break;
            default:
                parts.push(this.normalizePart(scope, "Storage custom scope is invalid."));
                break;
        }

        for (const segment of context.segments ?? []) {
            parts.push(this.requirePart(segment, "Storage scope segment is invalid."));
        }
        return parts;
    }

    private requirePart(value: string | number | null | undefined, message: string): string {
        if (value == null) {
            throw new FlFrameworkException(message);
        }
        return this.normalizePart(String(value), message);
    }

    private normalizePart(value: string | number, message: string): string {
        const text = String(value).trim();
        if (!text) {
            throw new FlFrameworkException(message);
        }
        return text;
    }

    private encodePart(value: string): string {
        return encodeURIComponent(value);
    }
}
