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
import { CocosUICtrl, FLFrameworkLaunch, RuntimeProfilerModule, ui } from "fl-framework";
import { TEMPLATE_DEBUG_UI_ID } from "../template-config";

const { ccclass } = _decorator;

type RuntimeProfilerSnapshot = ReturnType<RuntimeProfilerModule["captureSnapshot"]>;
type RuntimeProfilerInspectorSnapshot = ReturnType<RuntimeProfilerModule["captureInspectorSnapshot"]>;

interface StageSize {
    width: number;
    height: number;
}

const REFRESH_INTERVAL_SECONDS = 0.5;
const PANEL_WIDTH = 260;
const PANEL_HEIGHT = 158;
const PANEL_MARGIN = 16;
const DETAIL_BUTTON_WIDTH = 52;
const DETAIL_BUTTON_HEIGHT = 22;
const LABEL_LEFT = -116;
const LABEL_WIDTH = 224;
const GRAPH_WIDTH = 224;
const GRAPH_HEIGHT = 36;
const GRAPH_MAX_BAR_COUNT = 38;
const TARGET_FPS = 60;
const MOUSE_UP_EVENT = "mouse-up";
const HORIZONTAL_ALIGN_LEFT = 0;
const HORIZONTAL_ALIGN_CENTER = 1;
const VERTICAL_ALIGN_CENTER = 1;

type ProfilerHealthSeverity = RuntimeProfilerSnapshot["health"]["severity"];

@ccclass("TemplateProfilerUICtrl")
export class TemplateProfilerUICtrl extends CocosUICtrl {
    private _panelNode: Node | null = null;
    private _graphNode: Node | null = null;
    private _titleLabel: Label | null = null;
    private _fpsLabel: Label | null = null;
    private _runtimeLabel: Label | null = null;
    private _resourceLabel: Label | null = null;
    private _memoryLabel: Label | null = null;
    private _detailButtonNode: Node | null = null;
    private _refreshElapsedSeconds = REFRESH_INTERVAL_SECONDS;
    private _detailsOpenGuardUntil = 0;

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
        this.normalizeLayer(this.node, this.node.parent?.layer ?? this.node.layer);

        const panelNode = this.ensureNode(this.node, "ProfilerPanel");
        panelNode.getComponent(BlockInputEvents) ?? panelNode.addComponent(BlockInputEvents);
        this._panelNode = panelNode;
        this.configurePanelLayout(panelNode, stageSize);
        this.drawPanel(panelNode);

