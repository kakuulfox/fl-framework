import { _decorator, BlockInputEvents, Color, Graphics, Label, Node, UITransform } from "cc";
import { applyMaskVisual, bindMaskClose, CocosUICtrl, ensureMaskNode, FLFrameworkLaunch, ui } from "fl-framework";
import { TEMPLATE_POPUP_UI_ID } from "../template-config";

const { ccclass } = _decorator;

type OverlayUserData = {
    source?: string;
    openedFrom?: string;
};

@ccclass("TemplateOverlayUICtrl")
export class TemplateOverlayUICtrl extends CocosUICtrl {
    private _maskNode: Node | null = null;
    private _panelNode: Node | null = null;
    private _contentNode: Node | null = null;

    private readonly _closeHandler = (): void => {
        this.closeSelf();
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
        this.syncOverlayStructure();
        this.applyContent(userData as OverlayUserData | undefined);
        this.bindInteractions();
    }

    override onShow(userData?: Object): void {
        super.onShow(userData);
        this.syncOverlayStructure();
        this.applyContent(userData as OverlayUserData | undefined);
        this.bindInteractions();
    }

    override onClose(isShutdown: boolean, userData?: Object): void {
        this.unbindInteractions();
        super.onClose(isShutdown, userData);
    }

    override onRecycle(): void {
        this.unbindInteractions();
        super.onRecycle();
    }

    private syncOverlayStructure(): void {
        this.node.getComponent(BlockInputEvents)?.destroy();

        this._maskNode = ensureMaskNode(this.node, "Mask");
        this._panelNode = this.ensureNode(this.node, "Panel");
        this._contentNode = this.ensureNode(this._panelNode, "Content");

        this._maskNode.setSiblingIndex(0);
        this._panelNode.setSiblingIndex(1);
        this._panelNode.getComponent(BlockInputEvents) ?? this._panelNode.addComponent(BlockInputEvents);

        this.configurePanelLayout();
        this.syncPanelChrome();
        applyMaskVisual(this._maskNode, this.createContext?.maskPolicy, this.node);
        this.ensureLabels();
    }

    private configurePanelLayout(): void {
        if (!this._panelNode || !this._contentNode) {
            return;
        }

        const panelTransform = this._panelNode.getComponent(UITransform) ?? this._panelNode.addComponent(UITransform);
        panelTransform.setContentSize(640, 436);
        this._panelNode.setPosition(0, 0, 0);

        const contentTransform = this._contentNode.getComponent(UITransform) ?? this._contentNode.addComponent(UITransform);
        contentTransform.setContentSize(548, 336);
        this._contentNode.setPosition(0, 0, 0);
    }

    private syncPanelChrome(): void {
        if (!this._panelNode) {
            return;
        }

        const graphics = this._panelNode.getComponent(Graphics) ?? this._panelNode.addComponent(Graphics);
        graphics.clear();

        graphics.fillColor = new Color(11, 20, 36, 250);
        graphics.roundRect(-320, -218, 640, 436, 28);
        graphics.fill();

        graphics.lineWidth = 3;
        graphics.strokeColor = new Color(96, 166, 255, 255);
        graphics.roundRect(-320, -218, 640, 436, 28);
        graphics.stroke();

        const accentNode = this.ensureNode(this._panelNode, "AccentBar");
        const accentTransform = accentNode.getComponent(UITransform) ?? accentNode.addComponent(UITransform);
        accentTransform.setContentSize(500, 6);
        accentNode.setPosition(0, 164, 0);

        const accentGraphics = accentNode.getComponent(Graphics) ?? accentNode.addComponent(Graphics);
        accentGraphics.clear();
        accentGraphics.fillColor = new Color(101, 184, 255, 255);
        accentGraphics.roundRect(-250, -3, 500, 6, 3);
        accentGraphics.fill();
    }

    private ensureLabels(): void {
        this.ensureLabelNode("TagLabel", 0, 146, 500, 24, 14);
        this.ensureLabelNode("TitleLabel", 0, 108, 500, 40, 30);
        this.ensureLabelNode("SubtitleLabel", 0, 74, 500, 26, 16);
        this.ensureLabelNode("BodyLabel", 0, -4, 500, 150, 18);
        this.ensureLabelNode("HintLabel", 0, -128, 500, 44, 15);
    }

