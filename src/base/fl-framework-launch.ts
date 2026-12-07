/*
 * @Author: Feeling
 * @Date: 2025-04-22 11:47:57
 * @LastEditTime: 2026-12-07 10:42:00
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\base\fl-framework-launch.ts
 * @Description:
 */

import { Constructor } from "./data-struct/type";
import { FLLogger } from "./fl-logger";
import { FLErrorCollector } from "./framework/core/fl-error-collector";
import { FlFrameworkException } from "./framework/core/fl-framework-exception";
import { FLFrameworkLinkedList } from "./framework/core/fl-framework-linkedlist";
import { FLFrameworkModule, FLLowMemoryLevel } from "./framework/fl-framework-module";
import { ReferencePool } from "./reference-pool/reference-pool";
import { FLSingleton } from "./singleton/fl-singleton";

/**
 * 框架模块诊断信息。
 */
export interface FLFrameworkModuleDiagnosticsInfo {
    /**
     * 模块类名。
     */
    readonly name: string;

    /**
     * 模块在当前模块链中的顺序。
     */
    readonly order: number;

    /**
     * 模块优先级。
     */
    readonly priority: number;

    /**
     * 模块是否参与每帧 `update` 轮询。
     */
    readonly updatable: boolean;
}

/**
 * 框架模块链诊断快照。
 */
export interface FLFrameworkDiagnosticsSnapshot {
    /**
     * 当前已创建模块总数量。
     */
    readonly moduleCount: number;

    /**
     * 当前参与每帧轮询的模块数量。
     */
    readonly updatableModuleCount: number;

    /**
     * 当前框架会话代数（每次 `shutdown` 自增 1）。
     */
    readonly sessionVersion: number;

    /**
     * 当前已创建模块列表。
     */
    readonly modules: FLFrameworkModuleDiagnosticsInfo[];
}

/**
 * 全局低内存广播执行汇总结果。
 */
export interface FLLowMemoryBroadcastResult {
    /**
     * 本次低内存通知级别。
     */
    readonly level: FLLowMemoryLevel;

    /**
     * 响应了本次低内存回调的模块类名列表。
     */
    readonly handledModules: readonly string[];

    /**
     * 执行模块回调期间捕获到的异常数量。
     */
    readonly errorCount: number;
}

export class FLFrameworkLaunch {
    private static _frameworkModuleListCache: FLFrameworkLinkedList<FLFrameworkModule> | null = null;
    private static _updatableModuleListCache: FLFrameworkLinkedList<FLFrameworkModule> | null = null;
    private static _moduleByTypeCache: Map<Function, FLFrameworkModule> | null = null;
    private static _moduleByDiagnosticIdCache: Map<string, FLFrameworkModule> | null = null;
    private static _isUpdating = false;
    private static _sessionVersion = 0;

    private static get _frameworkModuleList(): FLFrameworkLinkedList<FLFrameworkModule> {
        return (this._frameworkModuleListCache ??= new FLFrameworkLinkedList<FLFrameworkModule>());
    }

    private static get _updatableModuleList(): FLFrameworkLinkedList<FLFrameworkModule> {
        return (this._updatableModuleListCache ??= new FLFrameworkLinkedList<FLFrameworkModule>());
    }

    private static get _moduleByTypeMap(): Map<Function, FLFrameworkModule> {
        return (this._moduleByTypeCache ??= new Map<Function, FLFrameworkModule>());
    }

    private static get _moduleByDiagnosticIdMap(): Map<string, FLFrameworkModule> {
        return (this._moduleByDiagnosticIdCache ??= new Map<string, FLFrameworkModule>());
    }

    /**
     * 当前是否正处于 `FLFrameworkLaunch.update` 统一帧轮询过程中。
     */
    public static get isUpdating(): boolean {
        return this._isUpdating;
    }

    /**
     * 当前模块会话代数。每次 `shutdown()` 清空模块实例后自增 1，供外部缓存判断会话是否已重建。
     */
    public static get sessionVersion(): number {
        return this._sessionVersion;
    }

