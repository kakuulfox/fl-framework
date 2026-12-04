/*
 * @Author: Feeling
 * @Date: 2025-03-12 18:08:59
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\fsm\i-fsm.ts
 * @Description: 状态机接口。
 */

import { Constructor } from "../base/data-struct/type";
import { Variable } from "../base/variable/generic-variable";
import { FsmState } from "./fsm-state";

/**
 * 状态机接口。
 */
export interface IFsm<T> {
    /**
     * 获取状态机名称。
     * @returns 状态机名称。
     */
    get name(): string;

    /**
     * 获取状态机完整名称。
     * @returns 状态机完整名称。
     */
    get fullName(): string;

    /**
     * 获取状态机 Owner。
     * @returns Owner 实例。
     */
    get owner(): T;

    /**
     * 获取状态数量。
     * @returns 状态数量。
     */
    get fsmStateCount(): number;

    /**
     * 获取状态机是否正在运行。
     * @returns 是否正在运行。
     */
    get isRunning(): boolean;

    /**
     * 获取状态机是否已销毁。
     * @returns 是否已销毁。
     */
    get isDestroyed(): boolean;

    /**
     * 获取当前状态。
     * @returns 当前状态实例，未启动时返回 `null`。
     */
    get currentState(): FsmState<T> | null;

    /**
     * 获取当前状态持续时间。
     * @returns 当前状态持续时间。
     */
    get currentStateTime(): number;

    /**
     * 启动状态机并进入指定状态。
     * @param state 状态类型。
     */
    start<TState extends Constructor<FsmState<T>>>(state: TState): void;

    /**
     * 检查是否存在指定状态。
     * @param state 状态类型。
     * @returns 是否存在。
     */
    hasState<TState extends Constructor<FsmState<T>>>(state: TState): boolean;

    /**
     * 获取指定状态实例。
     * @param state 状态类型。
     * @returns 状态实例，不存在时返回 `null`。
     */
    getState<TState extends Constructor<FsmState<T>>>(state: TState): FsmState<T> | null;

    /**
     * 获取全部状态。
     * @returns 状态列表。
     */
    getAllStates(): FsmState<T>[];

    /**
     * 更新状态机。
     * @param elapseSeconds 逻辑流逝时间。
     * @param realElapseSeconds 真实流逝时间。
     */
    update(elapseSeconds: number, realElapseSeconds: number): void;

    /**
     * 检查是否存在指定数据。
     * @param key 数据键。
     * @returns 是否存在。
     */
    hasData(key: string): boolean;

    /**
     * 获取状态机数据。
     * @param key 数据键。
     * @returns 数据对象，不存在时返回 `null`。
     */
    getData<TData extends Variable = Variable>(key: string): TData | null;

    /**
     * 设置状态机数据。
     * @param key 数据键。
     * @param value 数据值。
     */
    setData<TData extends Variable = Variable>(key: string, value: TData): void;

    /**
     * 移除状态机数据。
     * @param key 数据键。
     * @returns 是否移除成功。
     */
    removeData(key: string): boolean;
}
