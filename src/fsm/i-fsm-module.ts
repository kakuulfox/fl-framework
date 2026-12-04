import { Constructor } from "../base/data-struct/type";
import { FsmBase } from "./fsm-base";
import { FsmState } from "./fsm-state";
import { IFsm } from "./i-fsm";

/*
 * @Author: Feeling
 * @Date: 2025-03-16 16:30:43
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\fsm\i-fsm-module.ts
 * @Description: 状态机模块接口。
 */

/**
 * 状态机模块接口。
 */
export interface IFsmModule {
    /**
     * 获取状态机数量。
     * @returns 当前已创建的状态机数量。
     */
    get count(): number;

    /**
     * 检查指定类型和名称的状态机是否存在。
     * @param type Owner 类型。
     * @param name 状态机名称。
     * @returns 是否存在。
     */
    hasFsm<T>(type: Constructor<T>, name?: string): boolean;

    /**
     * 获取指定类型和名称的状态机。
     * @param type Owner 类型。
     * @param name 状态机名称。
     * @returns 状态机实例，不存在时返回 `null`。
     */
    getFsm<T>(type: Constructor<T>, name?: string): IFsm<T> | null;

    /**
     * 获取全部状态机。
     * @param outList 输出列表，传入后会复用。
     * @returns 状态机列表。
     */
    getAllFsms(outList: FsmBase[]): FsmBase[];

    /**
     * 创建状态机。
     * @param owner Owner 实例。
     * @param states 状态集合。
     * @returns 状态机实例。
     */
    createFsm<T>(owner: T, ...states: FsmState<T>[]): IFsm<T>;

    /**
     * 创建带名称的状态机。
     * @param owner Owner 实例。
     * @param name 状态机名称。
     * @param states 状态集合。
     * @returns 状态机实例。
     */
    createFsm<T>(owner: T, name?: string, ...states: FsmState<T>[]): IFsm<T>;

    /**
     * 按类型和名称销毁状态机。
     * @param type Owner 类型。
     * @param name 状态机名称。
     * @returns 是否销毁成功。
     */
    destroyFsm<T>(type: Constructor<T>, name?: string): boolean;

    /**
     * 通过状态机基类实例销毁状态机。
     * @param fsm 状态机基类实例。
     * @returns 是否销毁成功。
     */
    destroyFsm(fsm: FsmBase): boolean;

    /**
     * 通过状态机接口实例销毁状态机。
     * @param fsm 状态机接口实例。
     * @returns 是否销毁成功。
     */
    destroyFsm<T>(fsm: IFsm<T>): boolean
}
