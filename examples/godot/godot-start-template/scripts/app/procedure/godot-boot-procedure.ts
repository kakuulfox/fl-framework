import { FLFrameworkLaunch, procedure, ui } from "fl-framework";
import { GODOT_BOOT_DELAY_SECONDS, GODOT_SPLASH_UI_ID } from "../template-config.js";
import { GodotTemplateLaunchState } from "../services/template-launch-state.js";
import { GodotConfigLoadProcedure } from "./godot-config-load-procedure.js";

/** 启动入口流程：先打开 Splash，再推进配置加载阶段。 */
export class GodotBootProcedure extends procedure.ProcedureBase {
    private _elapsedSeconds = 0;

    override onEnter(): void {
        this._elapsedSeconds = 0;
        GodotTemplateLaunchState.reset();
        GodotTemplateLaunchState.setCurrentProcedure("Boot");
        this.openSplashUI();
    }

    override onUpdate(procedureOwner: procedure.ProcedureOwner, elapseSeconds: number): void {
        this._elapsedSeconds += elapseSeconds;
        if (this._elapsedSeconds < GODOT_BOOT_DELAY_SECONDS) {
            return;
        }

        this.changeState(procedureOwner, GodotConfigLoadProcedure);
    }

    private openSplashUI(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(GODOT_SPLASH_UI_ID) || uiModule.isLoadingUICtrl(GODOT_SPLASH_UI_ID)) {
            return;
        }

        GodotTemplateLaunchState.markScreenOpened("Splash");
        uiModule.openUICtrl(GODOT_SPLASH_UI_ID, {
            userData: {
                source: "GodotBootProcedure"
            }
        });
    }
}
