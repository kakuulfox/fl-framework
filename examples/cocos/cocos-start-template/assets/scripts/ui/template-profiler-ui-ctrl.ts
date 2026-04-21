import {
    _decorator,
    BlockInputEvents,
    Color,
    Graphics,
    Label,
    Node,
    UITransform,
    view
} from "cc";
import { CocosUICtrl, FLFrameworkLaunch, RuntimeDiagnosticsModule, ui } from "fl-framework";
import { TEMPLATE_DEBUG_UI_ID } from "../template-config";

const { ccclass } = _decorator;

type RuntimeSnapshot = ReturnType<RuntimeDiagnosticsModule["captureSnapshot"]>;

interface StageSize {
    width: number;
    height: number;
}

const REFRESH_INTERVAL_SECONDS = 0.5;
const PANEL_WIDTH = 260;
const PANEL_HEIGHT = 148;
const PANEL_MARGIN = 24;
const DETAIL_BUTTON_WIDTH = 72;
const DETAIL_BUTTON_HEIGHT = 28;
const HORIZONTAL_ALIGN_LEFT = 0;
const HORIZONTAL_ALIGN_CENTER = 1;
const VERTICAL_ALIGN_CENTER = 1;

@ccclass("TemplateProfilerUICtrl")
export class TemplateProfilerUICtrl extends CocosUICtrl {
    private _panelNode: Node | null = null;
    private _fpsLabel: Label | null = null;
    private _runtimeLabel: Label | null = null;
    private _resourceLabel: Label | null = null;
    private _memoryLabel: Label | null = null;
    private _detailButtonNode: Node | null = null;
    private _refreshElapsedSeconds = REFRESH_INTERVAL_SECONDS;
    private _smoothedFps = 0;
    private _latestFrameMs = 0;

    private readonly _openDetailsHandler = (): void => {
        this.openDetails();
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
        void userData;
        this.syncProfilerStructure();
        this.bindInteractions();
        this.refreshProfiler(true);
    }

    override onShow(userData?: Object): void {
        super.onShow(userData);
        this.syncProfilerStructure();
        this.bindInteractions();
        this.refreshProfiler(true);
    }

    override onClose(isShutdown: boolean, userData?: Object): void {
        this.unbindInteractions();
        super.onClose(isShutdown, userData);
    }

    override onRecycle(): void {
        this.unbindInteractions();
        super.onRecycle();
    }

    override onUpdate(elapseSeconds: number, realElapseSec: number): void {
        super.onUpdate(elapseSeconds, realElapseSec);
        this.updateFrameStats(realElapseSec || elapseSeconds);
        this._refreshElapsedSeconds += realElapseSec || elapseSeconds;
        if (this._refreshElapsedSeconds < REFRESH_INTERVAL_SECONDS) {
            return;
        }

        this._refreshElapsedSeconds = 0;
        this.refreshProfiler(false);
    }

    private syncProfilerStructure(): void {
        this.node.getComponent(BlockInputEvents)?.destroy();
        const stageSize = this.ensureRootTransform();

        const panelNode = this.ensureNode(this.node, "ProfilerPanel");
        panelNode.getComponent(BlockInputEvents) ?? panelNode.addComponent(BlockInputEvents);
        this._panelNode = panelNode;
        this.configurePanelLayout(panelNode, stageSize);
        this.drawPanel(panelNode);

        this.createLabel("TitleLabel", "Profiler", -108, 52, 132, 26, 18, new Color(255, 221, 147, 255), true);
        this._fpsLabel = this.createLabel("FpsLabel", "", -108, 24, 210, 22, 14, new Color(237, 245, 255, 255), false);
        this._runtimeLabel = this.createLabel("RuntimeLabel", "", -108, 0, 220, 22, 13, new Color(190, 211, 238, 255), false);
        this._resourceLabel = this.createLabel("ResourceLabel", "", -108, -24, 220, 22, 13, new Color(190, 211, 238, 255), false);
        this._memoryLabel = this.createLabel("MemoryLabel", "", -108, -48, 220, 22, 13, new Color(190, 211, 238, 255), false);
        this._detailButtonNode = this.createDetailButton(panelNode);
    }

    private ensureRootTransform(): StageSize {
        const transform = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
        const stageSize = this.resolveStageSize();
        transform.setContentSize(stageSize.width, stageSize.height);
        this.node.setPosition(0, 0, 0);
        return stageSize;
    }