        this._titleLabel = this.createLabel("TitleLabel", "PERFORMANCE", LABEL_LEFT, 58, 136, 20, 13, new Color(255, 221, 147, 255), true);
        this._fpsLabel = this.createLabel("FpsLabel", "", LABEL_LEFT, 35, LABEL_WIDTH, 20, 14, new Color(142, 235, 171, 255), true);
        this._runtimeLabel = this.createLabel("RuntimeLabel", "", LABEL_LEFT, 14, LABEL_WIDTH, 17, 11, new Color(190, 211, 238, 255), false);
        this._resourceLabel = this.createLabel("ResourceLabel", "", LABEL_LEFT, -4, LABEL_WIDTH, 17, 11, new Color(190, 211, 238, 255), false);
        this._memoryLabel = this.createLabel("MemoryLabel", "", LABEL_LEFT, -22, LABEL_WIDTH, 17, 11, new Color(190, 211, 238, 255), false);
        this._graphNode = this.ensureGraphNode(panelNode);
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
            stageSize.width / 2 - PANEL_WIDTH / 2 - PANEL_MARGIN,
            stageSize.height / 2 - PANEL_HEIGHT / 2 - PANEL_MARGIN,
            0
        );
        panelNode.setSiblingIndex(Math.max(0, this.node.children.length - 1));
    }

    private resolveStageSize(): StageSize {
        const visibleSize = view.getVisibleSize();
        if (visibleSize.width > 0 && visibleSize.height > 0) {
            return { width: visibleSize.width, height: visibleSize.height };
        }

        const designSize = view.getDesignResolutionSize();
        if (designSize.width > 0 && designSize.height > 0) {
            return { width: designSize.width, height: designSize.height };
        }

        const parentSize = this.node.parent?.getComponent(UITransform)?.contentSize;
        if (parentSize && parentSize.width > 0 && parentSize.height > 0) {
            return { width: parentSize.width, height: parentSize.height };
        }

        return { width: 960, height: 640 };
    }

    private drawPanel(panelNode: Node): void {
        const graphics = panelNode.getComponent(Graphics) ?? panelNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(6, 12, 22, 248);
        graphics.roundRect(-PANEL_WIDTH / 2, -PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT, 12);
        graphics.fill();
        graphics.fillColor = new Color(11, 24, 42, 232);
        graphics.roundRect(-PANEL_WIDTH / 2 + 8, -PANEL_HEIGHT / 2 + 8, PANEL_WIDTH - 16, PANEL_HEIGHT - 16, 10);
        graphics.fill();
        graphics.lineWidth = 1.2;
        graphics.strokeColor = new Color(72, 126, 194, 255);
        graphics.roundRect(-PANEL_WIDTH / 2, -PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT, 12);
        graphics.stroke();

        graphics.fillColor = new Color(244, 183, 77, 255);
        graphics.roundRect(-PANEL_WIDTH / 2 + 12, PANEL_HEIGHT / 2 - 13, PANEL_WIDTH - 24, 3, 1.5);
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
        transform.setAnchorPoint(0, 0.5);

        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = fontSize + 5;
        label.color = color;
        label.isBold = bold;
        label.enableWrapText = false;
        label.overflow = Label.Overflow.CLAMP;
        label.horizontalAlign = HORIZONTAL_ALIGN_LEFT;
        label.verticalAlign = VERTICAL_ALIGN_CENTER;
        return label;
    }

    private createDetailButton(parent: Node): Node {
        const buttonNode = this.ensureNode(parent, "DetailButton");
        buttonNode.setPosition(95, 57, 0);
        buttonNode.getComponent(BlockInputEvents) ?? buttonNode.addComponent(BlockInputEvents);

        const transform = buttonNode.getComponent(UITransform) ?? buttonNode.addComponent(UITransform);
        transform.setContentSize(DETAIL_BUTTON_WIDTH, DETAIL_BUTTON_HEIGHT);

        const graphics = buttonNode.getComponent(Graphics) ?? buttonNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(31, 46, 68, 255);
        graphics.roundRect(-DETAIL_BUTTON_WIDTH / 2, -DETAIL_BUTTON_HEIGHT / 2, DETAIL_BUTTON_WIDTH, DETAIL_BUTTON_HEIGHT, 7);
        graphics.fill();
        graphics.lineWidth = 1.1;
        graphics.strokeColor = new Color(92, 134, 190, 255);
        graphics.roundRect(-DETAIL_BUTTON_WIDTH / 2, -DETAIL_BUTTON_HEIGHT / 2, DETAIL_BUTTON_WIDTH, DETAIL_BUTTON_HEIGHT, 7);
        graphics.stroke();

        const labelNode = this.ensureNode(buttonNode, "Label");
        labelNode.setPosition(0, 0, 0);
        const labelTransform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        labelTransform.setContentSize(DETAIL_BUTTON_WIDTH - 12, DETAIL_BUTTON_HEIGHT - 4);
        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.string = "详情";
        label.fontSize = 11;
        label.lineHeight = 15;
        label.color = new Color(244, 248, 255, 255);
        label.overflow = Label.Overflow.CLAMP;
        label.horizontalAlign = HORIZONTAL_ALIGN_CENTER;
        label.verticalAlign = VERTICAL_ALIGN_CENTER;
        label.enableWrapText = false;
        return buttonNode;
    }

    private ensureGraphNode(parent: Node): Node {
        const graphNode = this.ensureNode(parent, "FrameTrendGraph");
        graphNode.setPosition(0, -57, 0);
        const transform = graphNode.getComponent(UITransform) ?? graphNode.addComponent(UITransform);
        transform.setContentSize(GRAPH_WIDTH, GRAPH_HEIGHT);
        return graphNode;
    }

    private bindInteractions(): void {
        this.bindOpenDetailsNode(this._panelNode);
        this.bindOpenDetailsNode(this._detailButtonNode);
    }

    private unbindInteractions(): void {
        this.unbindOpenDetailsNode(this._panelNode);
        this.unbindOpenDetailsNode(this._detailButtonNode);
    }

    private refreshProfiler(force: boolean): void {
        if (!force && !this._fpsLabel) {
            return;
        }

        try {
            const profilerModule =
                FLFrameworkLaunch.tryGetModule(RuntimeProfilerModule)
                ?? FLFrameworkLaunch.getModule(RuntimeProfilerModule);
            const inspector = profilerModule.captureInspectorSnapshot({
                diagnosticsOptions: {
                    activeAssetsOnly: true,
                    includeAssetHistory: false
                },
                includeDiagnostics: false,
                logOptions: {
                    limit: 5
                },
                maxLogLines: 5,
                maxPanelLines: 20
            });
            this.applySnapshot(inspector.snapshot, inspector);
        } catch (error) {
            this.applyError(error);
        }
    }

    private applySnapshot(snapshot: RuntimeProfilerSnapshot, inspector?: RuntimeProfilerInspectorSnapshot): void {
        const frame = snapshot.frame;
        const severity = inspector?.severity ?? snapshot.health.severity;
        const ruleWarnings = inspector?.ruleResults.filter((result) => result.severity === "warning").length ?? 0;
        const ruleErrors = inspector?.ruleResults.filter((result) => result.severity === "error").length ?? 0;
        if (this._titleLabel) {
            this._titleLabel.string = severity === "ok" ? "PERFORMANCE" : severity === "warning" ? "PERF WARNING" : "PERF CRITICAL";
            this._titleLabel.color = this.resolveProfilerHealthColor(severity);
        }

        if (this._fpsLabel) {
            this._fpsLabel.string = `FPS ${frame.currentFps.toFixed(0)}   ${frame.currentFrameMs.toFixed(1)}ms`;
            this._fpsLabel.color = severity === "ok"
                ? new Color(142, 235, 171, 255)
                : severity === "warning"
                    ? new Color(255, 202, 116, 255)
                    : new Color(255, 154, 140, 255);
        }

        if (this._runtimeLabel) {
            this._runtimeLabel.string = this.formatRenderLine(snapshot);
        }

        if (this._resourceLabel) {
            this._resourceLabel.string = `${this.formatTimingLine(snapshot)}  A${ruleErrors}/${ruleWarnings}`;
        }

        if (this._memoryLabel) {
            this._memoryLabel.string = `Mem ${this.formatMemoryCompact(snapshot)}  GPU ${this.formatGpuMemoryCompact(snapshot)}  Self ${this.formatSelfCapture(snapshot)}`;
            this._memoryLabel.color = this.resolveProfilerHealthColor(severity, new Color(190, 211, 238, 255));
        }

        this.drawFrameTrend(snapshot);
    }

    private applyError(error: unknown): void {
        if (this._fpsLabel) {
            this._fpsLabel.string = "Profiler 采集失败";
            this._fpsLabel.color = new Color(255, 154, 140, 255);
        }
        if (this._runtimeLabel) {
            this._runtimeLabel.string = error instanceof Error ? error.message : String(error);
        }
        this.drawFrameTrend(null);
    }

    private drawFrameTrend(snapshot: RuntimeProfilerSnapshot | null): void {
        if (!this._graphNode) {
            return;
        }

        const graphics = this._graphNode.getComponent(Graphics) ?? this._graphNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(4, 10, 20, 230);
        graphics.roundRect(-GRAPH_WIDTH / 2, -GRAPH_HEIGHT / 2, GRAPH_WIDTH, GRAPH_HEIGHT, 8);
        graphics.fill();
        graphics.lineWidth = 1;
        graphics.strokeColor = new Color(36, 73, 118, 255);
        graphics.roundRect(-GRAPH_WIDTH / 2, -GRAPH_HEIGHT / 2, GRAPH_WIDTH, GRAPH_HEIGHT, 8);
        graphics.stroke();

        const samples = snapshot?.frame.samples.slice(-GRAPH_MAX_BAR_COUNT) ?? [];
        if (samples.length === 0) {
            return;
        }

        const paddingX = 7;
        const paddingY = 5;
        const availableWidth = GRAPH_WIDTH - paddingX * 2;
        const availableHeight = GRAPH_HEIGHT - paddingY * 2;
        const barWidth = Math.max(2, availableWidth / GRAPH_MAX_BAR_COUNT - 1);
        const firstX = -GRAPH_WIDTH / 2 + paddingX;
        const baseY = -GRAPH_HEIGHT / 2 + paddingY;
        const slowFrameThresholdMs = snapshot?.settings.slowFrameThresholdMs ?? 50;

        samples.forEach((sample, index) => {
            const normalizedFps = this.clampNumber(sample.fps / TARGET_FPS, 0.05, 1);
            const barHeight = Math.max(2, availableHeight * normalizedFps);
            graphics.fillColor = sample.deltaMs >= slowFrameThresholdMs
                ? new Color(255, 121, 105, 255)
                : sample.fps >= 50
                    ? new Color(105, 226, 145, 255)
                    : new Color(255, 197, 96, 255);
            graphics.roundRect(firstX + index * (barWidth + 1), baseY, barWidth, barHeight, 1.5);
            graphics.fill();
        });
    }

    private formatMemoryCompact(snapshot: RuntimeProfilerSnapshot): string {
        if (!snapshot.memory.supported) {
            return "-";
        }

        const used = snapshot.memory.usedMemoryBytes ?? snapshot.memory.usedJSHeapSize ?? snapshot.memory.heapUsed ?? snapshot.memory.rss;
        const total = snapshot.memory.totalMemoryBytes ?? snapshot.memory.totalJSHeapSize ?? snapshot.memory.heapTotal ?? snapshot.memory.jsHeapSizeLimit;
        const usedText = this.formatBytesCompact(used);
        if (usedText === "-") {
            return "-";
        }

        const totalText = this.formatBytesCompact(total);
        return totalText === "-" ? usedText : `${usedText}/${totalText}`;
    }

    private formatGpuMemoryCompact(snapshot: RuntimeProfilerSnapshot): string {
        const total = snapshot.memory.gpuMemoryBytes ?? ((snapshot.render.textureMemoryBytes ?? 0) + (snapshot.render.bufferMemoryBytes ?? 0));
        if (!snapshot.memory.supported && !snapshot.render.supported) {
            return "-";
        }

        return total > 0 ? this.formatBytesCompact(total) : "-";
    }

    private formatTextureMemoryCompact(snapshot: RuntimeProfilerSnapshot): string {
        return snapshot.memory.supported || snapshot.render.supported
            ? this.formatBytesCompact(snapshot.memory.textureMemoryBytes ?? snapshot.render.textureMemoryBytes)
            : "-";
    }

    private formatBufferMemoryCompact(snapshot: RuntimeProfilerSnapshot): string {
        return snapshot.memory.supported || snapshot.render.supported
            ? this.formatBytesCompact(snapshot.memory.bufferMemoryBytes ?? snapshot.render.bufferMemoryBytes)
            : "-";
    }

    private formatRenderLine(snapshot: RuntimeProfilerSnapshot): string {
        const render = snapshot.render;
        if (!render.supported) {
            return "DC -  Tri -  Vtx -";
        }

        return `DC ${this.formatCount(render.drawCalls)}  Tri ${this.formatCount(render.triangles)}  Vtx ${this.formatCount(render.vertices)}`;
    }

    private formatTimingLine(snapshot: RuntimeProfilerSnapshot): string {
        const game = RuntimeProfilerModule.findRenderCounter(snapshot, "game")
            ?? RuntimeProfilerModule.findRenderCounter(snapshot, "logic");
        const render = RuntimeProfilerModule.findRenderCounter(snapshot, "render");
        const physics = RuntimeProfilerModule.findRenderCounter(snapshot, "physics");
        if (!game && !render && !physics) {
            return `Tex ${this.formatTextureMemoryCompact(snapshot)}  Buf ${this.formatBufferMemoryCompact(snapshot)}`;
        }

        return [
            `Game ${this.formatCounterCompact(game?.value, game?.unit)}`,
            `R ${this.formatCounterCompact(render?.value, render?.unit)}`,
            `Phys ${this.formatCounterCompact(physics?.value, physics?.unit)}`
        ].join("  ");
    }

    private formatSelfCapture(snapshot: RuntimeProfilerSnapshot): string {
        const value = snapshot.self.lastSnapshotCaptureMs;
        if (!Number.isFinite(value)) {
            return "-";
        }

        return `${value.toFixed(value >= 10 ? 0 : 1)}ms`;
    }

    private resolveProfilerHealthColor(severity: ProfilerHealthSeverity, okColor = new Color(142, 235, 171, 255)): Color {
        if (severity === "error") {
            return new Color(255, 154, 140, 255);
        }
        if (severity === "warning") {
            return new Color(255, 202, 116, 255);
        }
        return okColor;
    }

    private formatCount(value: number | undefined): string {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            return "-";
        }

        if (value >= 1000000) {
            return `${(value / 1000000).toFixed(1)}m`;
        }

        if (value >= 1000) {
            return `${(value / 1000).toFixed(1)}k`;
        }

        return String(Math.round(value));
    }

    private formatBytesCompact(value?: number): string {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            return "-";
        }

        if (value >= 1024 * 1024 * 1024) {
            return `${(value / 1024 / 1024 / 1024).toFixed(1)}G`;
        }

        if (value >= 1024 * 1024) {
            return `${(value / 1024 / 1024).toFixed(0)}M`;
        }

        if (value >= 1024) {
            return `${(value / 1024).toFixed(0)}K`;
        }

        return `${Math.round(value)}B`;
    }

    private formatCounterCompact(value: unknown, unit?: string): string {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            return "-";
        }

        const normalizedUnit = unit?.toLowerCase();
        if (normalizedUnit === "ms") {
            return `${value.toFixed(value >= 10 ? 0 : 1)}ms`;
        }
        if (normalizedUnit === "s") {
            return `${(value * 1000).toFixed(1)}ms`;
        }
        return `${value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)}${unit ?? ""}`;
    }

    private clampNumber(value: number, min: number, max: number): number {
        return Math.min(max, Math.max(min, value));
    }

    private openDetails(): void {
        const now = Date.now();
        if (now < this._detailsOpenGuardUntil) {
            return;
        }
        this._detailsOpenGuardUntil = now + 350;

        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(TEMPLATE_DEBUG_UI_ID)) {
            uiModule.activeUICtrl(uiModule.getUICtrl(TEMPLATE_DEBUG_UI_ID), {
                source: "TemplateProfilerUICtrl",
                openedFrom: "profiler-detail"
            });
            return;
        }

        if (uiModule.isLoadingUICtrl(TEMPLATE_DEBUG_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(TEMPLATE_DEBUG_UI_ID, {
            userData: {
                source: "TemplateProfilerUICtrl",
                openedFrom: "profiler-detail"
            }
        });
    }

    private bindOpenDetailsNode(node: Node | null): void {
        if (!node) {
            return;
        }

        node.off(Node.EventType.TOUCH_END, this._openDetailsHandler, this);
        node.on(Node.EventType.TOUCH_END, this._openDetailsHandler, this);
        node.off(MOUSE_UP_EVENT, this._openDetailsHandler, this);
        node.on(MOUSE_UP_EVENT, this._openDetailsHandler, this);
    }

    private unbindOpenDetailsNode(node: Node | null): void {
        if (!node) {
            return;
        }

        node.off(Node.EventType.TOUCH_END, this._openDetailsHandler, this);
        node.off(MOUSE_UP_EVENT, this._openDetailsHandler, this);
    }

    private ensureNode(parent: Node, nodeName: string): Node {
        const existing = parent.getChildByName(nodeName);
        if (existing) {
            existing.layer = parent.layer;
            this.normalizeLayer(existing, parent.layer);
            return existing;
        }

        const node = new Node(nodeName);
        node.layer = parent.layer;
        parent.addChild(node);
        return node;
    }

    private normalizeLayer(node: Node, layer: number): void {
        node.layer = layer;
        for (const child of node.children) {
            this.normalizeLayer(child, layer);
        }
    }

}
