import { _decorator, Color, Graphics, Label, Node, UITransform } from "cc";
import { CocosUICtrl, FLFrameworkLaunch, ui } from "fl-framework";

const { ccclass } = _decorator;

type ToastUserData = {
    durationSeconds?: number;
    message?: string;
    source?: string;
};

@ccclass("TemplateToastUICtrl")
export class TemplateToastUICtrl extends CocosUICtrl {
    private _panelNode: Node | null = null;
    private _messageNode: Node | null = null;
    private _remainingSeconds = 0;

    override onInit(
        UIID: number,
        uiCtrlAssetName: string,
        uiGroup: ui.IUIGroup,
        pauseCoverdUiCtrl: boolean,
        isNewInstance: boolean,
        userData: Object
    ): void {
        super.onInit(UIID, uiCtrlAssetName, uiGroup, pauseCoverdUiCtrl, isNewInstance, userData);
        this.syncToastStructure();
        this.applyContent(userData as ToastUserData | undefined);
    }

    override onShow(userData?: Object): void {
        super.onShow(userData);
        this.syncToastStructure();
        this.applyContent(userData as ToastUserData | undefined);
    }

    override onClose(isShutdown: boolean, userData?: Object): void {
        this._remainingSeconds = 0;
        super.onClose(isShutdown, userData);
    }

    override onRecycle(): void {
        this._remainingSeconds = 0;
        super.onRecycle();
    }

    override onUpdate(elapseSeconds: number, realElapseSec: number): void {
        super.onUpdate(elapseSeconds, realElapseSec);
        void elapseSeconds;

        if (this._remainingSeconds <= 0) {
            return;
        }

        this._remainingSeconds -= realElapseSec;
        if (this._remainingSeconds <= 0) {
            this.closeSelf();
        }
    }

    private syncToastStructure(): void {
        this._panelNode = this.ensureNode(this.node, "ToastPanel");
        this._messageNode = this.ensureNode(this._panelNode, "MessageLabel");

        const panelTransform = this._panelNode.getComponent(UITransform) ?? this._panelNode.addComponent(UITransform);
        panelTransform.setContentSize(460, 72);
        this._panelNode.setPosition(0, -420, 0);

        const messageTransform = this._messageNode.getComponent(UITransform) ?? this._messageNode.addComponent(UITransform);
        messageTransform.setContentSize(408, 44);
        this._messageNode.setPosition(0, 0, 0);

        const graphics = this._panelNode.getComponent(Graphics) ?? this._panelNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(16, 26, 40, 236);
        graphics.roundRect(-230, -36, 460, 72, 24);
        graphics.fill();

        graphics.lineWidth = 2;
        graphics.strokeColor = new Color(255, 211, 102, 255);
        graphics.roundRect(-230, -36, 460, 72, 24);
        graphics.stroke();

        const label = this._messageNode.getComponent(Label) ?? this._messageNode.addComponent(Label);
        label.fontSize = 18;
        label.lineHeight = 26;
        label.enableWrapText = true;
        label.color = new Color(255, 248, 233, 255);
        label.horizontalAlign = 1;
        label.verticalAlign = 1;
    }

    private applyContent(userData?: ToastUserData): void {
        const label = this._messageNode?.getComponent(Label) ?? null;
        if (!label) {
            return;
        }

        const source = this.resolveSourceLabel(userData?.source ?? "runtime");
        const message = userData?.message ?? "轻量提示不会参与模态栈优先级，只负责短暂反馈。";
        label.string = `${message}\n来源：${source}`;
        this._remainingSeconds = userData?.durationSeconds ?? 2.2;
    }

    private closeSelf(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (!uiModule.hasUICtrl(this.UIID)) {
            return;
        }

        uiModule.closeUICtrl(this.UIID, {
            source: "TemplateToastUICtrl"
        });
    }

    private resolveSourceLabel(source: string): string {
        switch (source) {
            case "QuickActionPanel":
                return "工具面板";
            case "FrameworkEntry":
                return "框架入口";
            case "runtime":
                return "运行时";
            default:
                return source;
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