    private configurePanelLayout(panelNode: Node, stageSize: StageSize): void {
        const transform = panelNode.getComponent(UITransform) ?? panelNode.addComponent(UITransform);
        transform.setContentSize(PANEL_WIDTH, PANEL_HEIGHT);

        panelNode.setPosition(
            -stageSize.width / 2 + PANEL_WIDTH / 2 + PANEL_MARGIN,
            stageSize.height / 2 - PANEL_HEIGHT / 2 - PANEL_MARGIN,
            0
        );
        panelNode.setSiblingIndex(Math.max(0, this.node.children.length - 1));
    }

    private resolveStageSize(): StageSize {
        const parentSize = this.node.parent?.getComponent(UITransform)?.contentSize;
        if (parentSize && parentSize.width > 0 && parentSize.height > 0) {
            return { width: parentSize.width, height: parentSize.height };
        }

        const designSize = view.getDesignResolutionSize();
        if (designSize.width > 0 && designSize.height > 0) {
            return { width: designSize.width, height: designSize.height };
        }

        const visibleSize = view.getVisibleSize();
        if (visibleSize.width > 0 && visibleSize.height > 0) {
            return { width: visibleSize.width, height: visibleSize.height };
        }

        return { width: 960, height: 640 };
    }

    private drawPanel(panelNode: Node): void {
        const graphics = panelNode.getComponent(Graphics) ?? panelNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(8, 17, 30, 236);
        graphics.roundRect(-PANEL_WIDTH / 2, -PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT, 18);
        graphics.fill();
        graphics.lineWidth = 2;
        graphics.strokeColor = new Color(91, 153, 235, 255);
        graphics.roundRect(-PANEL_WIDTH / 2, -PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT, 18);
        graphics.stroke();

        graphics.fillColor = new Color(255, 198, 96, 255);
        graphics.roundRect(-PANEL_WIDTH / 2 + 14, PANEL_HEIGHT / 2 - 14, PANEL_WIDTH - 28, 4, 2);
        graphics.fill();
    }

    private createLabel(
        nodeName: string,
        text: string,
        posX: number,
        posY: number,
        width: number,
        height: number,
        fontSize: number,
        color: Color,
        bold: boolean
    ): Label {
        const labelNode = this.ensureNode(this._panelNode!, nodeName);
        labelNode.setPosition(posX, posY, 0);
        const transform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        transform.setContentSize(width, height);

        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = fontSize + 5;
        label.color = color;
        label.isBold = bold;
        label.enableWrapText = false;
        label.horizontalAlign = HORIZONTAL_ALIGN_LEFT;
        label.verticalAlign = VERTICAL_ALIGN_CENTER;
        return label;
    }

    private createDetailButton(parent: Node): Node {
        const buttonNode = this.ensureNode(parent, "DetailButton");
        buttonNode.setPosition(82, 52, 0);
        buttonNode.getComponent(BlockInputEvents) ?? buttonNode.addComponent(BlockInputEvents);

        const transform = buttonNode.getComponent(UITransform) ?? buttonNode.addComponent(UITransform);
        transform.setContentSize(DETAIL_BUTTON_WIDTH, DETAIL_BUTTON_HEIGHT);

        const graphics = buttonNode.getComponent(Graphics) ?? buttonNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(24, 44, 72, 255);
        graphics.roundRect(-DETAIL_BUTTON_WIDTH / 2, -DETAIL_BUTTON_HEIGHT / 2, DETAIL_BUTTON_WIDTH, DETAIL_BUTTON_HEIGHT, 10);
        graphics.fill();
        graphics.lineWidth = 1.5;
        graphics.strokeColor = new Color(113, 177, 248, 255);
        graphics.roundRect(-DETAIL_BUTTON_WIDTH / 2, -DETAIL_BUTTON_HEIGHT / 2, DETAIL_BUTTON_WIDTH, DETAIL_BUTTON_HEIGHT, 10);
        graphics.stroke();

        const labelNode = this.ensureNode(buttonNode, "Label");
        labelNode.setPosition(0, 0, 0);
        const labelTransform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        labelTransform.setContentSize(DETAIL_BUTTON_WIDTH - 12, DETAIL_BUTTON_HEIGHT - 4);
        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.string = "详情";
        label.fontSize = 14;
        label.lineHeight = 18;
        label.color = new Color(244, 248, 255, 255);
        label.horizontalAlign = HORIZONTAL_ALIGN_CENTER;
        label.verticalAlign = VERTICAL_ALIGN_CENTER;
        label.enableWrapText = false;
        return buttonNode;
    }

    private bindInteractions(): void {
        if (!this._detailButtonNode) {
            return;
        }

        this._detailButtonNode.off(Node.EventType.TOUCH_END, this._openDetailsHandler, this);
        this._detailButtonNode.on(Node.EventType.TOUCH_END, this._openDetailsHandler, this);
    }

