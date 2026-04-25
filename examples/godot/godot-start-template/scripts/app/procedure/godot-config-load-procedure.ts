import { procedure, recordRuntimeProfilerTimelineEvent } from "fl-framework";
import { GODOT_CONFIG_DELAY_SECONDS } from "../template-config.js";
import { GodotTemplateLaunchState } from "../services/template-launch-state.js";
import { GodotPreloadProcedure } from "./godot-preload-procedure.js";

/** 配置加载流程：真实项目在这里接本地/远程配置、热更开关和环境参数。 */
export class GodotConfigLoadProcedure extends procedure.ProcedureBase {
    private _elapsedSeconds = 0;

    override onEnter(): void {
        this._elapsedSeconds = 0;
        GodotTemplateLaunchState.setCurrentProcedure("ConfigLoad");
        GodotTemplateLaunchState.setConfigStatus("running");
        recordRuntimeProfilerTimelineEvent({
            category: "procedure",
            name: "godot.config.load.begin",
            source: "GodotConfigLoadProcedure",
            ownerType: "procedure",
            ownerId: "ConfigLoad"
        });
    }

    override onUpdate(procedureOwner: procedure.ProcedureOwner, elapseSeconds: number): void {
        this._elapsedSeconds += elapseSeconds;
        if (this._elapsedSeconds < GODOT_CONFIG_DELAY_SECONDS) {
            return;
        }

        GodotTemplateLaunchState.setConfigStatus("success");
        this.changeState(procedureOwner, GodotPreloadProcedure);
    }
}
