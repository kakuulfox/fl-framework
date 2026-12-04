/*
 * @Author: Feeling
 * @Date: 2025-03-20 20:22:19
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\procedure\procedure-module.ts
 * @Description: 流程模块。
 */

import { Constructor } from "../base/data-struct/type";
import { FLFrameworkLaunch } from "../base/fl-framework-launch";
import { FLLogger } from "../base/fl-logger";
import { recordRuntimeProfilerTimelineEvent } from "../base/fl-runtime-profiler-trace";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { FsmModule } from "../fsm/fsm-module";
import { IFsm } from "../fsm/i-fsm";
import { IFsmModule } from "../fsm/i-fsm-module";
import { IProcedureDiagnosticsSnapshot } from "./i-procedure-diagnostics-snapshot";
import { IProcedureModule } from "./i-procedure-module";
import { ProcedureBase } from "./procedure-base";

/**
 * 流程模块实现。
 */
export class ProcedureModule extends FLFrameworkModule implements IProcedureModule {
    private _fsmManager: IFsmModule | null;
    private _procedureFsm: IFsm<IProcedureModule> | null;

    constructor() {
        super();
        this._fsmManager = null;
        this._procedureFsm = null;
    }

    /**
     * 获取流程模块优先级。
     * 优先级较高的模块会更早轮询，并且在关闭时更晚销毁。
     */
    public override get priority(): number {
        return -10;
    }

    public override get diagnosticModuleId(): string {
        return "procedure";
    }

    /**
     * 获取当前流程。
     */
    get currentProcedure(): ProcedureBase {
        this.ensureRunning();
        return this._procedureFsm!.currentState as ProcedureBase;
    }

    /**
     * 获取当前流程已持续的时间。
     */
    get currentProcedureStayTime(): number {
        this.ensureRunning();
        return this._procedureFsm!.currentStateTime;
    }

