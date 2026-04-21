import { FLFrameworkLaunch, procedure, ui } from "fl-framework";
import { TEMPLATE_LOGIN_UI_ID } from "../template-config";
import { TemplateBusinessFlowState } from "../services/template-business-flow-state";
import { TemplateLobbyProcedure } from "./template-lobby-procedure";

/**
 * 示例登录流程。
 * 这是启动模板提供的第一条可替换业务流程：进入登录页，等待 UI 发起进入大厅请求。
 */
export class TemplateLoginProcedure extends procedure.ProcedureBase {
    override onEnter(): void {
        this.openLoginUI();
    }

    override onUpdate(procedureOwner: procedure.ProcedureOwner): void {
        if (!TemplateBusinessFlowState.consumeLobbyFlowRequest()) {
            return;
        }

        this.changeState(procedureOwner, TemplateLobbyProcedure);
    }

    override onExit(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (!uiModule.hasUICtrl(TEMPLATE_LOGIN_UI_ID) && !uiModule.isLoadingUICtrl(TEMPLATE_LOGIN_UI_ID)) {
            return;
        }

        uiModule.closeUICtrl(TEMPLATE_LOGIN_UI_ID, {
            source: "TemplateLoginProcedure",
            reason: "enter-lobby"
        });
    }

    private openLoginUI(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(TEMPLATE_LOGIN_UI_ID) || uiModule.isLoadingUICtrl(TEMPLATE_LOGIN_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(TEMPLATE_LOGIN_UI_ID, {
            userData: {
                source: "TemplateLoginProcedure"
            }
        });
    }
}
