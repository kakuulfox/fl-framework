import { _decorator, BlockInputEvents, Color, Graphics, Label, Node, UIRenderer, UITransform } from "cc";
import { CocosUICtrl, ui } from "fl-framework";
import { TemplateLaunchState } from "../services/template-launch-state";

const { ccclass } = _decorator;

@ccclass("TemplateSplashUICtrl")
export class TemplateSplashUICtrl extends CocosUICtrl {
    private _refreshElapsedSeconds = 0;

    override onInit(
        UIID: number,
        uiCtrlAssetName: string,
        uiGroup: ui.IUIGroup,
        pauseCoverdUiCtrl: boolean,
        isNewInstance: boolean,
        userData: Object
    ): void {
        super.onInit(UIID, uiCtrlAssetName, uiGroup, pauseCoverdUiCtrl, isNewInstance, userData);
        this.normalizeRendererMaterials();
        this.syncLayout();
        this.applyContent();
    }

    override onShow(userData?: Object): void {
        super.onShow(userData);
        this._refreshElapsedSeconds = 0;
        this.normalizeRendererMaterials();
        this.syncLayout();
        this.applyContent();
    }

    override onUpdate(elapseSeconds: number, realElapseSeconds: number): void {
        void realElapseSeconds;
        this._refreshElapsedSeconds += elapseSeconds;
        if (this._refreshElapsedSeconds < 0.08) {
            return;
        }

        this._refreshElapsedSeconds = 0;
        this.applyContent();
    }

    private syncLayout(): void {
        this.node.getComponent(BlockInputEvents) ?? this.node.addComponent(BlockInputEvents);

        const bgNode = this.node.getChildByName("Bg");
        const panelNode = this.node.getChildByName("Panel");
        if (!bgNode || !panelNode) {
            return;
        }

        this.drawBackdrop(bgNode);
        this.drawPanel(panelNode);
        this.updateLabelLayout("TitleLabel", 0, 148, 540, 58, 34, 44, 1, true);
        this.updateLabelLayout("StageLabel", 0, 88, 540, 34, 19, 28, 1, false);
        this.updateLabelLayout("BodyLabel", 0, 8, 520, 126, 16, 22, 0, false);
        this.updateLabelLayout("HintLabel", 0, -168, 520, 44, 15, 22, 1, false);
        this.drawProgress(0);
    }

    private applyContent(): void {
        const snapshot = TemplateLaunchState.snapshot();
        const progress = this.resolveProgress();
        const stageName = this.resolveStageName();

        this.updateLabel("TitleLabel", "fl-framework 启动中");
        this.updateLabel("StageLabel", `${stageName} / ${(progress * 100).toFixed(0)}%`);
        this.updateLabel(
            "BodyLabel",
            [
                "标准流程：FrameworkEntry.start → bootstrap → Procedure。",
                "Boot 打开 Splash，随后推进配置、热更、网络和预加载。",
                `配置：${this.toChineseStatus(snapshot.configStatus)} / ${snapshot.configMessage}`,
                `热更：${this.toChineseStatus(snapshot.hotUpdateStatus)} / ${snapshot.hotUpdateMessage}`,
                `网络：${this.toChineseStatus(snapshot.networkStatus)} / ${snapshot.networkMessage}`
            ].join("\n")
        );
        this.updateLabel("HintLabel", "启动完成后先进入首页，再自动打开框架说明 UI。");
        this.drawProgress(progress);
    }

    private resolveStageName(): string {
        const snapshot = TemplateLaunchState.snapshot();
        if (snapshot.configStatus === "idle") {
            return "启动框架";
        }
        if (snapshot.configStatus === "running") {
            return "加载启动配置";
        }
        if (snapshot.hotUpdateStatus === "idle" || snapshot.hotUpdateStatus === "running") {
            return "检查热更资源";
        }
        if (snapshot.networkStatus === "idle" || snapshot.networkStatus === "running") {
            return "准备网络网关";
        }

        return "进入首页";
    }

    private resolveProgress(): number {
        const snapshot = TemplateLaunchState.snapshot();
        let progress = 0.08;

        if (snapshot.configStatus === "running") {
            progress = 0.18;
        } else if (snapshot.configStatus === "success" || snapshot.configStatus === "failed") {
            progress = 0.3;
        }

        if (snapshot.hotUpdateStatus === "running") {
            progress = Math.max(progress, 0.3 + snapshot.hotUpdateProgress.progress * 0.3);
        } else if (snapshot.hotUpdateStatus === "success" || snapshot.hotUpdateStatus === "failed") {
            progress = Math.max(progress, 0.62);
        }

        if (snapshot.networkStatus === "running") {
            progress = Math.max(progress, 0.62 + snapshot.networkProgress.progress * 0.26);
        } else if (snapshot.networkStatus === "success" || snapshot.networkStatus === "failed") {
            progress = Math.max(progress, 0.92);
        }

        return Math.min(Math.max(progress, 0.08), 0.98);
    }

