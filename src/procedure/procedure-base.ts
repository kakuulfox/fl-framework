/*
 * @Author: Feeling
 * @Date: 2025-03-20 20:13:29
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\procedure\procedure-base.ts
 * @Description: 流程基类。
 */

import { FsmState } from "../fsm/fsm-state";
import { IFsm } from "../fsm/i-fsm";
import { IProcedureModule } from "./i-procedure-module";

export type ProcedureOwner = IFsm<IProcedureModule>;

/**
 * 流程状态基类。
 */
export abstract class ProcedureBase extends FsmState<IProcedureModule> {
    /**
     * 初始化流程。
     * @param procedureOwner 流程所属的状态机。
     */
    public onInit(procedureOwner: ProcedureOwner): void {
        void procedureOwner;
    }

    /**
     * 进入流程。
     * @param procedureOwner 流程所属的状态机。
     */
    public onEnter(procedureOwner: ProcedureOwner): void {
        void procedureOwner;
    }

    /**
     * 离开流程。
     * @param procedureOwner 流程所属的状态机。
     * @param isShutdown 是否因关闭流程系统而退出。
     */
    public onExit(procedureOwner: ProcedureOwner, isShutdown: boolean): void {
        void procedureOwner;
        void isShutdown;
    }

    /**
     * 更新流程。
     * @param procedureOwner 流程所属的状态机。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSeconds 真实流逝时间，单位秒。
     */
    public onUpdate(procedureOwner: ProcedureOwner, elapseSeconds: number, realElapseSeconds: number): void {
        void procedureOwner;
        void elapseSeconds;
        void realElapseSeconds;
    }

    /**
     * 销毁流程。
     * @param procedureOwner 流程所属的状态机。
     */
    public onDestroy(procedureOwner: ProcedureOwner): void {
        void procedureOwner;
    }
}
