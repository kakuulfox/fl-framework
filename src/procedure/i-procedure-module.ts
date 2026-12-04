import { Constructor } from "../base/data-struct/type";
import { IFsmModule } from "../fsm/i-fsm-module";
import { IProcedureDiagnosticsSnapshot } from "./i-procedure-diagnostics-snapshot";
import { ProcedureBase } from "./procedure-base";

/*
 * @Author: Feeling
 * @Date: 2025-03-20 20:12:34
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\procedure\i-procedure-module.ts
 * @Description: 流程模块接口。
 */

/**
 * 流程模块接口。
 */
export interface IProcedureModule {
    /**
     * 获取当前流程实例。
     * @returns 当前正在运行的流程对象。
     */
    get currentProcedure(): ProcedureBase;

    /**
     * 获取当前流程持续时间。
     * @returns 当前流程已持续的时间。
     */
    get currentProcedureStayTime(): number;

    /**
     * 初始化流程模块。
     * @param fsmManager 状态机模块实例。
     * @param procedures 流程实例列表。
     */
    initialize(fsmManager: IFsmModule, ...procedures: ProcedureBase[]): void;

    /**
     * 启动指定流程。
     * @param procedureType 流程类型。
     */
    startProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): void;

    /**
     * 检查是否存在指定流程。
     * @param procedureType 流程类型。
     * @returns 是否存在。
     */
    hasProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): boolean;

    /**
     * 获取指定流程实例。
     * @param procedureType 流程类型。
     * @returns 流程实例，不存在时返回 `null`。
     */
    getProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): ProcedureBase | null;

    /**
     * 导出当前流程模块诊断快照。
     * @returns 流程模块诊断快照。
     */
    dumpDiagnosticsSnapshot(): IProcedureDiagnosticsSnapshot;
}
