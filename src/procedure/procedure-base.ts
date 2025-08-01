/*
 * @Author: Feeling
 * @Date: 2025-03-20 20:13:29
 * @LastEditTime: 2025-03-20 22:42:31
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\procedure\procedure-base.ts
 * @Description: 流程基类。
 */


import { FsmState } from "../fsm/fsm-state";
import { IFsm } from "../fsm/i-fsm";
import { IProcedureModule } from "./i-procedure-module";
type ProcedureOwner = IFsm<IProcedureModule>
export abstract class ProcedureBase extends FsmState<IProcedureModule>{

    /**
     * 初始化。
     * @param fsm 有限状态机。
     */
    public onInit(procedureOwner: ProcedureOwner): void {

    }

    /**
     * 进入状态。
     * @param fsm 有限状态机。
     */
    public onEnter(procedureOwner: ProcedureOwner): void {

    }

    /**
     * 离开状态。
     * @param fsm 有限状态机。
     */
    public onExit(procedureOwner: ProcedureOwner): void {

    }

    /**
     * 更新状态。
     * @param fsm 有限状态机。
     * @param elapseSeconds 逻辑流逝时间，以秒为单位。
     * @param realElapseSeconds 真实流逝时间，以秒为单位。
     */
    public onUpdate(procedureOwner: ProcedureOwner, elapseSeconds: number, realElapseSeconds: number): void {

    }

    /**
     * 销毁状态。
     * @param fsm 有限状态机。
     */
    public onDestroy(procedureOwner: ProcedureOwner): void {

    }
}