import { FLFrameworkLaunch, procedure, ui } from "fl-framework";
import { TEMPLATE_BOOT_PROCEDURE_DELAY_SECONDS, TEMPLATE_SPLASH_UI_ID } from "../template-config";
import { TemplateLaunchState } from "../services/template-launch-state";
import { TemplateConfigLoadProcedure } from "./template-config-load-procedure";

/**
 * 示例启动入口流程。
 * 框架完成 bootstrap 后先打开启动闪屏，再继续推进配置、热更、网络和预加载流程。
 */
export class TemplateBootProcedure extends procedure.ProcedureBase {
    private _elapsedSeconds = 0;

    override onEnter(): void {
        this._elapsedSeconds = 0;
        TemplateLaunchState.reset();
        this.openSplashUI();
    }

    override onUpdate(procedureOwner: procedure.ProcedureOwner, elapseSeconds: number): void {
        this._elapsedSeconds += elapseSeconds;
        if (this._elapsedSeconds < TEMPLATE_BOOT_PROCEDURE_DELAY_SECONDS) {
            return;
        }

        this.changeState(procedureOwner, TemplateConfigLoadProcedure);
    }

    private openSplashUI(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(TEMPLATE_SPLASH_UI_ID) || uiModule.isLoadingUICtrl(TEMPLATE_SPLASH_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(TEMPLATE_SPLASH_UI_ID, {
            userData: {
                source: "TemplateBootProcedure"
            }
        });
    }
}