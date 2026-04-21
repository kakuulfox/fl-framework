/*
 * @Author: Feeling
 * @Date: 2025-04-22 11:47:57
 * @LastEditTime: 2026-04-07 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\base\fl-framework-launch.ts
 * @Description:
 */

import { Constructor } from "./data-struct/type";
import { FLLogger } from "./fl-logger";
import { FLErrorCollector } from "./framework/core/fl-error-collector";
import { FlFrameworkException } from "./framework/core/fl-framework-exception";
import { FLFrameworkLinkedList } from "./framework/core/fl-framework-linkedlist";
import { FLFrameworkModule } from "./framework/fl-framework-module";
import { ReferencePool } from "./reference-pool/reference-pool";

export class FLFrameworkLaunch {
    private static readonly _frameworkModuleList: FLFrameworkLinkedList<FLFrameworkModule> = new FLFrameworkLinkedList<FLFrameworkModule>();

    /**
     * 轮询所有框架模块。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSeconds 真实流逝时间，单位秒。
     */
    public static update(elapseSeconds: number, realElapseSeconds: number): void {
        let updateError: unknown = null;
        for (const module of this._frameworkModuleList) {
            try {
                module.update(elapseSeconds, realElapseSeconds);
            } catch (error) {
                updateError ??= error;
            }
        }

        if (updateError != null) {
            throw updateError;
        }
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
        ReferencePool.clearAll();

        // TODO: 后续如需统一注销日志系统，可在这里补充关闭流程。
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
        for (const module of this._frameworkModuleList) {
            if (module instanceof type) {
                FLLogger.debug(`[framework] reuse module ${type.name}`);
                return module as T;
            }
        }
        return this.createModule(type);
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

        let current = this._frameworkModuleList.first;
        while (current) {
            if (module.priority > current.value.priority) {
                break;
            }
            current = current.next;
        }

        if (current) {
            this._frameworkModuleList.addBefore(current, module);
        } else {
            this._frameworkModuleList.addLast(module);
        }

        try {
            module.init();
            FLLogger.info(`[framework] module ${type.name} initialized`);
            return module;
        } catch (error) {
            const rollbackCollector = new FLErrorCollector();
            this._frameworkModuleList.remove(module);
            rollbackCollector.capture(error);
            FLLogger.error(`[framework] module ${type.name} init failed`, error);
            rollbackCollector.run(() => module.destroy());
            rollbackCollector.throwIfAny();
            throw error;
        }
    }
}
