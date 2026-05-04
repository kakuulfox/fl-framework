import * as fl from "../../../src/fl-framework-core";

/**
 * Godot 存储桥接 hook 集合。
 */
export type GodotStorageBackendHooks = fl.storage.HookStorageBackendHooks;

/**
 * Godot 存储后端参数。
 */
export interface GodotStorageBackendOptions {
    /** 后端名称，用于错误提示。 */
    name?: string;
}

/**
 * 基于项目侧 Godot hook 的键值存储后端。
 */
export class GodotStorageBackend extends fl.storage.HookStorageBackend {
    constructor(hooks: GodotStorageBackendHooks, options: GodotStorageBackendOptions = {}) {
        super(hooks, { name: options.name ?? "GodotStorageBackend" });
    }
}
