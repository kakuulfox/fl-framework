/**
 * 流程状态诊断信息。
 */
export interface IProcedureDiagnosticsStateInfo {
    /** 流程类名。 */
    readonly name: string;

    /** 是否为当前正在运行的流程。 */
    readonly current: boolean;
}

/**
 * 流程模块诊断快照。
 */
export interface IProcedureDiagnosticsSnapshot {
    /** 流程模块是否已经初始化状态机。 */
    readonly initialized: boolean;

    /** 流程状态机是否已经启动。 */
    readonly running: boolean;

    /** 已注册流程数量。 */
    readonly procedureCount: number;

    /** 当前流程类名。 */
    readonly currentProcedureName: string | null;

    /** 当前流程停留时间，单位秒。 */
    readonly currentProcedureStayTime: number;

    /** 已注册流程列表。 */
    readonly procedures: IProcedureDiagnosticsStateInfo[];
}
