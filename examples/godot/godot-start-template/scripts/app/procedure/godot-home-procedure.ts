import { FLFrameworkLaunch, procedure, ui } from "fl-framework";
import {
    GODOT_GUIDE_UI_ID,
    GODOT_HOME_UI_ID,
    GODOT_PROFILER_UI_ID,
    GODOT_SPLASH_UI_ID
} from "../template-config.js";
import { GodotTemplateLaunchState } from "../services/template-launch-state.js";

/** 首页流程：关闭 Splash，打开 Home，并自动打开 Profiler HUD 与 Guide Overlay。 */
export class GodotHomeProcedure extends procedure.ProcedureBase {
    override onEnter(): void {
        GodotTemplateLaunchState.setCurrentProcedure("Home");
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(GODOT_SPLASH_UI_ID)) {
            uiModule.closeUICtrl(GODOT_SPLASH_UI_ID, {
                source: "GodotHomeProcedure"
            });
        }

        this.openOnce(uiModule, GODOT_HOME_UI_ID, "Home");
        this.openOnce(uiModule, GODOT_PROFILER_UI_ID, "ProfilerHUD");
        this.openOnce(uiModule, GODOT_GUIDE_UI_ID, "GuideOverlay");
    }

    private openOnce(uiModule: ui.UIModule, uiId: number, screenName: string): void {
        if (uiModule.hasUICtrl(uiId) || uiModule.isLoadingUICtrl(uiId)) {
            return;
        }

        GodotTemplateLaunchState.markScreenOpened(screenName);
        uiModule.openUICtrl(uiId, {
            userData: {
                source: "GodotHomeProcedure"
            }
        });
    }
}
