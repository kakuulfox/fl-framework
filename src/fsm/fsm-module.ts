/*
 * @Author: Feeling
 * @Date: 2025-03-16 17:16:23
 * @LastEditTime: 2026-03-27 20:35:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\fsm\fsm-module.ts
 * @Description: 有限状态机模块实现。
 */

import { TypeNamePair } from "../base/data-struct/type-name-pair";
import { FsmBase } from "./fsm-base";
import { IFsm } from "./i-fsm";
import { IFsmModule } from "./i-fsm-module";
import { Constructor } from "../base/data-struct/type";
import { Fsm } from "./fsm";
import { FsmState } from "./fsm-state";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";

/**
 * 有限状态机模块。
 * 负责创建、查询、更新和销毁框架内的所有状态机实例。
 */
export class FsmModule extends FLFrameworkModule implements IFsmModule {
    /**
     * 初始化状态机模块。
     */
    public override init(): void {

    }

    /**
     * 销毁状态机模块。
     */
    public override destroy(): void {
        this.shutdown();
    }

    private _fsmMap: Map<TypeNamePair, FsmBase>;
    private _tempFsmList: FsmBase[];

    constructor() {
        super();
        this._fsmMap = new Map();
        this._tempFsmList = [];
    }

    /**
     * 获取框架模块优先级。
     * 优先级较高的模块会更早执行更新，关闭时更晚销毁。
     * @returns 模块优先级。
     */
    override get priority(): number {
        return 60;
    }

    /**
     * 获取当前已创建的有限状态机数量。
     * @returns 状态机数量。
     */
    get count(): number {
        return this._fsmMap.size;
    }

    /**
     * 轮询有限状态机。
     * @param elapseSeconds 逻辑流逝时间，以秒为单位。
     * @param realElapseSeconds 真实流逝时间，以秒为单位。
     */
    update(elapseSeconds: number, realElapseSeconds: number): void {
        this._tempFsmList.length = 0;
        if (this._fsmMap.size <= 0) {
            return;
        }
        this._fsmMap.forEach((fsm) => {
            this._tempFsmList.push(fsm);
        });
        for (let i = 0; i < this._tempFsmList.length; i++) {
            const fsm = this._tempFsmList[i];
            if (fsm.isDestroyed) {
                continue;
            }
            fsm.update(elapseSeconds, realElapseSeconds);
        }
    }

    /**
     * 关闭有限状态机管理器。
     */
    shutdown(): void {
        let shutdownError: unknown = null;
        this._fsmMap.forEach((fsm) => {
            try {
                fsm.shutdown();
            } catch (error) {
                shutdownError ??= error;
            }
        });
        this._fsmMap.clear();
        this._tempFsmList.length = 0;

        if (shutdownError != null) {
            throw shutdownError;
        }
    }

    /**
     * 检查指定类型和名称的状态机是否存在。
     * @param type Owner 类型。
     * @param name 状态机名称。
     * @returns 是否存在匹配的状态机。
     */
    hasFsm<T>(type: Constructor<T>, name?: string): boolean {
        return this.internalHasFsm(new TypeNamePair(type, name));
    }

    /**
     * 获取指定类型和名称的状态机。
     * @param type Owner 类型。
     * @param name 状态机名称。
     * @returns 状态机实例；不存在时返回 `null`。
     */
    getFsm<T>(type: Constructor<T>, name?: string): IFsm<T> {
        return this.internalGetFsm(new TypeNamePair(type, name)) as unknown as IFsm<T>;
    }

    /**
     * 获取全部状态机。
     * @param outList 可复用的输出数组。
     * @returns 全部状态机列表。
     */
    getAllFsms(outList?: FsmBase[]): FsmBase[] {
        if (!outList) {
            return [...this._fsmMap.values()];
        }
        outList.length = 0;
        outList.push(...this._fsmMap.values());
        return outList;
    }

    createFsm<T>(owner: T, ...states: FsmState<T>[]): IFsm<T>;
    createFsm<T>(owner: T, name?: string, ...states: FsmState<T>[]): IFsm<T>;

