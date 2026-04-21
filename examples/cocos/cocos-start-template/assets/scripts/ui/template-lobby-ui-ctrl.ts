import { _decorator, BlockInputEvents, Color, Graphics, Label, Node, UITransform } from "cc";
import { CocosUICtrl, FLFrameworkLaunch, ui } from "fl-framework";
import { TEMPLATE_GUIDE_UI_ID, TEMPLATE_TOAST_UI_ID } from "../template-config";

const { ccclass } = _decorator;

@ccclass("TemplateLobbyUICtrl")
export class TemplateLobbyUICtrl extends CocosUICtrl {
    private readonly _openGuideHandler = (): void => {
        this.openFrameworkGuide();
    };

    private readonly _openToastHandler = (): void => {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(TEMPLATE_TOAST_UI_ID) || uiModule.isLoadingUICtrl(TEMPLATE_TOAST_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(TEMPLATE_TOAST_UI_ID, {
            userData: {
                source: "TemplateLobbyUICtrl",
                openedFrom: "lobby-toast",
                durationSeconds: 2.2,
                message: "大厅页通过 UI 模块打开了 Toast。"
            }
        });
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
        this.drawRoundedCard(this.node, 720, 1280, 0, new Color(5, 16, 18, 246), new Color(5, 16, 18, 255), 0);

        const panel = this.ensureNode(this.node, "LobbyPanel");
        panel.setPosition(0, 0, 0);
        const panelTransform = panel.getComponent(UITransform) ?? panel.addComponent(UITransform);
        panelTransform.setContentSize(620, 520);
        this.drawRoundedCard(panel, 620, 520, 34, new Color(11, 33, 35, 252), new Color(90, 196, 168, 255), 2.5);

        const accent = this.ensureNode(panel, "Accent");
        accent.setPosition(-250, 154, 0);
        this.drawRoundedCard(accent, 8, 120, 4, new Color(255, 198, 96, 255), new Color(255, 198, 96, 255), 0);

        this.syncLabel(panel, "TitleLabel", "大厅流程样例", -220, 176, 440, 56, 34, 44, true);
        this.syncLabel(panel, "SubtitleLabel", "LobbyProcedure 打开下一张 Page，继续演示 HUD / Toast / Guide 协作。", -220, 126, 480, 34, 18, 28, false);
        this.syncLabel(
            panel,
            "BodyLabel",
            [
                "这里对应真实项目里的大厅、主城或角色选择落点。",
                "登录完成后，流程层关闭 Login Page，再打开 Lobby Page。",
                "大厅页可以继续打开 Toast、Popup、Overlay 或 Guide，仍然走同一套 UI 模块。"
            ].join("\n"),
            0,
            36,
            520,
            116,
            17,
            28,
            false
        );

        this.syncButton(panel, "GuideButton", -118, -124, 210, "查看 UI/实体", this._openGuideHandler);
        this.syncButton(panel, "ToastButton", 118, -124, 210, "打开 Toast", this._openToastHandler);
        this.syncLabel(panel, "HintLabel", "真实项目可在这里接任务、背包、商城、主线入口和角色实体。", 0, -200, 520, 34, 15, 22, false);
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
                source: "TemplateLobbyUICtrl",
                openedFrom: "lobby-guide",
                initialTopic: "uiEntity"
            }
        });
    }

    private syncButton(parent: Node, nodeName: string, posX: number, posY: number, width: number, text: string, handler: () => void): void {
        const button = this.ensureNode(parent, nodeName);
        button.setPosition(posX, posY, 0);
        button.getComponent(BlockInputEvents) ?? button.addComponent(BlockInputEvents);
        const transform = button.getComponent(UITransform) ?? button.addComponent(UITransform);
        transform.setContentSize(width, 48);
        this.drawRoundedCard(button, width, 48, 20, new Color(18, 61, 59, 255), new Color(116, 224, 190, 255), 2);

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
