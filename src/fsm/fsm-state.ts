import { Constructor } from "../base/data-struct/type";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { Fsm } from "./fsm";
import { IFsm } from "./i-fsm";

/*
 * @Author: Feeling
 * @Date: 2025-03-12 18:28:01
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\fsm\fsm-state.ts
 * @Description: 有限状态机状态基类。
 */
export abstract class FsmState<T> {
    /**
     * 状态初始化时调用。
     * @param fsm 所属状态机。
     */
    public abstract onInit(fsm: IFsm<T>): void;

    /**
     * 状态进入时调用。
     * @param fsm 所属状态机。
     */
    public abstract onEnter(fsm: IFsm<T>): void;

    /**
     * 状态退出时调用。
     * @param fsm 所属状态机。
     * @param isShutdown 是否由于状态机关闭而退出。
     */
    public abstract onExit(fsm: IFsm<T>, isShutdown: boolean): void;

    /**
     * 状态更新时调用。
     * @param fsm 所属状态机。
     * @param elapseSeconds 逻辑流逝时间。
     * @param realElapseSeconds 真实流逝时间。
     */
    public abstract onUpdate(fsm: IFsm<T>, elapseSeconds: number, realElapseSeconds: number): void;

    /**
     * 状态销毁时调用。
     * @param fsm 所属状态机。
     */
    public abstract onDestroy(fsm: IFsm<T>): void;

    /**
     * 切换到目标状态。
     * @param fsm 所属状态机。
     * @param state 目标状态类型。
     */
    protected changeState<TState extends Constructor<FsmState<T>>>(fsm: IFsm<T>, state: TState): void {
        const fsmImplement = fsm as Fsm<T>;
        if (!fsmImplement) {
            throw new FlFrameworkException("FSM is invalid.");
        }
        fsmImplement.changeState(state);
    }
}
