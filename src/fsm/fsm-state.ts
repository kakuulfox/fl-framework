import { Constructor } from "../base/data-struct/type";
import { Fsm } from "./fsm";
import { IFsm } from "./i-fsm";

/*
 * @Author: Feeling
 * @Date: 2025-03-12 18:28:01
 * @LastEditTime: 2025-03-31 16:55:00
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\fsm\fsm-state.ts
 * @Description: 有限状态机状态基类
 */
export abstract class FsmState<T> {

    /**
     * 有限状态机状态初始化时调用。
     * @param fsm 
    */
    public abstract onInit(fsm: IFsm<T>): void;

    /**
     * 有限状态机状态进入时调用。
     * @param fsm 
    */
    public abstract onEnter(fsm: IFsm<T>): void;

    /**
     * 有限状态机状态退出时调用。
     * @param fsm 
    */
    public abstract onExit(fsm: IFsm<T>, isShutdown: boolean): void;

    /**
     * 有限状态机状态轮询时调用。
     * @param fsm 
    */
    public abstract onUpdate(fsm: IFsm<T>, elapseSeconds: number, realElapseSeconds: number): void;

    /**
     * 有限状态机状态销毁时调用。
     * @param fsm 
    */
    public abstract onDestroy(fsm: IFsm<T>): void;

    protected changeState<TState extends Constructor<FsmState<T>>>(fsm: IFsm<T>, state: TState): void {
        const fsmImplement = fsm as Fsm<T>;
        if (!fsmImplement) {
            throw new Error("FSM is invalid.");
        }
        fsmImplement.changeState(state);
    }
}