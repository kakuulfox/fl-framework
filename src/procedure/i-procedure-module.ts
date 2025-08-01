import { Constructor } from "../base/data-struct/type";
import { IFsmModule } from "../fsm/i-fsm-module";
import { ProcedureBase } from "./procedure-base";

/*
 * @Author: Feeling
 * @Date: 2025-03-20 20:12:34
 * @LastEditTime: 2025-04-21 20:01:17
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\procedure\i-procedure-module.ts
 * @Description: 流程管理器接口。
 */
export interface IProcedureModule {

    /**
     * 当前流程。
     */
    get currentProcedure(): ProcedureBase;

    /**
     * 获取当前流程持续时间。
     */
    get currentProcedureStayTime(): number;

    /**
     * 初始化。
     * @param procedures 流程列表。
     */
    initialize(fsmManager: IFsmModule, ...procedures: ProcedureBase[]): void;

    /**
     * 启动流程。
     * @param procedureType 流程类型。
     * 
     */
    startProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): void;

    /**
     * 是否存在流程。
     * @param procedureType 流程类型。
     * 
     */
    hasProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): boolean;

    /**
     * 获取流程。
     * @param procedureType 
     */
    getProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): ProcedureBase;
}