    private unbindInteractions(): void {
        this._detailButtonNode?.off(Node.EventType.TOUCH_END, this._openDetailsHandler, this);
    }

    private updateFrameStats(deltaSeconds: number): void {
        if (deltaSeconds <= 0) {
            return;
        }

        const currentFps = 1 / deltaSeconds;
        this._latestFrameMs = deltaSeconds * 1000;
        this._smoothedFps = this._smoothedFps > 0
            ? this._smoothedFps * 0.85 + currentFps * 0.15
            : currentFps;
    }

    private refreshProfiler(force: boolean): void {
        if (!force && !this._fpsLabel) {
            return;
        }

        try {
            const diagnosticsModule =
                FLFrameworkLaunch.tryGetModule(RuntimeDiagnosticsModule)
                ?? FLFrameworkLaunch.getModule(RuntimeDiagnosticsModule);
            const snapshot = diagnosticsModule.captureSnapshot({
                activeAssetsOnly: true,
                includeAssetHistory: false
            });
            this.applySnapshot(snapshot);
        } catch (error) {
            this.applyError(error);
        }
    }

    private applySnapshot(snapshot: RuntimeSnapshot): void {
        if (this._fpsLabel) {
            this._fpsLabel.string = `FPS ${this._smoothedFps.toFixed(0)}  /  ${this._latestFrameMs.toFixed(1)} ms`;
            this._fpsLabel.color = this._smoothedFps >= 50
                ? new Color(142, 235, 171, 255)
                : new Color(255, 202, 116, 255);
        }

        if (this._runtimeLabel) {
            this._runtimeLabel.string = `运行 ${this.formatDuration(snapshot.uptimeMs)}  模块 ${snapshot.framework.moduleCount}  UI ${this.readUICount(snapshot)}`;
        }

        if (this._resourceLabel) {
            this._resourceLabel.string = `资源 ${this.readAssetSummary(snapshot)}  Issue ${snapshot.issues.length}`;
        }

        if (this._memoryLabel) {
            this._memoryLabel.string = `内存 ${this.formatMemory(snapshot)}`;
        }
    }

    private applyError(error: unknown): void {
        if (this._fpsLabel) {
            this._fpsLabel.string = "Profiler 采集失败";
            this._fpsLabel.color = new Color(255, 154, 140, 255);
        }
        if (this._runtimeLabel) {
            this._runtimeLabel.string = error instanceof Error ? error.message : String(error);
        }
    }

    private readUICount(snapshot: RuntimeSnapshot): string {
        const uiSection = snapshot.sections.find((section) => section.id === "ui");
        const record = this.asRecord(uiSection?.data);
        const ctrls = Array.isArray(record?.loadedUICtrls) ? record.loadedUICtrls : [];
        return String(ctrls.length);
    }

    private readAssetSummary(snapshot: RuntimeSnapshot): string {
        const assetSection = snapshot.sections.find((section) => section.id === "asset");
        const record = this.asRecord(assetSection?.data);
        const summary = this.asRecord(record?.summary);
        const total = Number(summary?.assetCount ?? 0);
        const active = Number(summary?.activeAssetCount ?? summary?.currentRecordCount ?? 0);
        return `${total}/${active}`;
    }

    private formatMemory(snapshot: RuntimeSnapshot): string {
        if (!snapshot.memory.supported) {
            return "unsupported";
        }

        const used = snapshot.memory.usedJSHeapSize ?? snapshot.memory.heapUsed ?? snapshot.memory.rss;
        return used == null ? snapshot.memory.source : `${snapshot.memory.source} ${this.formatBytes(used)}`;
    }

    private formatDuration(milliseconds: number): string {
        const seconds = Math.floor(milliseconds / 1000);
        const minutes = Math.floor(seconds / 60);
        return minutes > 0 ? `${minutes}m${seconds % 60}s` : `${seconds}s`;
    }

    private formatBytes(value: number): string {
        if (value >= 1024 * 1024) {
            return `${(value / 1024 / 1024).toFixed(1)} MB`;
        }

        if (value >= 1024) {
            return `${(value / 1024).toFixed(1)} KB`;
        }

        return `${value} B`;
    }

    private openDetails(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(TEMPLATE_DEBUG_UI_ID) || uiModule.isLoadingUICtrl(TEMPLATE_DEBUG_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(TEMPLATE_DEBUG_UI_ID, {
            userData: {
                source: "TemplateProfilerUICtrl",
                openedFrom: "profiler-detail"
            }
        });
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

    private asRecord(value: unknown): Record<string, unknown> | null {
        return typeof value === "object" && value != null ? value as Record<string, unknown> : null;
    }
}
