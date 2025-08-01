/*
 * @Author: Feeling
 * @Date: 2025-03-20 20:22:19
 * @LastEditTime: 2025-04-29 15:20:51
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\procedure\procedure-module.ts
 * @Description: 
 */

import { Constructor } from "../base/data-struct/type";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { IFsm } from "../fsm/i-fsm";
import { IFsmModule } from "../fsm/i-fsm-module";
import { IProcedureModule } from "./i-procedure-module";
import { ProcedureBase } from "./procedure-base";
export class ProcedureModule extends FLFrameworkModule implements IProcedureModule {

    private _fsmManager: IFsmModule;
    private _procedureFsm: IFsm<IProcedureModule>;

    constructor() {
        super();
        this._fsmManager = null;
        this._procedureFsm = null;
    }

    /**
     * 获取游戏框架模块优先级。优先级较高的模块会优先轮询，并且关闭操作会后进行
     */
    public override get priority(): number {
        return -10;
    }

    /**
     * 当前流程。
     */
    get currentProcedure(): ProcedureBase {
        if (!this._procedureFsm) {
            throw new FlFrameworkException("You must initialize procedure first.");
        }
        return this._procedureFsm.currentState as ProcedureBase;
    }

    /**
     * 获取当前流程持续时间。
     */
    get currentProcedureStayTime(): number {
        if (!this._procedureFsm) {
            throw new FlFrameworkException("You must initialize procedure first.");
        }
        return this._procedureFsm.currentStateTime;
    }
    startProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): void {
        if (!this._procedureFsm) {
            throw new FlFrameworkException("You must initialize procedure first.");
        }
        this._procedureFsm.start(procedureType);
    }
    hasProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): boolean {
        if (!this._procedureFsm) {
            throw new FlFrameworkException("You must initialize procedure first.");
        }
        return this._procedureFsm.hasState(procedureType);
    }

    getProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): ProcedureBase {
        if (!this._procedureFsm) {
            throw new FlFrameworkException("You must initialize procedure first.");
        }
        return this._procedureFsm.getState(procedureType) as ProcedureBase;
    }

    public update(elapseSeconds: number, realElapseSec: number) {

    }

    public override destroy(): void {
        if (this._fsmManager) {
            if (this._procedureFsm) {
                this._fsmManager.destroyFsm(this._procedureFsm);
                this._procedureFsm = null;
            }
            this._fsmManager = null;
        }
    }

    public initialize(fsmManager: IFsmModule, ...procedures: ProcedureBase[]): void {
        if (!fsmManager) {
            throw new FlFrameworkException("You must initialize FSM manager first.");
        }
        this._fsmManager = fsmManager;
        this._procedureFsm = this._fsmManager.createFsm(this, ...procedures);
    }
}