    private drawBackdrop(bgNode: Node): void {
        const transform = bgNode.getComponent(UITransform) ?? bgNode.addComponent(UITransform);
        const graphics = bgNode.getComponent(Graphics) ?? bgNode.addComponent(Graphics);
        const width = transform.contentSize.width || 720;
        const height = transform.contentSize.height || 1280;

        graphics.clear();
        graphics.fillColor = new Color(5, 11, 22, 255);
        graphics.rect(-width / 2, -height / 2, width, height);
        graphics.fill();

        graphics.fillColor = new Color(18, 39, 67, 210);
        graphics.circle(-width * 0.32, height * 0.22, 190);
        graphics.fill();

        graphics.fillColor = new Color(28, 56, 86, 170);
        graphics.circle(width * 0.36, -height * 0.16, 230);
        graphics.fill();
    }

    private drawPanel(panelNode: Node): void {
        const transform = panelNode.getComponent(UITransform) ?? panelNode.addComponent(UITransform);
        const width = transform.contentSize.width || 620;
        const height = transform.contentSize.height || 520;
        const graphics = panelNode.getComponent(Graphics) ?? panelNode.addComponent(Graphics);

        graphics.clear();
        graphics.fillColor = new Color(10, 21, 37, 246);
        graphics.roundRect(-width / 2, -height / 2, width, height, 34);
        graphics.fill();

        graphics.lineWidth = 2;
        graphics.strokeColor = new Color(81, 146, 229, 255);
        graphics.roundRect(-width / 2, -height / 2, width, height, 34);
        graphics.stroke();

        graphics.fillColor = new Color(255, 196, 91, 255);
        graphics.roundRect(-width / 2 + 44, height / 2 - 64, width - 88, 6, 3);
        graphics.fill();
    }

    private drawProgress(progress: number): void {
        const trackNode = this.findNode(this.node, "ProgressTrack");
        const fillNode = this.findNode(this.node, "ProgressFill");
        if (!trackNode || !fillNode) {
            return;
        }

        const trackTransform = trackNode.getComponent(UITransform) ?? trackNode.addComponent(UITransform);
        const width = trackTransform.contentSize.width || 460;
        const height = trackTransform.contentSize.height || 14;
        this.drawRounded(trackNode, width, height, height / 2, new Color(20, 35, 55, 255), new Color(67, 114, 179, 255), 1);

        const fillWidth = Math.max(height, width * progress);
        const fillTransform = fillNode.getComponent(UITransform) ?? fillNode.addComponent(UITransform);
        fillTransform.setContentSize(fillWidth, height);
        fillNode.setPosition(-width / 2 + fillWidth / 2, 0, 0);
        this.drawRounded(fillNode, fillWidth, height, height / 2, new Color(255, 196, 91, 255), new Color(255, 196, 91, 255), 0);
    }

    private drawRounded(
        node: Node,
        width: number,
        height: number,
        radius: number,
        fillColor: Color,
        strokeColor: Color,
        strokeWidth: number
    ): void {
        const graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = fillColor;
        graphics.roundRect(-width / 2, -height / 2, width, height, radius);
        graphics.fill();

        if (strokeWidth <= 0) {
            return;
        }

        graphics.lineWidth = strokeWidth;
        graphics.strokeColor = strokeColor;
        graphics.roundRect(-width / 2, -height / 2, width, height, radius);
        graphics.stroke();
    }

    private updateLabel(nodeName: string, content: string): void {
        const label = this.findNode(this.node, nodeName)?.getComponent(Label) ?? null;
        if (!label) {
            return;
        }

        label.string = content;
        label.enableWrapText = true;
    }

    private updateLabelLayout(
        nodeName: string,
        posX: number,
        posY: number,
        width: number,
        height: number,
        fontSize: number,
        lineHeight: number,
        horizontalAlign: number,
        bold: boolean
    ): void {
        const labelNode = this.findNode(this.node, nodeName);
        const label = labelNode?.getComponent(Label) ?? null;
        const transform = labelNode?.getComponent(UITransform) ?? null;
        if (!labelNode || !label || !transform) {
            return;
        }

        labelNode.setPosition(posX, posY, 0);
        transform.setContentSize(width, height);
        label.fontSize = fontSize;
        label.lineHeight = lineHeight;
        label.horizontalAlign = horizontalAlign;
        label.verticalAlign = 1;
        label.isBold = bold;
        label.enableWrapText = true;
    }

    private findNode(root: Node, nodeName: string): Node | null {
        if (root.name === nodeName) {
            return root;
        }

        for (const child of root.children) {
            const found = this.findNode(child, nodeName);
            if (found) {
                return found;
            }
        }

        return null;
    }

    private toChineseStatus(value: string): string {
        switch (value) {
            case "idle":
                return "未开始";
            case "running":
                return "进行中";
            case "success":
                return "完成";
            case "failed":
                return "失败";
            default:
                return value;
        }
    }

    private normalizeRendererMaterials(): void {
        const renderers = this.node.getComponentsInChildren(UIRenderer);
        for (const renderer of renderers) {
            const maybeMaterial = renderer.customMaterial as unknown as { passes?: unknown[] } | null;
            if (maybeMaterial && !Array.isArray(maybeMaterial.passes)) {
                renderer.customMaterial = null;
            }
        }
    }
}
