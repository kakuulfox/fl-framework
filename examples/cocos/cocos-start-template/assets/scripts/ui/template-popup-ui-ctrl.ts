import { _decorator, BlockInputEvents, Color, Graphics, Label, Node, UITransform } from "cc";
import { applyMaskVisual, bindMaskClose, CocosUICtrl, ensureMaskNode, FLFrameworkLaunch, ui } from "fl-framework";

const { ccclass } = _decorator;

type PopupUserData = {
    source?: string;
    openedFrom?: string;
};

@ccclass("TemplatePopupUICtrl")
export class TemplatePopupUICtrl extends CocosUICtrl {
    private _maskNode: Node | null = null;
    private _panelNode: Node | null = null;
    private _contentNode: Node | null = null;
    private _closeButtonNode: Node | null = null;

    private readonly _closeByMaskHandler = (): void => {
        this.closeSelf("mask");
    };

    private readonly _closeByButtonHandler = (): void => {
        this.closeSelf("button");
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
        this.syncPopupStructure();
        this.applyContent(userData as PopupUserData | undefined);
        this.bindInteractions();
    }

    override onShow(userData?: Object): void {
        super.onShow(userData);
        this.syncPopupStructure();
        this.applyContent(userData as PopupUserData | undefined);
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

    private syncPopupStructure(): void {
        this.node.getComponent(BlockInputEvents)?.destroy();

        this._maskNode = ensureMaskNode(this.node, "Mask");
        this._panelNode = this.ensureChildNode(this.node, "Panel");
        this._contentNode = this.ensureChildNode(this._panelNode, "Content");

        this._maskNode.setSiblingIndex(0);
        this._panelNode.setSiblingIndex(1);
        this._panelNode.getComponent(BlockInputEvents) ?? this._panelNode.addComponent(BlockInputEvents);

        this.configurePanelLayout(this._panelNode, this._contentNode);
        this.syncPanelChrome(this._panelNode);
        applyMaskVisual(this._maskNode, this.createContext?.maskPolicy, this.node);
        this.ensureLabels(this._contentNode);
        this.syncCloseButton(this._panelNode);
    }

    private configurePanelLayout(panelNode: Node, contentNode: Node): void {
        const panelTransform = panelNode.getComponent(UITransform) ?? panelNode.addComponent(UITransform);
        panelTransform.setContentSize(520, 360);
        panelNode.setPosition(0, 0, 0);

        const contentTransform = contentNode.getComponent(UITransform) ?? contentNode.addComponent(UITransform);
        contentTransform.setContentSize(448, 276);
        contentNode.setPosition(0, 0, 0);
    }

    private syncPanelChrome(panelNode: Node): void {
        const graphics = panelNode.getComponent(Graphics) ?? panelNode.addComponent(Graphics);
        graphics.clear();

        graphics.fillColor = new Color(18, 28, 44, 255);
        graphics.roundRect(-260, -180, 520, 360, 24);
        graphics.fill();

        graphics.lineWidth = 2.5;
        graphics.strokeColor = new Color(84, 145, 226, 255);
        graphics.roundRect(-260, -180, 520, 360, 24);
        graphics.stroke();

        const accentNode = this.ensureChildNode(panelNode, "AccentBar");
        const accentTransform = accentNode.getComponent(UITransform) ?? accentNode.addComponent(UITransform);
        accentTransform.setContentSize(420, 6);
        accentNode.setPosition(0, 136, 0);

        const accentGraphics = accentNode.getComponent(Graphics) ?? accentNode.addComponent(Graphics);
        accentGraphics.clear();
        accentGraphics.fillColor = new Color(255, 197, 96, 255);
        accentGraphics.roundRect(-210, -3, 420, 6, 3);
        accentGraphics.fill();
    }

    private ensureLabels(contentNode: Node): void {
        this.ensureLabelNode(contentNode, "TagLabel", 0, 118, 420, 24, 14);
        this.ensureLabelNode(contentNode, "TitleLabel", 0, 82, 420, 40, 28);
        this.ensureLabelNode(contentNode, "SubtitleLabel", 0, 48, 420, 24, 16);
        this.ensureLabelNode(contentNode, "BodyLabel", 0, -18, 420, 126, 18);
        this.ensureLabelNode(contentNode, "HintLabel", 0, -112, 420, 36, 15);
    }

    private syncCloseButton(panelNode: Node): void {
        const closeButtonNode = this.ensureChildNode(panelNode, "CloseButton");
        closeButtonNode.setPosition(198, 132, 0);
        closeButtonNode.getComponent(BlockInputEvents) ?? closeButtonNode.addComponent(BlockInputEvents);

        const transform = closeButtonNode.getComponent(UITransform) ?? closeButtonNode.addComponent(UITransform);
        transform.setContentSize(82, 34);

        const graphics = closeButtonNode.getComponent(Graphics) ?? closeButtonNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(30, 48, 74, 255);
        graphics.roundRect(-41, -17, 82, 34, 10);
        graphics.fill();
        graphics.lineWidth = 1.8;
        graphics.strokeColor = new Color(120, 170, 238, 255);
        graphics.roundRect(-41, -17, 82, 34, 10);
        graphics.stroke();

        const labelNode = this.ensureChildNode(closeButtonNode, "Label");
        labelNode.setPosition(0, 0, 0);
        const labelTransform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        labelTransform.setContentSize(64, 24);

        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.string = "关闭";
        label.fontSize = 16;
        label.lineHeight = 20;
        label.enableWrapText = false;
        label.horizontalAlign = 1;
        label.verticalAlign = 1;
        label.color = new Color(239, 245, 253, 255);

        closeButtonNode.active = this.createContext?.closePolicy?.allowManualClose !== false;
        this._closeButtonNode = closeButtonNode;
    }

    private ensureLabelNode(
        parent: Node,
        nodeName: string,
        posX: number,
        posY: number,
        width: number,
        height: number,
        fontSize: number
    ): void {
        const labelNode = parent.getChildByName(nodeName) ?? new Node(nodeName);
        if (!labelNode.parent) {
            parent.addChild(labelNode);
        } else if (labelNode.parent !== parent) {
            labelNode.setParent(parent);
        }

        const transform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        transform.setContentSize(width, height);
        labelNode.setPosition(posX, posY, 0);

        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.fontSize = fontSize;
        label.lineHeight = fontSize + 12;
        label.enableWrapText = true;
        label.color = new Color(245, 247, 250, 255);
    }

    private applyContent(userData?: PopupUserData): void {
        const openSource = this.resolveOpenSource(userData);
        const modalPolicy = this.createContext?.modalPolicy;
        const modalSources = modalPolicy?.affectLayers?.join(" / ") ?? "页面 / HUD";

        this.updateLabel("TagLabel", "标准模态");
        this.updateLabel("TitleLabel", "聚焦弹框");
        this.updateLabel("SubtitleLabel", `来源：${this.resolveOpenSourceLabel(openSource)}`);
        this.updateLabel(
            "BodyLabel",
            [
                "这一层适合承载确认、奖励结算或短决策场景。",
                "半透明遮罩会阻断下层输入，但不会销毁下层界面。",
                `受影响层级：${modalSources}`,
                `下层暂停：${modalPolicy?.pauseBelow ? "开启" : "关闭"}  |  页面冻结：${modalPolicy?.freezeBelow ? "开启" : "关闭"}`
            ].join("\n")
        );
        this.updateLabel("HintLabel", "可点击右上角关闭按钮，或点击半透明背景关闭。");
    }

    private bindInteractions(): void {
        if (this._maskNode) {
            bindMaskClose(this._maskNode, this._closeByMaskHandler, this.createContext?.closePolicy, this.createContext?.maskPolicy);
        }

        if (this._closeButtonNode) {
            this._closeButtonNode.off(Node.EventType.TOUCH_END, this._closeByButtonHandler, this);
            this._closeButtonNode.on(Node.EventType.TOUCH_END, this._closeByButtonHandler, this);
        }
    }

    private unbindInteractions(): void {
        if (this._maskNode) {
            bindMaskClose(this._maskNode, null, this.createContext?.closePolicy, this.createContext?.maskPolicy);
        }

        if (this._closeButtonNode) {
            this._closeButtonNode.off(Node.EventType.TOUCH_END, this._closeByButtonHandler, this);
        }
    }

    private closeSelf(closeReason: "button" | "mask"): void {
        if (this.createContext?.closePolicy?.allowManualClose === false) {
            return;
        }

        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (!uiModule.hasUICtrl(this.UIID)) {
            return;
        }

        uiModule.closeUICtrl(this.UIID, {
            source: "TemplatePopupUICtrl",
            closeReason
        });
    }

    private resolveOpenSource(userData?: PopupUserData): string {
        if (userData?.source) {
            return userData.source;
        }
        if (userData?.openedFrom) {
            return userData.openedFrom;
        }
        return "unknown";
    }

    private resolveOpenSourceLabel(source: string): string {
        switch (source) {
            case "TemplateHomeUICtrl":
                return "首页";
            case "QuickActionPanel":
                return "工具面板";
            case "FrameworkEntry":
                return "框架入口";
            case "home":
                return "首页点击";
            case "hud-popup":
                return "工具面板按钮";
            case "keyboard-p":
                return "快捷键 P";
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
                label.color = new Color(255, 208, 114, 255);
                label.horizontalAlign = 1;
                break;
            case "TitleLabel":
                label.color = new Color(245, 247, 250, 255);
                label.horizontalAlign = 1;
                break;
            case "SubtitleLabel":
                label.color = new Color(184, 205, 236, 255);
                label.horizontalAlign = 1;
                break;
            case "HintLabel":
                label.color = new Color(163, 183, 212, 255);
                label.horizontalAlign = 1;
                break;
            default:
                label.color = new Color(232, 239, 247, 255);
                label.horizontalAlign = 0;
                break;
        }
    }

    private ensureChildNode(parent: Node, nodeName: string): Node {
        const existing = parent.getChildByName(nodeName);
        if (existing) {
            return existing;
        }

        const node = new Node(nodeName);
        parent.addChild(node);
        return node;
    }
}