    /**
     * 启动指定流程。
     * @param procedureType 流程类型。
     */
    startProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): void {
        this.ensureInitialized();
        FLLogger.info(`[framework][procedure] start ${procedureType.name}`);
        recordRuntimeProfilerTimelineEvent({
            category: "procedure",
            name: "procedure.start.request",
            ownerId: procedureType.name,
            ownerType: "procedure",
            source: "ProcedureModule",
            tags: ["procedure"],
            data: {
                procedureName: procedureType.name
            }
        });
        this._procedureFsm!.start(procedureType);
        recordRuntimeProfilerTimelineEvent({
            category: "procedure",
            name: "procedure.started",
            ownerId: procedureType.name,
            ownerType: "procedure",
            source: "ProcedureModule",
            tags: ["procedure"],
            data: {
                procedureName: procedureType.name
            }
        });
    }

    /**
     * 检查是否存在指定流程。
     * @param procedureType 流程类型。
     * @returns 是否存在。
     */
    hasProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): boolean {
        this.ensureInitialized();
        return this._procedureFsm!.hasState(procedureType);
    }

    /**
     * 获取指定流程实例。
     * @param procedureType 流程类型。
     * @returns 流程实例，不存在时返回 `null`。
     */
    getProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): ProcedureBase | null {
        this.ensureInitialized();
        return (this._procedureFsm!.getState(procedureType) as ProcedureBase | null) ?? null;
    }

    /**
     * 导出当前流程模块诊断快照。
     * 该方法只读取状态，不会触发流程初始化或状态切换。
     */
    public dumpDiagnosticsSnapshot(): IProcedureDiagnosticsSnapshot {
        if (!this._procedureFsm) {
            return {
                currentProcedureName: null,
                currentProcedureStayTime: 0,
                initialized: false,
                procedureCount: 0,
                procedures: [],
                running: false
            };
        }

        const currentProcedure = this._procedureFsm.currentState as ProcedureBase | null;
        const currentProcedureName = currentProcedure?.constructor.name ?? null;
        const procedures = this._procedureFsm.getAllStates()
            .map((state) => ({
                current: state === currentProcedure,
                name: state.constructor.name
            }))
            .sort((a, b) => a.name.localeCompare(b.name));

        return {
            currentProcedureName,
            currentProcedureStayTime: this._procedureFsm.isRunning ? this._procedureFsm.currentStateTime : 0,
            initialized: true,
            procedureCount: procedures.length,
            procedures,
            running: this._procedureFsm.isRunning
        };
    }

    public update(elapseSeconds: number, realElapseSec: number) {
        if (FLFrameworkLaunch.isUpdating && this._fsmManager && FLFrameworkLaunch.tryGetModule(FsmModule) === this._fsmManager) {
            // FsmModule 已在同一轮 FLFrameworkLaunch.update 中驱动过 _procedureFsm，避免每帧双倍轮询。
            return;
        }
        this._procedureFsm?.update(elapseSeconds, realElapseSec);
    }

    public override destroy(): void {
        let destroyError: unknown = null;
        if (this._fsmManager && this._procedureFsm) {
            try {
                this._fsmManager.destroyFsm(this._procedureFsm);
            } catch (error) {
                destroyError = error;
            }
        }

        this._procedureFsm = null;
        this._fsmManager = null;

        if (destroyError != null) {
            throw destroyError;
        }
    }

    /**
     * 初始化流程模块。
     * @param fsmManager 状态机模块。
     * @param procedures 流程实例列表。
     */
    public initialize(fsmManager: IFsmModule, ...procedures: ProcedureBase[]): void {
        if (!fsmManager) {
            throw new FlFrameworkException("You must initialize FSM manager first.");
        }
        this.validateProcedures(procedures);
        FLLogger.info(`[framework][procedure] initialize with ${procedures.map(procedure => procedure.constructor.name).join(", ")}`);
        if (this._fsmManager && this._procedureFsm) {
            const previousFsmManager = this._fsmManager;
            const previousProcedureFsm = this._procedureFsm;
            try {
                previousFsmManager.destroyFsm(previousProcedureFsm);
                this._procedureFsm = null;
                this._fsmManager = null;
            } catch (error) {
                const registeredProcedureFsm = previousFsmManager.getFsm(this.constructor as Constructor<IProcedureModule>);
                if (registeredProcedureFsm === previousProcedureFsm) {
                    this._fsmManager = previousFsmManager;
                    this._procedureFsm = previousProcedureFsm;
                } else {
                    this._fsmManager = null;
                    this._procedureFsm = null;
                }
                throw error;
            }
        }
        this._fsmManager = fsmManager;
        try {
            this._procedureFsm = this._fsmManager.createFsm(this, ...procedures);
        } catch (error) {
            this._fsmManager = null;
            this._procedureFsm = null;
            throw error;
        }
        recordRuntimeProfilerTimelineEvent({
            category: "procedure",
            name: "procedure.initialized",
            ownerId: "ProcedureModule",
            ownerType: "procedure-module",
            source: "ProcedureModule",
            tags: ["procedure"],
            data: {
                procedureCount: procedures.length,
                procedures: procedures.map((procedure) => procedure.constructor.name)
            }
        });
    }

    /**
     * 确保流程系统已初始化。
     */
    private ensureInitialized(): void {
        if (!this._procedureFsm) {
            throw new FlFrameworkException("You must initialize procedure first.");
        }
    }

    /**
     * 确保流程系统已经启动。
     */
    private ensureRunning(): void {
        this.ensureInitialized();
        if (!this._procedureFsm!.isRunning) {
            throw new FlFrameworkException("Procedure has not started yet.");
        }
    }

    /**
     * 校验流程列表。
     * @param procedures 流程实例列表。
     */
    private validateProcedures(procedures: ProcedureBase[]): void {
        if (!procedures || procedures.length <= 0) {
            throw new FlFrameworkException("You must provide at least one procedure.");
        }

        const procedureTypes = new Set<Function>();
        for (const procedure of procedures) {
            if (!procedure) {
                throw new FlFrameworkException("Procedure is invalid.");
            }

            const procedureType = procedure.constructor;
            if (procedureTypes.has(procedureType)) {
                throw new FlFrameworkException(`Procedure ${procedureType.name} is already exists.`);
            }
            procedureTypes.add(procedureType);
        }
    }
}
