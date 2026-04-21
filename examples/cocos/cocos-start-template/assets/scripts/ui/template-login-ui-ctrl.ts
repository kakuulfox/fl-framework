import { _decorator, BlockInputEvents, Color, Graphics, Label, Node, UITransform } from "cc";
import { CocosUICtrl, FLFrameworkLaunch, ui } from "fl-framework";
import { TEMPLATE_GUIDE_UI_ID } from "../template-config";
import { TemplateBusinessFlowState } from "../services/template-business-flow-state";

const { ccclass } = _decorator;

@ccclass("TemplateLoginUICtrl")
export class TemplateLoginUICtrl extends CocosUICtrl {
    private readonly _enterLobbyHandler = (): void => {
        TemplateBusinessFlowState.requestLobbyFlow();
    };

    private readonly _openGuideHandler = (): void => {
        this.openFrameworkGuide();
    };

    override onInit(
        UIID: number,
        uiCtrlAssetName: string,
        uiGroup: ui.IUIGroup,
        pauseCoverdUiCtrl: boolean,
        isNewInstance: boolean,
        userData: Object
    ): void {
        super.onInit(UIID, uiCtrlAssetName, uiGroup, pauseCoverdUiCtrl, isNewInstance, userData);
        this.syncView();
    }

    override onShow(userData?: Object): void {
        super.onShow(userData);
        this.syncView();
    }

    private syncView(): void {
        this.syncRoot();
        this.drawRoundedCard(this.node, 720, 1280, 0, new Color(6, 13, 24, 246), new Color(6, 13, 24, 255), 0);

        const panel = this.ensureNode(this.node, "LoginPanel");
        panel.setPosition(0, 0, 0);
        const panelTransform = panel.getComponent(UITransform) ?? panel.addComponent(UITransform);
        panelTransform.setContentSize(620, 520);
        this.drawRoundedCard(panel, 620, 520, 34, new Color(12, 27, 48, 252), new Color(89, 154, 236, 255), 2.5);

        const accent = this.ensureNode(panel, "Accent");
        accent.setPosition(-250, 154, 0);
        this.drawRoundedCard(accent, 8, 120, 4, new Color(255, 198, 96, 255), new Color(255, 198, 96, 255), 0);

        this.syncLabel(panel, "TitleLabel", "登录流程样例", -220, 176, 440, 56, 34, 44, true);
        this.syncLabel(panel, "SubtitleLabel", "LoginProcedure 打开 Page，登录完成后切到 LobbyProcedure。", -220, 126, 470, 34, 18, 28, false);
        this.syncLabel(
            panel,
            "BodyLabel",
            [
                "这张页不是场景手拖节点，而是通过 UIShowConfigRegistry 注册，再由 TemplateLoginProcedure 打开。",
                "真实项目可以在这里替换账号 SDK、公告、区服选择、协议确认和登录 RPC。",
                "点击登录按钮后，UI 只发出业务请求，Procedure 负责切换到大厅流程。"
            ].join("\n"),
            0,
            36,
            520,
            116,
            17,
            28,
            false
        );

        this.syncButton(panel, "LoginButton", -118, -124, 210, "模拟登录", this._enterLobbyHandler);
        this.syncButton(panel, "GuideButton", 118, -124, 210, "查看接入章节", this._openGuideHandler);
        this.syncLabel(panel, "HintLabel", "范例边界：这里只演示流程和 UI 框架接线，真实账号协议由项目侧替换。", 0, -200, 520, 34, 15, 22, false);
    }

    private syncRoot(): void {
        const transform = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
        transform.setContentSize(720, 1280);
        this.node.getComponent(BlockInputEvents) ?? this.node.addComponent(BlockInputEvents);
    }

    private openFrameworkGuide(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(TEMPLATE_GUIDE_UI_ID) || uiModule.isLoadingUICtrl(TEMPLATE_GUIDE_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(TEMPLATE_GUIDE_UI_ID, {
            userData: {
                source: "TemplateLoginUICtrl",
                openedFrom: "login-guide",
                initialTopic: "bootstrap"
            }
        });
    }

    private syncButton(parent: Node, nodeName: string, posX: number, posY: number, width: number, text: string, handler: () => void): void {
        const button = this.ensureNode(parent, nodeName);
        button.setPosition(posX, posY, 0);
        button.getComponent(BlockInputEvents) ?? button.addComponent(BlockInputEvents);
        const transform = button.getComponent(UITransform) ?? button.addComponent(UITransform);
        transform.setContentSize(width, 48);
        this.drawRoundedCard(button, width, 48, 20, new Color(23, 48, 82, 255), new Color(113, 181, 255, 255), 2);

        this.syncLabel(button, `${nodeName}Label`, text, 0, 0, width - 24, 28, 16, 22, true, 1);
        button.off(Node.EventType.TOUCH_END, handler, this);
        button.on(Node.EventType.TOUCH_END, handler, this);
    }

    private syncLabel(
        parent: Node,
        nodeName: string,
        text: string,
        posX: number,
        posY: number,
        width: number,
        height: number,
        fontSize: number,
        lineHeight: number,
        bold: boolean,
        horizontalAlign = 0
    ): void {
        const node = this.ensureNode(parent, nodeName);
        node.setPosition(posX, posY, 0);
        const transform = node.getComponent(UITransform) ?? node.addComponent(UITransform);
        transform.setContentSize(width, height);

        const label = node.getComponent(Label) ?? node.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = lineHeight;
        label.isBold = bold;
        label.enableWrapText = true;
        label.horizontalAlign = horizontalAlign;
        label.verticalAlign = 1;
        label.color = new Color(245, 248, 252, 255);
    }

    private drawRoundedCard(node: Node, width: number, height: number, radius: number, fillColor: Color, strokeColor: Color, strokeWidth: number): void {
        const graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = fillColor;
        graphics.roundRect(-width / 2, -height / 2, width, height, radius);
        graphics.fill();
        if (strokeWidth > 0) {
            graphics.lineWidth = strokeWidth;
            graphics.strokeColor = strokeColor;
            graphics.roundRect(-width / 2, -height / 2, width, height, radius);
            graphics.stroke();
        }
    }

    private ensureNode(parent: Node, nodeName: string): Node {
        const existing = parent.getChildByName(nodeName);
        if (existing) {
            existing.layer = parent.layer;
            return existing;
        }

        const node = new Node(nodeName);
        node.layer = parent.layer;
        parent.addChild(node);
        return node;
    }
}