    private ensureLabelNode(
        nodeName: string,
        posX: number,
        posY: number,
        width: number,
        height: number,
        fontSize: number
    ): void {
        if (!this._contentNode) {
            return;
        }

        const labelNode = this.ensureNode(this._contentNode, nodeName);
        const transform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        transform.setContentSize(width, height);
        labelNode.setPosition(posX, posY, 0);

        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.fontSize = fontSize;
        label.lineHeight = fontSize + 12;
        label.enableWrapText = true;
        label.color = new Color(240, 246, 255, 255);
    }

    private applyContent(userData?: OverlayUserData): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        const popupVisible = uiModule.hasUICtrl(TEMPLATE_POPUP_UI_ID) ? "是" : "否";
        const openSource = this.resolveOpenSource(userData);
        const modalPolicy = this.createContext?.modalPolicy;
        const affectedLayers = modalPolicy?.affectLayers?.join(" / ") ?? "页面 / HUD / 弹框";

        this.updateLabel("TagLabel", "高优先级覆盖层");
        this.updateLabel("TitleLabel", "优先覆盖层");
        this.updateLabel("SubtitleLabel", `来源：${this.resolveOpenSourceLabel(openSource)}`);
        this.updateLabel(
            "BodyLabel",
            [
                "这一层适合承载强阻断引导、全局流程中断或高优先级提示。",
                "它会停留在弹框之上，同时避免下层界面被重新构建。",
                `弹框仍在栈中：${popupVisible}`,
                `受影响层级：${affectedLayers}`,
                `下层暂停：${modalPolicy?.pauseBelow ? "开启" : "关闭"}  |  特效挂起：${modalPolicy?.suspendHeavyEffectsBelow ? "开启" : "关闭"}  |  页面冻结：${modalPolicy?.freezeBelow ? "开启" : "关闭"}`
            ].join("\n")
        );
        this.updateLabel("HintLabel", "先关闭覆盖层，再回到弹框或页面层。");
    }

    private bindInteractions(): void {
        if (!this._maskNode) {
            return;
        }

        bindMaskClose(this._maskNode, this._closeHandler, this.createContext?.closePolicy, this.createContext?.maskPolicy);
    }

    private unbindInteractions(): void {
        if (!this._maskNode) {
            return;
        }

        bindMaskClose(this._maskNode, null, this.createContext?.closePolicy, this.createContext?.maskPolicy);
    }

    private closeSelf(): void {
        if (this.createContext?.closePolicy?.allowManualClose === false) {
            return;
        }

        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (!uiModule.hasUICtrl(this.UIID)) {
            return;
        }

        uiModule.closeUICtrl(this.UIID, {
            source: "TemplateOverlayUICtrl"
        });
    }

    private resolveOpenSource(userData?: OverlayUserData): string {
        return userData?.source ?? userData?.openedFrom ?? "unknown";
    }

    private resolveOpenSourceLabel(source: string): string {
        switch (source) {
            case "QuickActionPanel":
                return "工具面板";
            case "FrameworkEntry":
                return "框架入口";
            case "hud-overlay":
                return "工具面板按钮";
            case "keyboard-o":
                return "快捷键 O";
            case "unknown":
                return "未知";
            default:
                return source;
        }
    }

    private updateLabel(nodeName: string, content: string): void {
        const label = this._contentNode?.getChildByName(nodeName)?.getComponent(Label) ?? null;
        if (!label) {
            return;
        }

        label.string = content;
        switch (nodeName) {
            case "TagLabel":
                label.color = new Color(111, 194, 255, 255);
                label.horizontalAlign = 1;
                break;
            case "TitleLabel":
                label.color = new Color(240, 246, 255, 255);
                label.horizontalAlign = 1;
                break;
            case "SubtitleLabel":
                label.color = new Color(190, 212, 242, 255);
                label.horizontalAlign = 1;
                break;
            case "HintLabel":
                label.color = new Color(170, 190, 214, 255);
                label.horizontalAlign = 1;
                break;
            default:
                label.color = new Color(228, 237, 246, 255);
                label.horizontalAlign = 0;
                break;
        }
    }

    private ensureNode(parent: Node, nodeName: string): Node {
        const existing = parent.getChildByName(nodeName);
        if (existing) {
            return existing;
        }

        const node = new Node(nodeName);
        parent.addChild(node);
        return node;
    }
}
