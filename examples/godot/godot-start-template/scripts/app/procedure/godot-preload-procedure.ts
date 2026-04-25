import { procedure, recordRuntimeProfilerTimelineEvent } from "fl-framework";
import { GODOT_PRELOAD_DELAY_SECONDS } from "../template-config.js";
import { GodotTemplateLaunchState } from "../services/template-launch-state.js";
import { GodotHomeProcedure } from "./godot-home-procedure.js";

/** 预加载流程：真实项目在这里预热首屏 UI、基础表和首批实体资源。 */
export class GodotPreloadProcedure extends procedure.ProcedureBase {
    private _elapsedSeconds = 0;

    override onEnter(): void {
        this._elapsedSeconds = 0;
        GodotTemplateLaunchState.setCurrentProcedure("Preload");
        GodotTemplateLaunchState.setPreloadStatus("running");
        GodotTemplateLaunchState.setNetworkStatus("success");
        recordRuntimeProfilerTimelineEvent({
            category: "asset",
            name: "godot.preload.begin",
            source: "GodotPreloadProcedure",
            ownerType: "procedure",
            ownerId: "Preload"
        });
    }

    override onUpdate(procedureOwner: procedure.ProcedureOwner, elapseSeconds: number): void {
        this._elapsedSeconds += elapseSeconds;
        if (this._elapsedSeconds < GODOT_PRELOAD_DELAY_SECONDS) {
            return;
        }

        GodotTemplateLaunchState.setPreloadStatus("success");
        this.changeState(procedureOwner, GodotHomeProcedure);
    }
}
