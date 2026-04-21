import { FLFrameworkLaunch, procedure, ui } from "fl-framework";
import {
    TEMPLATE_GUIDE_UI_ID,
    TEMPLATE_HOME_UI_ID,
    TEMPLATE_PROFILER_UI_ID,
    TEMPLATE_SPLASH_UI_ID,
    TEMPLATE_STARTUP_GUIDE_DELAY_SECONDS
} from "../template-config";
import { TemplateBusinessFlowState } from "../services/template-business-flow-state";
import { TemplateLaunchState } from "../services/template-launch-state";
import { TemplateLoginProcedure } from "./template-login-procedure";

/**
 * 示例首页流程。
 * 串起商业项目可参考的启动 UI 链路：关闭启动闪屏、打开首页、再打开框架说明 Overlay。
 */
export class TemplateHomeProcedure extends procedure.ProcedureBase {
    private _startupGuideElapsedSeconds = 0;
    private _startupGuideOpenRequested = false;

    override onEnter(): void {
        this._startupGuideElapsedSeconds = 0;
        this._startupGuideOpenRequested = TemplateLaunchState.tryMarkStartupGuideOpened();

        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        this.closeSplashUI(uiModule);
        this.openHomeUI(uiModule);
        this.openProfilerUI(uiModule);
    }

    override onUpdate(procedureOwner: procedure.ProcedureOwner, elapseSeconds: number): void {
        if (TemplateBusinessFlowState.consumeLoginFlowRequest()) {
            this.changeState(procedureOwner, TemplateLoginProcedure);
            return;
        }

        if (!this._startupGuideOpenRequested) {
            return;
        }

        this._startupGuideElapsedSeconds += elapseSeconds;
        if (this._startupGuideElapsedSeconds < TEMPLATE_STARTUP_GUIDE_DELAY_SECONDS) {
            return;
        }

        this._startupGuideOpenRequested = false;
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        this.openGuideUI(uiModule, "startup-flow");
    }

    override onExit(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (!uiModule.hasUICtrl(TEMPLATE_HOME_UI_ID)) {
            return;
        }

        uiModule.closeUICtrl(TEMPLATE_HOME_UI_ID, {
            source: "TemplateHomeProcedure"
        });
    }

    private closeSplashUI(uiModule: ui.IUIModule): void {
        if (!uiModule.hasUICtrl(TEMPLATE_SPLASH_UI_ID) && !uiModule.isLoadingUICtrl(TEMPLATE_SPLASH_UI_ID)) {
            return;
        }

        uiModule.closeUICtrl(TEMPLATE_SPLASH_UI_ID, {
            source: "TemplateHomeProcedure",
            reason: "startup-complete"
        });
    }

    private openHomeUI(uiModule: ui.IUIModule): void {
        if (uiModule.hasUICtrl(TEMPLATE_HOME_UI_ID) || uiModule.isLoadingUICtrl(TEMPLATE_HOME_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(TEMPLATE_HOME_UI_ID, {
            userData: {
                source: "TemplateHomeProcedure"
            }
        });
    }

    private openProfilerUI(uiModule: ui.IUIModule): void {
        if (uiModule.hasUICtrl(TEMPLATE_PROFILER_UI_ID) || uiModule.isLoadingUICtrl(TEMPLATE_PROFILER_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(TEMPLATE_PROFILER_UI_ID, {
            userData: {
                source: "TemplateHomeProcedure"
            }
        });
    }

    private openGuideUI(uiModule: ui.IUIModule, openedFrom: string): void {
        if (uiModule.hasUICtrl(TEMPLATE_GUIDE_UI_ID) || uiModule.isLoadingUICtrl(TEMPLATE_GUIDE_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(TEMPLATE_GUIDE_UI_ID, {
            userData: {
                source: "TemplateHomeProcedure",
                openedFrom,
                initialTopic: "startup"
            }
        });
    }
}
