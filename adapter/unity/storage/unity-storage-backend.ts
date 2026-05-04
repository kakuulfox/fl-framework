import * as fl from "../../../src/fl-framework-core";

/**
 * Unity 存储桥接 hook 集合。
 */
export type UnityStorageBackendHooks = fl.storage.HookStorageBackendHooks;

/**
 * Unity 存储后端参数。
 */
export interface UnityStorageBackendOptions {
    /** 后端名称，用于错误提示。 */
    name?: string;
}

/**
 * 基于项目侧 Unity hook 的键值存储后端。
 */
export class UnityStorageBackend extends fl.storage.HookStorageBackend {
    constructor(hooks: UnityStorageBackendHooks, options: UnityStorageBackendOptions = {}) {
        super(hooks, { name: options.name ?? "UnityStorageBackend" });
    }
}