    /**
     * 轮询所有需每帧更新的框架模块（`needsUpdate === false` 的模块不进入轮询链）。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSeconds 真实流逝时间，单位秒。
     */
    public static update(elapseSeconds: number, realElapseSeconds: number): void {
        if (this._updatableModuleListCache === null) {
            return;
        }
        let updateError: unknown = null;
        this._isUpdating = true;
        try {
            for (let current = this._updatableModuleListCache.first; current != null; current = current.next) {
                try {
                    current.value.update(elapseSeconds, realElapseSeconds);
                } catch (error) {
                    updateError ??= error;
                }
            }
        } finally {
            this._isUpdating = false;
        }

        if (updateError != null) {
            throw updateError;
        }
    }

    /**
     * 向所有实现了 `onLowMemory` 的已创建模块广播低内存回收通知（按逆序从上层业务向下层基础池依次释放）。
     * @param level 低内存级别，默认 `"warning"`。
     * @returns 本次响应的模块与错误统计。
     */
    public static notifyLowMemory(level: FLLowMemoryLevel = "warning"): FLLowMemoryBroadcastResult {
        const handledModules: string[] = [];
        let errorCount = 0;

        if (this._frameworkModuleListCache !== null) {
            for (let current = this._frameworkModuleListCache.last; current != null; current = current.prev) {
                const mod = current.value;
                if (typeof mod.onLowMemory !== "function") {
                    continue;
                }
                try {
                    mod.onLowMemory(level);
                    handledModules.push(mod.constructor.name);
                } catch (error) {
                    errorCount++;
                    FLLogger.error(`[framework] module ${mod.constructor.name} onLowMemory(${level}) failed`, error);
                }
            }
        }

        return {
            level,
            handledModules,
            errorCount
        };
    }

    /**
     * 关闭框架并销毁全部已创建模块。
     */
    public static shutdown(): void {
        FLLogger.info("[framework] shutdown begin");
        let shutdownError: unknown = null;
        for (let current = this._frameworkModuleList.last; current != null; current = current.prev) {
            try {
                FLLogger.info(`[framework] destroy module ${current.value.constructor.name}`);
                current.value.destroy();
            } catch (error) {
                FLLogger.error(`[framework] destroy module ${current.value.constructor.name} failed`, error);
                shutdownError ??= error;
            }
        }
        this._frameworkModuleList.clear();
        this._updatableModuleListCache?.clear();
        this._moduleByTypeCache?.clear();
        this._moduleByDiagnosticIdCache?.clear();
        ReferencePool.clearAll();
        FLSingleton.clearAll();
        this._sessionVersion++;

        if (shutdownError != null) {
            throw shutdownError;
        }

        FLLogger.info("[framework] shutdown complete");
    }

    /**
     * 获取指定类型的框架模块。
     * 若尚未创建，则会自动创建并初始化。
     * @param type 模块构造函数。
     * @returns 对应模块实例。
     */
    public static getModule<T extends FLFrameworkModule>(type: Constructor<T>): T {
        const module = this.tryGetModule(type);
        if (module) {
            return module;
        }
        return this.createModule(type);
    }

    /**
     * 尝试获取指定类型模块，不存在时不会创建新模块。
     * 诊断面板和调试工具应优先使用该接口，避免“探测状态”改变运行时状态。
     * @param type 模块构造函数。
     * @returns 已创建模块实例，不存在时返回 `null`。
     */
    public static tryGetModule<T extends FLFrameworkModule>(type: Constructor<T>): T | null {
        if (this._moduleByTypeCache !== null) {
            const cached = this._moduleByTypeCache.get(type);
            if (cached !== undefined) {
                return cached as T;
            }
        }
        if (this._frameworkModuleListCache === null) {
            return null;
        }
        for (let current = this._frameworkModuleListCache.first; current != null; current = current.next) {
            if (current.value instanceof type) {
                this._moduleByTypeMap.set(type, current.value);
                return current.value as T;
            }
        }

        return null;
    }

