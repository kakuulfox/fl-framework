import { FLFrameworkLaunch, procedure, ui } from "fl-framework";
import { TEMPLATE_LOBBY_UI_ID } from "../template-config";

/**
 * 示例大厅流程。
 * 用于演示登录完成后，业务流程继续通过 UI 框架打开下一张 Page。
 */
export class TemplateLobbyProcedure extends procedure.ProcedureBase {
    override onEnter(): void {
        this.openLobbyUI();
    }

    override onExit(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (!uiModule.hasUICtrl(TEMPLATE_LOBBY_UI_ID) && !uiModule.isLoadingUICtrl(TEMPLATE_LOBBY_UI_ID)) {
            return;
        }

        uiModule.closeUICtrl(TEMPLATE_LOBBY_UI_ID, {
            source: "TemplateLobbyProcedure"
        });
    }

    private openLobbyUI(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(TEMPLATE_LOBBY_UI_ID) || uiModule.isLoadingUICtrl(TEMPLATE_LOBBY_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(TEMPLATE_LOBBY_UI_ID, {
            userData: {
                source: "TemplateLobbyProcedure"
            }
        });
    }
}
