/*
 * @Author: Feeling
 * @Date: 2025-04-22 11:47:57
 * @LastEditTime: 2025-04-22 12:00:10
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\fl-framework-launch.ts
 * @Description: 
*/

import { Constructor } from "./data-struct/type";
import { FlFrameworkException } from "./framework/core/fl-framework-exception";
import { FLFrameworkLinkedList } from "./framework/core/fl-framework-linkedlist";
import { FLFrameworkModule } from "./framework/fl-framework-module";
import { ReferencePool } from "./reference-pool/reference-pool";
export class FLFrameworkLaunch {
    private static readonly _frameworkModuleList: FLFrameworkLinkedList<FLFrameworkModule> = new FLFrameworkLinkedList<FLFrameworkModule>();

    /**
     * 所有游戏框架模块轮询。
     * @param elapseSeconds 逻辑流逝时间，以秒为单位。
     * @param realElapseSeconds 真实流逝时间，以秒为单位。
    */
    public static update(elapseSeconds: number, realElapseSeconds: number): void {
        for (const module of this._frameworkModuleList) {
            module.update(elapseSeconds, realElapseSeconds);
        }
    }

    public static shutdown(): void {
        for (let current = this._frameworkModuleList.last; current != null; current = current.prev) {
            current.value.destroy();
        }
        this._frameworkModuleList.clear();
        ReferencePool.clearAll();

        //设置框架日志 TODO
    }

    public static getModule<T extends FLFrameworkModule>(type: Constructor<T>): T {
        for (const module of this._frameworkModuleList) {
            if (module instanceof type) {
                return module as T;
            }
        }
        return this.createModule(type);
    }

    public static createModule<T extends FLFrameworkModule>(type: Constructor<T>): T {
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
        return module;
    }
}