    /**
     * 创建状态机。
     * @param owner 状态机 Owner。
     * @param name 状态机名称，省略时使用默认名称。
     * @param states 状态集合。
     * @returns 创建后的状态机实例。
     */
    createFsm<T>(owner: T, name: string | FsmState<T>, ...states: FsmState<T>[]): IFsm<T> {

        let ownerType: Constructor<T>;
        let fsmName: string;
        if (!owner) {
            throw new FlFrameworkException("Owner must be provided when name is a string.");
        }
        ownerType = <Constructor<T>>owner!.constructor;
        if (typeof name === "string") {
            fsmName = name;
        } else {
            fsmName = ""; // 默认名称为空字符串
            if (name !== undefined) {
                states.unshift(name);
            }
        }

        const typeNamePair = new TypeNamePair(ownerType, fsmName);
        if (this.hasFsm(ownerType, fsmName)) {
            throw new FlFrameworkException(`FSM ${typeNamePair.name} already exists.`);
        }
        const fsm = Fsm.create<T>(fsmName, owner, ...states);
        this._fsmMap.set(typeNamePair, fsm);
        return fsm;
    }
    destroyFsm<T>(type: Constructor<T>, name?: string): boolean;
    destroyFsm(fsm: FsmBase): boolean;

    destroyFsm<T>(fsm: IFsm<T>): boolean

    /**
     * 销毁状态机。
     * @param arg1 Owner 类型、状态机基类实例或状态机接口实例。
     * @param arg2 状态机名称，仅在按类型销毁时使用。
     * @returns 是否成功销毁。
     */
    destroyFsm<T>(arg1: Constructor<T> | FsmBase | IFsm<T>, arg2?: string): boolean {
        if (arg1 instanceof FsmBase) {
            if (arg1.isDestroyed || !arg1.ownerType) {
                return false;
            }
            return this.internalDestroyFsm(new TypeNamePair(arg1.ownerType, arg1.name));
        } else if (typeof arg1 === "function" && typeof arg2 === "string") {
            return this.internalDestroyFsm(new TypeNamePair(arg1, arg2));
        } else if (typeof arg1 === "function" && arg2 === undefined) {
            return this.internalDestroyFsm(new TypeNamePair(arg1, ""));
        }
        throw new FlFrameworkException("Invalid arguments for destroyFsm.");
    }

    /**
     * 检查内部状态机表中是否存在指定键。
     * @param type 状态机语义键。
     * @returns 是否存在。
     */
    internalHasFsm(type: TypeNamePair): boolean {
        return this.findTypeNamePair(type) != null;
    }

    /**
     * 获取内部状态机实例。
     * @param type 状态机语义键。
     * @returns 状态机实例；不存在时返回 `null`。
     */
    internalGetFsm(type: TypeNamePair): FsmBase {
        const fsmKey = this.findTypeNamePair(type);
        return fsmKey ? this._fsmMap.get(fsmKey) : null;
    }

    /**
     * 销毁内部状态机实例。
     * @param type 状态机语义键。
     * @returns 是否成功销毁。
     */
    internalDestroyFsm(type: TypeNamePair): boolean {
        const fsmKey = this.findTypeNamePair(type);
        if (!fsmKey) {
            return false;
        }
        const fsm = this._fsmMap.get(fsmKey);
        if (!fsm) {
            return false;
        }
        let destroyError: unknown = null;
        try {
            fsm.shutdown();
        } catch (error) {
            destroyError = error;
        }

        const deleted = this._fsmMap.delete(fsmKey);
        if (destroyError != null) {
            throw destroyError;
        }
        return deleted;
    }

    /**
     * 根据语义键查找已注册的实际键实例。
     * @param typeNamePair 状态机语义键。
     * @returns 实际存储的键；未找到时返回 `null`。
     */
    private findTypeNamePair(typeNamePair: TypeNamePair): TypeNamePair | null {
        for (const key of this._fsmMap.keys()) {
            if (key.equals(typeNamePair)) {
                return key;
            }
        }
        return null;
    }

}