    /**
     * 按诊断标识尝试获取已创建模块，不引入具体模块构造函数的静态引用，便于打包摇树优化。
     * @param diagnosticId 模块诊断标识。
     * @returns 已创建模块实例，不存在时返回 `null`。
     */
    public static tryGetModuleByDiagnosticId<T extends FLFrameworkModule = FLFrameworkModule>(diagnosticId: string): T | null {
        if (this._moduleByDiagnosticIdCache !== null) {
            const cached = this._moduleByDiagnosticIdCache.get(diagnosticId);
            if (cached !== undefined) {
                return cached as T;
            }
        }
        if (this._frameworkModuleListCache === null) {
            return null;
        }
        for (let current = this._frameworkModuleListCache.first; current != null; current = current.next) {
            if (current.value.diagnosticModuleId === diagnosticId) {
                this._moduleByDiagnosticIdMap.set(diagnosticId, current.value);
                return current.value as T;
            }
        }

        return null;
    }

    /**
     * 检查指定类型模块是否已经创建，不存在时不会创建新模块。
     * @param type 模块构造函数。
     * @returns 模块已创建时返回 `true`。
     */
    public static hasModule<T extends FLFrameworkModule>(type: Constructor<T>): boolean {
        return this.tryGetModule(type) != null;
    }

    /**
     * 导出当前框架模块链诊断快照。
     * @returns 当前框架模块链的只读诊断数据。
     */
    public static dumpModuleDiagnosticsSnapshot(): FLFrameworkDiagnosticsSnapshot {
        const modules: FLFrameworkModuleDiagnosticsInfo[] = [];
        let order = 0;
        let updatableCount = 0;
        for (const module of this._frameworkModuleList) {
            const updatable = module.needsUpdate;
            if (updatable) {
                updatableCount++;
            }
            modules.push({
                name: module.constructor.name,
                order,
                priority: module.priority,
                updatable
            });
            order++;
        }

        return {
            moduleCount: modules.length,
            updatableModuleCount: updatableCount,
            sessionVersion: this._sessionVersion,
            modules
        };
    }

    private static insertSortedByPriority(list: FLFrameworkLinkedList<FLFrameworkModule>, module: FLFrameworkModule): void {
        let current = list.first;
        while (current) {
            if (module.priority > current.value.priority) {
                break;
            }
            current = current.next;
        }
        if (current) {
            list.addBefore(current, module);
        } else {
            list.addLast(module);
        }
    }

    /**
     * 创建并初始化指定类型的框架模块。
     * 初始化失败时会回滚已插入的模块节点，避免残留半初始化状态。
     * @param type 模块构造函数。
     * @returns 已成功初始化的模块实例。
     */
    public static createModule<T extends FLFrameworkModule>(type: Constructor<T>): T {
        FLLogger.info(`[framework] create module ${type.name}`);
        const module = new type();
        if (!module) {
            throw new FlFrameworkException(`cannot create module ${type}`);
        }
        if (!(module instanceof FLFrameworkModule)) {
            throw new FlFrameworkException(`${type} is not a subclass of FLFrameworkModule`);
        }

        this.insertSortedByPriority(this._frameworkModuleList, module);
        const updatable = module.needsUpdate;
        if (updatable) {
            this.insertSortedByPriority(this._updatableModuleList, module);
        }

        try {
            module.init();
            this._moduleByTypeMap.set(type, module);
            const diagId = module.diagnosticModuleId;
            if (diagId) {
                this._moduleByDiagnosticIdMap.set(diagId, module);
            }
            FLLogger.info(`[framework] module ${type.name} initialized`);
            return module;
        } catch (error) {
            const rollbackCollector = new FLErrorCollector();
            this._frameworkModuleList.remove(module);
            if (updatable) {
                this._updatableModuleListCache?.remove(module);
            }
            rollbackCollector.capture(error);
            FLLogger.error(`[framework] module ${type.name} init failed`, error);
            rollbackCollector.run(() => module.destroy());
            rollbackCollector.throwIfAny();
            throw error;
        }
    }
}
