import {
    _decorator,
    BlockInputEvents,
    Color,
    Graphics,
    Label,
    Node,
    UIRenderer,
    UITransform,
    view
} from "cc";
import {
    applyMaskVisual,
    bindMaskClose,
    CocosUICtrl,
    ensureMaskNode,
    FLFrameworkLaunch,
    ui
} from "fl-framework";
import {
    createRuntimeProfilerInspectorView,
    RuntimeProfilerModule
} from "fl-framework/profiler";
import { TEMPLATE_GUIDE_UI_ID, TEMPLATE_PROFILER_UI_ID } from "../template-config";

const { ccclass } = _decorator;

type RuntimeProfilerInspectorSnapshot = ReturnType<RuntimeProfilerModule["captureInspectorSnapshot"]>;
type RuntimeProfilerInspectorPanel = RuntimeProfilerInspectorSnapshot["panels"][number];
type RuntimeProfilerPanelAction = NonNullable<RuntimeProfilerInspectorPanel["actions"]>[number];
type RuntimeProfilerInspectorVisual = NonNullable<RuntimeProfilerInspectorPanel["visuals"]>[number];
type RuntimeProfilerInspectorGraphNode = NonNullable<RuntimeProfilerInspectorVisual["nodes"]>[number];
type RuntimeProfilerControlSnapshot = ReturnType<RuntimeProfilerModule["captureControlSnapshot"]>;
type RuntimeProfilerControlItem = RuntimeProfilerControlSnapshot["items"][number];
type RuntimeProfilerSnapshot = RuntimeProfilerInspectorSnapshot["snapshot"];
type RuntimeSnapshot = NonNullable<RuntimeProfilerSnapshot["diagnostics"]>;
type RuntimeProfilerLogEntry = RuntimeProfilerSnapshot["logs"][number];
type RuntimeProfilerResourceAttribution = RuntimeProfilerSnapshot["resources"][number];
type RuntimeDiagnosticIssue = RuntimeSnapshot["issues"][number];
type RuntimeSection = RuntimeSnapshot["sections"][number];

const REFRESH_INTERVAL_SECONDS = 0.5;
const PANEL_WIDTH = 800;
const PANEL_HEIGHT = 500;
const CONTENT_WIDTH = 736;
const CONTENT_HEIGHT = 408;
const NAV_WIDTH = 132;
const NAV_HEIGHT = 374;
const NAV_CENTER_Y = -44;
const DETAIL_WIDTH = 568;
const DETAIL_HEIGHT = 356;
const DETAIL_CENTER_Y = -58;
const DETAIL_CENTER_X = 82;
const NAV_BUTTON_WIDTH = 112;
const NAV_BUTTON_HEIGHT = 20;
const NAV_BUTTON_GAP = 1;
const KPI_CARD_Y = 54;
const SUMMARY_LABEL_Y = 24;
const VISUAL_DETAIL_LABEL_Y = -8;
const VISUAL_DETAIL_LABEL_HEIGHT = 46;
const RESOURCE_GRAPH_NODE_HEIGHT = 18;
const RESOURCE_GRAPH_NODE_FONT_SIZE = 10;
const RESOURCE_GRAPH_NODE_LINE_HEIGHT = 12;
const DETAIL_TEXT_WIDTH = DETAIL_WIDTH - 42;
const DETAIL_VISIBLE_LINE_COUNT = 10;
const DETAIL_TEXT_PADDING_Y = 6;
const DETAIL_TOUCH_PIXELS_PER_LINE = 18;
const DETAIL_WHEEL_LINES = 3;
const HISTORY_SAMPLE_COUNT = 40;
const HISTORY_GRAPH_WIDTH = DETAIL_WIDTH - 62;
const HISTORY_GRAPH_HEIGHT = 38;
const INSPECTOR_VISUAL_HEIGHT = 126;
const TOOLBAR_BUTTON_WIDTH = 58;
const TOOLBAR_BUTTON_HEIGHT = 24;
const TOOLBAR_BUTTON_GAP = 7;
const CONTROL_EDITOR_BUTTON_WIDTH = 54;
const CONTROL_EDITOR_BUTTON_HEIGHT = 18;
const CONTROL_EDITOR_BUTTON_SPACING_X = 6;
const CONTROL_EDITOR_BUTTON_SPACING_Y = 6;
const DEFAULT_STAGE_WIDTH = 960;
const DEFAULT_STAGE_HEIGHT = 640;
const HORIZONTAL_ALIGN_LEFT = 0;
const HORIZONTAL_ALIGN_CENTER = 1;
const VERTICAL_ALIGN_TOP = 0;
const VERTICAL_ALIGN_CENTER = 1;

const HISTORY_TOPIC_ID = "history";
const PANEL_TOPIC_LABELS: Readonly<Record<string, string>> = {
    overview: "总览",
    incidents: "根因",
    controls: "控制",
    profiler: "自监控",
    rules: "规则",
    performance: "渲染",
    memory: "内存",
    resources: "资源",
    timeline: "时间线",
    logs: "日志",
    framework: "框架",
    asset: "资产",
    ui: "UI",
    procedure: "流程",
    entity: "实体",
    network: "网络",
    objectPool: "对象池",
    issues: "问题"
};

interface DebugTopicDefinition {
    readonly id: string;
    readonly label: string;
    readonly synthetic?: "history";
}
type DebugTopicId = string;
type LogPanelMode = "latest" | "warn" | "error";
type DetailFilterMode = "all" | "warn" | "error";
type ToolbarAction = "primary" | "secondary" | "filter" | "search" | "pagePrev" | "pageNext";
type ControlEditorAction = "categoryPrev" | "categoryNext" | "filterToggle" | "stepToggle" | "selectPrev" | "selectNext" | "valuePrev" | "valueNext" | "reset";
type ControlStepMode = "fine" | "coarse";
type KpiCardId = "health" | "frame" | "memory" | "self";

const LOG_PANEL_MODES: readonly LogPanelMode[] = ["latest", "warn", "error"];
const DETAIL_FILTER_MODES: readonly DetailFilterMode[] = ["all", "warn", "error"];
const TOOLBAR_ACTIONS: readonly ToolbarAction[] = ["primary", "secondary", "filter", "search", "pagePrev", "pageNext"];
const CONTROL_EDITOR_ACTIONS: readonly ControlEditorAction[] = ["categoryPrev", "categoryNext", "filterToggle", "stepToggle", "selectPrev", "selectNext", "valuePrev", "valueNext", "reset"];
const KPI_CARD_IDS: readonly KpiCardId[] = ["health", "frame", "memory", "self"];

interface RuntimeHealthAlert {
    readonly message: string;
    readonly severity: "warning" | "error";
    readonly source: string;
}

@ccclass("TemplateDebugUICtrl")
export class TemplateDebugUICtrl extends CocosUICtrl {
    private _maskNode: Node | null = null;
    private _panelNode: Node | null = null;
    private _contentNode: Node | null = null;
    private _navNode: Node | null = null;
    private _detailFrameNode: Node | null = null;
    private _toolbarNode: Node | null = null;
    private _inspectorVisualNode: Node | null = null;
    private _historyFpsGraphNode: Node | null = null;
    private _historyFrameGraphNode: Node | null = null;
    private _historyMemoryGraphNode: Node | null = null;
    private _closeButtonNode: Node | null = null;
    private _summaryLabel: Label | null = null;
    private _detailLabel: Label | null = null;
    private _issueLabel: Label | null = null;
    private readonly _kpiCardNodes = new Map<KpiCardId, Node>();
    private readonly _kpiValueLabels = new Map<KpiCardId, Label>();
    private readonly _kpiCaptionLabels = new Map<KpiCardId, Label>();
    private _controlSnapshot: RuntimeProfilerControlSnapshot | null = null;
    private _inspectorSnapshot: RuntimeProfilerInspectorSnapshot | null = null;
    private _snapshot: RuntimeSnapshot | null = null;
    private _profilerSnapshot: RuntimeProfilerSnapshot | null = null;
    private _selectedTopicId: DebugTopicId = "overview";
    private _selectedControlKey = "";
    private _selectedControlCategory = "all";
    private _controlWritableOnly = false;
    private _controlStepMode: ControlStepMode = "fine";
    private _logPanelMode: LogPanelMode = "latest";
    private _detailFilterMode: DetailFilterMode = "all";
    private _detailSearchIndex = 0;
    private _detailRawText = "";
    private _detailScrollOffset = 0;
    private _detailScrollHint = "";
    private _refreshElapsedSeconds = REFRESH_INTERVAL_SECONDS;
    private _hiddenProfilerNode: Node | null = null;
    private _hiddenGuideNode: Node | null = null;
    private readonly _topicButtonNodes = new Map<DebugTopicId, Node>();
    private readonly _toolbarButtonNodes = new Map<ToolbarAction, Node>();
    private readonly _controlEditorButtonNodes = new Map<ControlEditorAction, Node>();

    private readonly _closeByMaskHandler = (): void => {
        this.closeSelf("mask");
    };

    private readonly _closeByButtonHandler = (): void => {
        this.closeSelf("button");
    };

    private readonly _detailTouchMoveHandler = (event?: unknown): void => {
        const deltaY = this.readEventNumber(event, "getDeltaY");
        if (deltaY === 0) {
            return;
        }

        this.scrollDetailByLines(Math.round(deltaY / DETAIL_TOUCH_PIXELS_PER_LINE));
    };

    private readonly _detailWheelHandler = (event?: unknown): void => {
        const scrollY = this.readEventNumber(event, "getScrollY");
        if (scrollY === 0) {
            return;
        }

        this.scrollDetailByLines(scrollY > 0 ? -DETAIL_WHEEL_LINES : DETAIL_WHEEL_LINES);
    };

    private readonly _toolbarTapHandler = (event?: unknown): void => {
        const currentTarget = (event as { currentTarget?: Node } | undefined)?.currentTarget;
        const action = (currentTarget as unknown as { __debugToolbarAction?: ToolbarAction } | undefined)?.__debugToolbarAction;
        if (!action) {
            return;
        }

        this.handleToolbarAction(action);
    };

    private readonly _controlEditorTapHandler = (event?: unknown): void => {
        const currentTarget = (event as { currentTarget?: Node } | undefined)?.currentTarget;
        const action = (currentTarget as unknown as { __controlEditorAction?: ControlEditorAction } | undefined)?.__controlEditorAction;
        if (!action) {
            return;
        }

        const item = this.getSelectedControlItem();
        if (item && !this.resolveControlEditorButtonState(action, item).enabled) {
            return;
        }

        this.handleControlEditorAction(action);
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
        this.normalizeRendererMaterials();
        this.syncDebugStructure();
        this.suspendProfilerHud();
        this.suspendGuideOverlay();
        this.bindInteractions();
        this.refreshSnapshot(true);
    }

    override onShow(userData?: Object): void {
        super.onShow(userData);
        this.normalizeRendererMaterials();
        this.syncDebugStructure();
        this.suspendProfilerHud();
        this.suspendGuideOverlay();
        this.bindInteractions();
        this.refreshSnapshot(true);
    }

    override onClose(isShutdown: boolean, userData?: Object): void {
        this.unbindInteractions();
        this.restoreGuideOverlay();
        this.restoreProfilerHud();
        super.onClose(isShutdown, userData);
    }

    override onRecycle(): void {
        this.unbindInteractions();
        this.restoreGuideOverlay();
        this.restoreProfilerHud();
        super.onRecycle();
    }

    override onUpdate(elapseSeconds: number, realElapseSec: number): void {
        super.onUpdate(elapseSeconds, realElapseSec);
        void elapseSeconds;
        this._refreshElapsedSeconds += realElapseSec;
        if (this._refreshElapsedSeconds < REFRESH_INTERVAL_SECONDS) {
            return;
        }

        this._refreshElapsedSeconds = 0;
        this.refreshSnapshot(false);
    }

    private syncDebugStructure(): void {
        this.node.getComponent(BlockInputEvents)?.destroy();
        this._topicButtonNodes.clear();
        this._toolbarButtonNodes.clear();
        this._controlEditorButtonNodes.clear();
        this.ensureRootTransform();
        this.node.setSiblingIndex(Math.max(0, (this.node.parent?.children.length ?? 1) - 1));

        this._maskNode = ensureMaskNode(this.node, "Mask");
        this._panelNode = this.ensureNode(this.node, "Panel");
        this._contentNode = this.ensureNode(this._panelNode, "Content");
        this._navNode = this.ensureNode(this._contentNode, "Nav");

        this._maskNode.setSiblingIndex(0);
        this._panelNode.setSiblingIndex(1);
        this._panelNode.setSiblingIndex(Math.max(1, this.node.children.length - 1));
        this._panelNode.getComponent(BlockInputEvents) ?? this._panelNode.addComponent(BlockInputEvents);

        applyMaskVisual(this._maskNode, this.createContext?.maskPolicy, this.node);
        this.configureLayout();
        this.syncPanelChrome();
        this.syncLabels();
        this.syncNavigation();
        this.syncCloseButton();
        this.refreshNavigationVisuals();
    }

    private ensureRootTransform(): void {
        const visibleSize = view.getVisibleSize();
        const designSize = view.getDesignResolutionSize();
        const width = visibleSize.width > 0 ? visibleSize.width : designSize.width > 0 ? designSize.width : DEFAULT_STAGE_WIDTH;
        const height = visibleSize.height > 0 ? visibleSize.height : designSize.height > 0 ? designSize.height : DEFAULT_STAGE_HEIGHT;
        const transform = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
        transform.setContentSize(width, height);
        this.node.setPosition(0, 0, 0);
    }

    private configureLayout(): void {
        if (!this._panelNode || !this._contentNode || !this._navNode) {
            return;
        }

        const panelTransform = this._panelNode.getComponent(UITransform) ?? this._panelNode.addComponent(UITransform);
        panelTransform.setContentSize(PANEL_WIDTH, PANEL_HEIGHT);
        const panelScale = this.resolvePanelFitScale();
        this._panelNode.setScale(panelScale, panelScale, 1);
        this._panelNode.setPosition(0, 0, 0);

        const contentTransform = this._contentNode.getComponent(UITransform) ?? this._contentNode.addComponent(UITransform);
        contentTransform.setContentSize(CONTENT_WIDTH, CONTENT_HEIGHT);
        this._contentNode.setPosition(0, -10, 0);

        const navTransform = this._navNode.getComponent(UITransform) ?? this._navNode.addComponent(UITransform);
        navTransform.setContentSize(NAV_WIDTH, NAV_HEIGHT);
        this._navNode.setPosition(-296, NAV_CENTER_Y, 0);
    }

    private resolvePanelFitScale(): number {
        const visibleSize = view.getVisibleSize();
        const designSize = view.getDesignResolutionSize();
        const width = visibleSize.width > 0 ? visibleSize.width : designSize.width;
        const height = visibleSize.height > 0 ? visibleSize.height : designSize.height;
        if (width <= 0 || height <= 0) {
            return 1;
        }

        return this.clampNumber(Math.min((width - 24) / PANEL_WIDTH, (height - 24) / PANEL_HEIGHT), 0.72, 1);
    }

    private syncPanelChrome(): void {
        if (!this._panelNode || !this._contentNode || !this._navNode) {
            return;
        }

        const graphics = this._panelNode.getComponent(Graphics) ?? this._panelNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(6, 12, 22, 255);
        graphics.roundRect(-PANEL_WIDTH / 2, -PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT, 24);
        graphics.fill();
        graphics.fillColor = new Color(10, 22, 38, 242);
        graphics.roundRect(-PANEL_WIDTH / 2 + 12, -PANEL_HEIGHT / 2 + 12, PANEL_WIDTH - 24, PANEL_HEIGHT - 24, 20);
        graphics.fill();
        graphics.lineWidth = 1.4;
        graphics.strokeColor = new Color(79, 139, 210, 255);
        graphics.roundRect(-PANEL_WIDTH / 2, -PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT, 24);
        graphics.stroke();

        const accentNode = this.ensureNode(this._panelNode, "AccentBar");
        const accentTransform = accentNode.getComponent(UITransform) ?? accentNode.addComponent(UITransform);
        const accentWidth = PANEL_WIDTH - 210;
        accentTransform.setContentSize(accentWidth, 4);
        accentNode.setPosition(-82, PANEL_HEIGHT / 2 - 46, 0);
        const accentGraphics = accentNode.getComponent(Graphics) ?? accentNode.addComponent(Graphics);
        accentGraphics.clear();
        accentGraphics.fillColor = new Color(244, 183, 77, 255);
        accentGraphics.roundRect(-accentWidth / 2, -2, accentWidth, 4, 2);
        accentGraphics.fill();

        const navGraphics = this._navNode.getComponent(Graphics) ?? this._navNode.addComponent(Graphics);
        navGraphics.clear();
        navGraphics.fillColor = new Color(7, 16, 29, 245);
        navGraphics.roundRect(-NAV_WIDTH / 2, -NAV_HEIGHT / 2, NAV_WIDTH, NAV_HEIGHT, 14);
        navGraphics.fill();
        navGraphics.lineWidth = 1;
        navGraphics.strokeColor = new Color(35, 70, 118, 230);
        navGraphics.roundRect(-NAV_WIDTH / 2, -NAV_HEIGHT / 2, NAV_WIDTH, NAV_HEIGHT, 14);
        navGraphics.stroke();

        const detailFrame = this.ensureNode(this._contentNode, "DetailFrame");
        this._detailFrameNode = detailFrame;
        detailFrame.setPosition(DETAIL_CENTER_X, DETAIL_CENTER_Y, 0);
        detailFrame.getComponent(BlockInputEvents) ?? detailFrame.addComponent(BlockInputEvents);
        const detailTransform = detailFrame.getComponent(UITransform) ?? detailFrame.addComponent(UITransform);
        detailTransform.setContentSize(DETAIL_WIDTH, DETAIL_HEIGHT);
        const detailGraphics = detailFrame.getComponent(Graphics) ?? detailFrame.addComponent(Graphics);
        detailGraphics.clear();
        detailGraphics.fillColor = new Color(8, 18, 32, 252);
        detailGraphics.roundRect(-DETAIL_WIDTH / 2, -DETAIL_HEIGHT / 2, DETAIL_WIDTH, DETAIL_HEIGHT, 18);
        detailGraphics.fill();
        detailGraphics.fillColor = new Color(11, 25, 45, 235);
        detailGraphics.roundRect(-DETAIL_WIDTH / 2 + 12, DETAIL_HEIGHT / 2 - 74, DETAIL_WIDTH - 24, 52, 12);
        detailGraphics.fill();
        detailGraphics.lineWidth = 1.1;
        detailGraphics.strokeColor = new Color(47, 91, 150, 240);
        detailGraphics.roundRect(-DETAIL_WIDTH / 2, -DETAIL_HEIGHT / 2, DETAIL_WIDTH, DETAIL_HEIGHT, 18);
        detailGraphics.stroke();
        detailGraphics.strokeColor = new Color(31, 61, 104, 210);
        detailGraphics.moveTo(-DETAIL_WIDTH / 2 + 18, DETAIL_HEIGHT / 2 - 82);
        detailGraphics.lineTo(DETAIL_WIDTH / 2 - 18, DETAIL_HEIGHT / 2 - 82);
        detailGraphics.stroke();

        this._toolbarNode = this.ensureNode(detailFrame, "Toolbar");
        this._toolbarNode.setPosition(0, DETAIL_HEIGHT / 2 - 24, 0);
        const toolbarTransform = this._toolbarNode.getComponent(UITransform) ?? this._toolbarNode.addComponent(UITransform);
        toolbarTransform.setContentSize(DETAIL_WIDTH - 36, TOOLBAR_BUTTON_HEIGHT);
        this.syncToolbar();

        this._inspectorVisualNode = this.ensureNode(this._contentNode, "InspectorVisualGraph");
        this._inspectorVisualNode.setPosition(DETAIL_CENTER_X, -112, 0);
        const visualTransform = this._inspectorVisualNode.getComponent(UITransform) ?? this._inspectorVisualNode.addComponent(UITransform);
        visualTransform.setContentSize(HISTORY_GRAPH_WIDTH, INSPECTOR_VISUAL_HEIGHT);
        this._inspectorVisualNode.active = false;
        this.syncKpiCards();

        this._historyFpsGraphNode = this.ensureHistoryGraphNode("HistoryFpsGraph", -24, "FPS");
        this._historyFrameGraphNode = this.ensureHistoryGraphNode("HistoryFrameGraph", -74, "帧耗时");
        this._historyMemoryGraphNode = this.ensureHistoryGraphNode("HistoryMemoryGraph", -124, "内存MB");
        this.setHistoryGraphsVisible(false);
    }

    private ensureHistoryGraphNode(nodeName: string, posY: number, title: string): Node {
        const graphNode = this.ensureNode(this._contentNode!, nodeName);
        graphNode.setPosition(DETAIL_CENTER_X, posY, 0);
        const transform = graphNode.getComponent(UITransform) ?? graphNode.addComponent(UITransform);
        transform.setContentSize(HISTORY_GRAPH_WIDTH, HISTORY_GRAPH_HEIGHT);
        this.ensureGraphTitle(graphNode, title);
        return graphNode;
    }

    private ensureGraphTitle(graphNode: Node, title: string): void {
        const labelNode = this.ensureNode(graphNode, "Title");
        labelNode.setPosition(-HISTORY_GRAPH_WIDTH / 2 + 10, 0, 0);
        const transform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        transform.setAnchorPoint(0, 0.5);
        transform.setContentSize(54, 16);
        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.string = title;
        label.fontSize = 10;
        label.lineHeight = 12;
        label.enableWrapText = false;
        label.overflow = Label.Overflow.CLAMP;
        label.horizontalAlign = HORIZONTAL_ALIGN_LEFT;
        label.verticalAlign = VERTICAL_ALIGN_CENTER;
        label.color = new Color(255, 219, 140, 255);
        label.isBold = true;
    }

    private syncLabels(): void {
        if (!this._contentNode) {
            return;
        }

        this.hideLegacyPrefabLabels();
        this.ensureLabel("TitleLabel", -236, 180, 272, 34, 24, 30, HORIZONTAL_ALIGN_LEFT, VERTICAL_ALIGN_CENTER, true);
        this.ensureLabel("SubtitleLabel", 54, 180, 432, 30, 12, 15, HORIZONTAL_ALIGN_LEFT, VERTICAL_ALIGN_CENTER, false);
        this.ensureLabel("SummaryLabel", DETAIL_CENTER_X, SUMMARY_LABEL_Y, DETAIL_TEXT_WIDTH, 16, 10, 12, HORIZONTAL_ALIGN_LEFT, VERTICAL_ALIGN_TOP, false);
        this.ensureLabel("DetailLabel", DETAIL_CENTER_X, -48, DETAIL_TEXT_WIDTH, 158, 11, 14, HORIZONTAL_ALIGN_LEFT, VERTICAL_ALIGN_TOP, false);
        this.ensureLabel("IssueLabel", DETAIL_CENTER_X, -216, DETAIL_TEXT_WIDTH, 28, 11, 14, HORIZONTAL_ALIGN_LEFT, VERTICAL_ALIGN_TOP, false);
        this.updateLabel("TitleLabel", "运行诊断面板", new Color(244, 247, 252, 255));
        this.updateLabel("SubtitleLabel", "性能采集 / 诊断规则 / 资源来源 / 日志 / 操作", new Color(158, 181, 211, 255));
        this._summaryLabel = this.findLabel("SummaryLabel");
        if (this._summaryLabel) {
            this._summaryLabel.enableWrapText = false;
            this._summaryLabel.overflow = Label.Overflow.CLAMP;
        }
        this._detailLabel = this.findLabel("DetailLabel");
        this._issueLabel = this.findLabel("IssueLabel");
    }

    private syncKpiCards(): void {
        if (!this._contentNode) {
            return;
        }

        const cardWidth = 122;
        const cardHeight = 40;
        const gap = 10;
        const totalWidth = KPI_CARD_IDS.length * cardWidth + (KPI_CARD_IDS.length - 1) * gap;
        const startX = DETAIL_CENTER_X - totalWidth / 2 + cardWidth / 2;
        KPI_CARD_IDS.forEach((cardId, index) => {
            const cardNode = this.ensureNode(this._contentNode!, `Kpi_${cardId}`);
            cardNode.setPosition(startX + index * (cardWidth + gap), KPI_CARD_Y, 0);
            const transform = cardNode.getComponent(UITransform) ?? cardNode.addComponent(UITransform);
            transform.setContentSize(cardWidth, cardHeight);
            this._kpiCardNodes.set(cardId, cardNode);

            const valueNode = this.ensureNode(cardNode, "Value");
            valueNode.setPosition(0, 8, 0);
            const valueTransform = valueNode.getComponent(UITransform) ?? valueNode.addComponent(UITransform);
            valueTransform.setContentSize(cardWidth - 14, 18);
            const valueLabel = valueNode.getComponent(Label) ?? valueNode.addComponent(Label);
            valueLabel.fontSize = 13;
            valueLabel.lineHeight = 16;
            valueLabel.enableWrapText = false;
            valueLabel.overflow = Label.Overflow.CLAMP;
            valueLabel.horizontalAlign = HORIZONTAL_ALIGN_CENTER;
            valueLabel.verticalAlign = VERTICAL_ALIGN_CENTER;
            valueLabel.isBold = true;
            this._kpiValueLabels.set(cardId, valueLabel);

            const captionNode = this.ensureNode(cardNode, "Caption");
            captionNode.setPosition(0, -10, 0);
            const captionTransform = captionNode.getComponent(UITransform) ?? captionNode.addComponent(UITransform);
            captionTransform.setContentSize(cardWidth - 14, 14);
            const captionLabel = captionNode.getComponent(Label) ?? captionNode.addComponent(Label);
            captionLabel.fontSize = 9;
            captionLabel.lineHeight = 11;
            captionLabel.enableWrapText = false;
            captionLabel.overflow = Label.Overflow.CLAMP;
            captionLabel.horizontalAlign = HORIZONTAL_ALIGN_CENTER;
            captionLabel.verticalAlign = VERTICAL_ALIGN_CENTER;
            captionLabel.color = new Color(139, 161, 190, 255);
            this._kpiCaptionLabels.set(cardId, captionLabel);
        });
    }

    private hideLegacyPrefabLabels(): void {
        for (const nodeName of ["BodyLabel", "HintLabel"]) {
            const labelNode = this._contentNode.getChildByName(nodeName);
            if (!labelNode) {
                continue;
            }

            const label = labelNode.getComponent(Label);
            if (label) {
                label.string = "";
            }
            labelNode.active = false;
        }
    }

    private getDebugTopics(): DebugTopicDefinition[] {
        const panelTopics = (this._inspectorSnapshot?.panels ?? []).map((panel) => ({
            id: panel.id,
            label: this.resolvePanelTopicLabel(panel)
        }));
        if (panelTopics.length === 0) {
            return [
                { id: "overview", label: PANEL_TOPIC_LABELS.overview ?? "总览" },
                { id: HISTORY_TOPIC_ID, label: "曲线", synthetic: "history" }
            ];
        }
        if (panelTopics.some((topic) => topic.id === HISTORY_TOPIC_ID)) {
            return panelTopics;
        }

        const topics: DebugTopicDefinition[] = [];
        let insertedHistory = false;
        for (const topic of panelTopics) {
            topics.push(topic);
            if (!insertedHistory && topic.id === "performance") {
                topics.push({ id: HISTORY_TOPIC_ID, label: "曲线", synthetic: "history" });
                insertedHistory = true;
            }
        }

        if (!insertedHistory) {
            const insertIndex = Math.min(4, topics.length);
            topics.splice(insertIndex, 0, { id: HISTORY_TOPIC_ID, label: "曲线", synthetic: "history" });
        }
        return topics;
    }

    private resolvePanelTopicLabel(panel: RuntimeProfilerInspectorPanel): string {
        return PANEL_TOPIC_LABELS[panel.id]
            ?? (panel.title.length > 6 ? panel.title.slice(0, 6) : panel.title)
            ?? panel.id;
    }

    private ensureSelectedTopicIsValid(): void {
        const topics = this.getDebugTopics();
        if (topics.length === 0) {
            this._selectedTopicId = "overview";
            return;
        }

        if (topics.some((topic) => topic.id === this._selectedTopicId)) {
            return;
        }

        this._selectedTopicId = topics.find((topic) => topic.id === "overview")?.id ?? topics[0].id;
        this._detailScrollOffset = 0;
        this._detailFilterMode = "all";
        this._detailSearchIndex = 0;
    }

    private syncNavigation(): void {
        if (!this._navNode) {
            return;
        }

        const topics = this.getDebugTopics();
        const activeTopicIds = new Set(topics.map((topic) => topic.id));
        for (const [topicId, buttonNode] of [...this._topicButtonNodes.entries()]) {
            if (activeTopicIds.has(topicId)) {
                continue;
            }
            buttonNode.active = false;
            this._topicButtonNodes.delete(topicId);
        }

        const navMetrics = this.resolveNavigationMetrics(topics.length);
        const startY = (topics.length - 1) * navMetrics.step / 2;
        topics.forEach((topic, index) => {
            const buttonNode = this.ensureNode(this._navNode!, `Nav_${topic.id}`);
            buttonNode.active = true;
            buttonNode.setPosition(0, startY - index * navMetrics.step, 0);
            buttonNode.getComponent(BlockInputEvents) ?? buttonNode.addComponent(BlockInputEvents);

            const transform = buttonNode.getComponent(UITransform) ?? buttonNode.addComponent(UITransform);
            transform.setContentSize(NAV_BUTTON_WIDTH, navMetrics.buttonHeight);

            const labelNode = this.ensureNode(buttonNode, "Label");
            const labelTransform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
            labelTransform.setContentSize(NAV_BUTTON_WIDTH - 18, Math.max(12, navMetrics.buttonHeight - 4));
            labelNode.setPosition(0, 0, 0);

            const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
            label.string = topic.label;
            label.fontSize = navMetrics.buttonHeight <= 16 ? 11 : 12;
            label.lineHeight = navMetrics.buttonHeight <= 16 ? 13 : 15;
            label.enableWrapText = false;
            label.overflow = Label.Overflow.CLAMP;
            label.horizontalAlign = HORIZONTAL_ALIGN_CENTER;
            label.verticalAlign = VERTICAL_ALIGN_CENTER;

            const topicId = topic.id;
            buttonNode.off(Node.EventType.TOUCH_END, this.onTopicButtonTap, this);
            buttonNode.on(Node.EventType.TOUCH_END, this.onTopicButtonTap, this);
            (buttonNode as unknown as { __debugTopicId?: DebugTopicId }).__debugTopicId = topicId;
            this._topicButtonNodes.set(topicId, buttonNode);
        });
    }

    private resolveNavigationMetrics(topicCount: number): { buttonHeight: number; step: number } {
        const safeCount = Math.max(1, topicCount);
        const availableHeight = NAV_HEIGHT - 18;
        const step = Math.min(NAV_BUTTON_HEIGHT + NAV_BUTTON_GAP, availableHeight / safeCount);
        return {
            buttonHeight: this.clampNumber(Math.floor(step - NAV_BUTTON_GAP), 15, NAV_BUTTON_HEIGHT),
            step
        };
    }

    private syncCloseButton(): void {
        if (!this._panelNode) {
            return;
        }

        const closeButtonNode = this.ensureNode(this._panelNode, "CloseButton");
        closeButtonNode.setPosition(PANEL_WIDTH / 2 - 74, PANEL_HEIGHT / 2 - 48, 0);
        closeButtonNode.getComponent(BlockInputEvents) ?? closeButtonNode.addComponent(BlockInputEvents);

        const transform = closeButtonNode.getComponent(UITransform) ?? closeButtonNode.addComponent(UITransform);
        transform.setContentSize(82, 32);

        const graphics = closeButtonNode.getComponent(Graphics) ?? closeButtonNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(30, 44, 66, 255);
        graphics.roundRect(-41, -16, 82, 32, 8);
        graphics.fill();
        graphics.lineWidth = 1.2;
        graphics.strokeColor = new Color(91, 133, 190, 255);
        graphics.roundRect(-41, -16, 82, 32, 8);
        graphics.stroke();

        const labelNode = this.ensureNode(closeButtonNode, "Label");
        const labelTransform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        labelTransform.setContentSize(64, 22);
        labelNode.setPosition(0, 0, 0);

        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.string = "关闭";
        label.fontSize = 14;
        label.lineHeight = 18;
        label.enableWrapText = false;
        label.overflow = Label.Overflow.CLAMP;
        label.horizontalAlign = HORIZONTAL_ALIGN_CENTER;
        label.verticalAlign = VERTICAL_ALIGN_CENTER;
        label.color = new Color(239, 245, 253, 255);

        closeButtonNode.active = this.createContext?.closePolicy?.allowUserClose !== false;
        this._closeButtonNode = closeButtonNode;
    }

    private syncToolbar(): void {
        if (!this._toolbarNode) {
            return;
        }

        const totalWidth = TOOLBAR_ACTIONS.length * TOOLBAR_BUTTON_WIDTH + (TOOLBAR_ACTIONS.length - 1) * TOOLBAR_BUTTON_GAP;
        TOOLBAR_ACTIONS.forEach((action, index) => {
            const buttonNode = this.ensureNode(this._toolbarNode!, `Tool_${action}`);
            buttonNode.setPosition(-totalWidth / 2 + TOOLBAR_BUTTON_WIDTH / 2 + index * (TOOLBAR_BUTTON_WIDTH + TOOLBAR_BUTTON_GAP), 0, 0);
            buttonNode.getComponent(BlockInputEvents) ?? buttonNode.addComponent(BlockInputEvents);

            const transform = buttonNode.getComponent(UITransform) ?? buttonNode.addComponent(UITransform);
            transform.setContentSize(TOOLBAR_BUTTON_WIDTH, TOOLBAR_BUTTON_HEIGHT);

            const labelNode = this.ensureNode(buttonNode, "Label");
            labelNode.setPosition(0, 0, 0);
            const labelTransform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
            labelTransform.setContentSize(TOOLBAR_BUTTON_WIDTH - 8, TOOLBAR_BUTTON_HEIGHT - 4);
            const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
            label.fontSize = 11;
            label.lineHeight = 14;
            label.enableWrapText = false;
            label.overflow = Label.Overflow.CLAMP;
            label.horizontalAlign = HORIZONTAL_ALIGN_CENTER;
            label.verticalAlign = VERTICAL_ALIGN_CENTER;

            buttonNode.off(Node.EventType.TOUCH_END, this._toolbarTapHandler, this);
            buttonNode.on(Node.EventType.TOUCH_END, this._toolbarTapHandler, this);
            (buttonNode as unknown as { __debugToolbarAction?: ToolbarAction }).__debugToolbarAction = action;
            this._toolbarButtonNodes.set(action, buttonNode);
        });
        this.refreshToolbarVisuals();
    }

    private bindInteractions(): void {
        if (this._maskNode) {
            bindMaskClose(this._maskNode, this._closeByMaskHandler, this.createContext?.closePolicy, this.createContext?.maskPolicy);
        }

        if (this._closeButtonNode) {
            this._closeButtonNode.off(Node.EventType.TOUCH_END, this._closeByButtonHandler, this);
            this._closeButtonNode.on(Node.EventType.TOUCH_END, this._closeByButtonHandler, this);
        }

        this.bindDetailScrollNode(this._detailFrameNode);
    }

    private unbindInteractions(): void {
        if (this._maskNode) {
            bindMaskClose(this._maskNode, null, this.createContext?.closePolicy, this.createContext?.maskPolicy);
        }

        if (this._closeButtonNode) {
            this._closeButtonNode.off(Node.EventType.TOUCH_END, this._closeByButtonHandler, this);
        }

        for (const buttonNode of this._topicButtonNodes.values()) {
            buttonNode.off(Node.EventType.TOUCH_END, this.onTopicButtonTap, this);
        }
        for (const buttonNode of this._toolbarButtonNodes.values()) {
            buttonNode.off(Node.EventType.TOUCH_END, this._toolbarTapHandler, this);
        }
        for (const buttonNode of this._controlEditorButtonNodes.values()) {
            buttonNode.off(Node.EventType.TOUCH_END, this._controlEditorTapHandler, this);
        }

        this.unbindDetailScrollNode(this._detailFrameNode);
    }

    private suspendProfilerHud(): void {
        if (this._hiddenProfilerNode?.isValid) {
            return;
        }

        const uiModule = FLFrameworkLaunch.tryGetModule(ui.UIModule);
        if (!uiModule?.hasUICtrl(TEMPLATE_PROFILER_UI_ID)) {
            return;
        }

        const profilerCtrl = uiModule.getUICtrl(TEMPLATE_PROFILER_UI_ID) as CocosUICtrl | null;
        const profilerNode = profilerCtrl?.node ?? null;
        if (!profilerNode || profilerNode === this.node || !profilerNode.active) {
            return;
        }

        profilerNode.active = false;
        this._hiddenProfilerNode = profilerNode;
    }

    private restoreProfilerHud(): void {
        if (this._hiddenProfilerNode?.isValid) {
            this._hiddenProfilerNode.active = true;
        }
        this._hiddenProfilerNode = null;
    }

    private suspendGuideOverlay(): void {
        if (this._hiddenGuideNode?.isValid) {
            return;
        }

        const uiModule = FLFrameworkLaunch.tryGetModule(ui.UIModule);
        if (!uiModule?.hasUICtrl(TEMPLATE_GUIDE_UI_ID)) {
            return;
        }

        const guideCtrl = uiModule.getUICtrl(TEMPLATE_GUIDE_UI_ID) as CocosUICtrl | null;
        const guideNode = guideCtrl?.node ?? null;
        if (!guideNode || guideNode === this.node || !guideNode.active) {
            return;
        }

        guideNode.active = false;
        this._hiddenGuideNode = guideNode;
    }

    private restoreGuideOverlay(): void {
        if (this._hiddenGuideNode?.isValid) {
            this._hiddenGuideNode.active = true;
        }
        this._hiddenGuideNode = null;
    }

    private readonly onTopicButtonTap = (event?: unknown): void => {
        const currentTarget = (event as { currentTarget?: Node } | undefined)?.currentTarget;
        const topicId = (currentTarget as unknown as { __debugTopicId?: DebugTopicId } | undefined)?.__debugTopicId;
        if (!topicId) {
            return;
        }

        if (topicId === this._selectedTopicId) {
            if (topicId === "logs") {
                this.cycleLogPanelMode();
            }
            return;
        }

        this._selectedTopicId = topicId;
        this._detailScrollOffset = 0;
        this._detailFilterMode = "all";
        this._detailSearchIndex = 0;
        if (topicId === "controls") {
            this.ensureSelectedControlIsValid();
        }
        this.refreshNavigationVisuals();
        this.refreshToolbarVisuals();
        this.applySnapshotToLabels();
    };

    private cycleLogPanelMode(): void {
        const currentIndex = LOG_PANEL_MODES.indexOf(this._logPanelMode);
        const nextIndex = (currentIndex + 1) % LOG_PANEL_MODES.length;
        this._logPanelMode = LOG_PANEL_MODES[nextIndex] ?? "latest";
        this._detailScrollOffset = 0;
        this.applySnapshotToLabels();
    }

    private handleToolbarAction(action: ToolbarAction): void {
        switch (action) {
            case "primary":
            case "secondary":
                this.executeContextualToolbarAction(action);
                break;
            case "filter":
                this.cycleDetailFilter();
                break;
            case "search":
                this.cycleDetailSearch();
                break;
            case "pagePrev":
                this.scrollDetailByLines(-this.resolveDetailVisibleLineCount());
                break;
            case "pageNext":
                this.scrollDetailByLines(this.resolveDetailVisibleLineCount());
                break;
        }
    }

    private cycleDetailFilter(): void {
        const currentIndex = DETAIL_FILTER_MODES.indexOf(this._detailFilterMode);
        this._detailFilterMode = DETAIL_FILTER_MODES[(currentIndex + 1) % DETAIL_FILTER_MODES.length] ?? "all";
        this._detailScrollOffset = 0;
        this.applySnapshotToLabels();
    }

    private cycleDetailSearch(): void {
        const hints = this.getCurrentSearchHints();
        this._detailSearchIndex = hints.length === 0 ? 0 : (this._detailSearchIndex + 1) % (hints.length + 1);
        this._detailScrollOffset = 0;
        this.applySnapshotToLabels();
    }

    private exportInspectorReport(): void {
        try {
            const profilerModule =
                FLFrameworkLaunch.tryGetModule(RuntimeProfilerModule)
                ?? FLFrameworkLaunch.getModule(RuntimeProfilerModule);
            const report = profilerModule.exportInspectorText({
                diagnosticsOptions: {
                    activeAssetsOnly: true,
                    includeAssetHistory: false
                },
                includeDiagnostics: true,
                logOptions: {
                    limit: 160,
                    reverse: true
                },
                maxLogLines: 120,
                maxPanelLines: 120,
                resourceOptions: {
                    limit: 160,
                    reverse: true
                },
                title: "Runtime Inspector Export"
            });
            console.info(`[fl-profiler-report]\n${report}`);
            this._detailScrollHint = "Inspector export copied to console.";
            this.updateIssueLabelScrollHint();
        } catch (error) {
            console.error("[fl-profiler-report] export failed", error);
        }
    }

    private executeContextualToolbarAction(action: "primary" | "secondary"): void {
        const panelAction = this.resolveContextualToolbarAction(action);
        if (!panelAction) {
            this._detailScrollHint = "No available action on this panel.";
            this.updateIssueLabelScrollHint();
            return;
        }

        try {
            const profilerModule =
                FLFrameworkLaunch.tryGetModule(RuntimeProfilerModule)
                ?? FLFrameworkLaunch.getModule(RuntimeProfilerModule);
            const result = profilerModule.executeInspectorAction(this.createProfilerActionRequest(panelAction));
            if (result.text) {
                console.info(`[fl-profiler-action:${panelAction.id}]\n${result.text}`);
            }
            this._detailScrollHint = result.message ?? (result.success ? `${panelAction.label} applied.` : `${panelAction.label} failed.`);
            this.refreshSnapshot(true);
            this.updateIssueLabelScrollHint();
        } catch (error) {
            console.error(`[fl-profiler-action] ${panelAction.id} failed`, error);
            this._detailScrollHint = `${panelAction.label} failed.`;
            this.updateIssueLabelScrollHint();
        }
    }

    private resolveContextualToolbarAction(action: "primary" | "secondary"): RuntimeProfilerPanelAction | null {
        const panel = this.findInspectorPanel(this._selectedTopicId);
        if (!panel?.actions?.length) {
            return null;
        }

        if (panel.id === "controls") {
            return action === "primary"
                ? this.findPanelAction(panel, (candidate) => candidate.kind === "toggle")
                : this.findPanelAction(panel, (candidate) => candidate.kind === "remoteUpload")
                    ?? this.findPanelAction(panel, (candidate) => candidate.kind === "copyReport");
        }

        if (panel.id === "logs") {
            return action === "primary"
                ? this.findPanelAction(panel, (candidate) => candidate.kind === "clearLogs")
                : this.findPanelAction(panel, (candidate) => candidate.kind === "dispatchBundle" && candidate.enabled !== false)
                    ?? this.findPanelAction(panel, (candidate) => candidate.kind === "copyBundle")
                    ?? this.findPanelAction(panel, (candidate) => candidate.kind === "copyReport");
        }

        return action === "primary"
            ? this.findPanelAction(panel, (candidate) => candidate.kind === "copyReport")
            : this.findPanelAction(panel, (candidate) => candidate.kind === "dispatchBundle" && candidate.enabled !== false)
                ?? this.findPanelAction(panel, (candidate) => candidate.kind === "copyBundle");
    }

    private findPanelAction(
        panel: RuntimeProfilerInspectorPanel,
        predicate: (action: RuntimeProfilerPanelAction) => boolean
    ): RuntimeProfilerPanelAction | null {
        return panel.actions?.find((action) => predicate(action)) ?? null;
    }

    private createProfilerActionRequest(panelAction: RuntimeProfilerPanelAction): Parameters<RuntimeProfilerModule["executeInspectorAction"]>[0] {
        if (panelAction.kind === "copyReport") {
            return {
                actionId: panelAction.id,
                inspectorOptions: {
                    diagnosticsOptions: {
                        activeAssetsOnly: true,
                        includeAssetHistory: false
                    },
                    includeDiagnostics: true,
                    logOptions: {
                        limit: 160,
                        reverse: true
                    },
                    maxLogLines: 120,
                    maxPanelLines: 120,
                    resourceOptions: {
                        limit: 160,
                        reverse: true
                    },
                    title: "Runtime Inspector Export"
                }
            };
        }

        if (panelAction.kind === "copyBundle" || panelAction.kind === "dispatchBundle") {
            return {
                actionId: panelAction.id,
                bundleOptions: {
                    diagnosticsOptions: {
                        activeAssetsOnly: true,
                        includeAssetHistory: false
                    },
                    exportMode: "safe",
                    includeDiagnostics: true,
                    logOptions: {
                        limit: 180,
                        reverse: true
                    },
                    maxLogLines: 140,
                    maxPanelLines: 140,
                    metadata: {
                        source: "TemplateDebugUICtrl",
                        topic: this._selectedTopicId
                    },
                    resourceOptions: {
                        limit: 180,
                        reverse: true
                    },
                    tags: ["cocos", "runtime-profiler", this._selectedTopicId],
                    title: "Cocos Runtime Diagnostic Bundle"
                },
                dispatchOptions: {
                    requireSuccess: false
                }
            };
        }

        return {
            actionId: panelAction.id,
            controlKey: panelAction.targetKey
        };
    }

    private handleControlEditorAction(action: ControlEditorAction): void {
        switch (action) {
            case "categoryPrev":
                this.selectControlCategoryByOffset(-1);
                return;
            case "categoryNext":
                this.selectControlCategoryByOffset(1);
                return;
            case "filterToggle":
                this.toggleControlWritableFilter();
                return;
            case "stepToggle":
                this.toggleControlStepMode();
                return;
            case "selectPrev":
                this.selectControlByOffset(-1);
                return;
            case "selectNext":
                this.selectControlByOffset(1);
                return;
            case "valuePrev":
                this.applySelectedControlValueDelta(-1);
                return;
            case "valueNext":
                this.applySelectedControlValueDelta(1);
                return;
            case "reset":
                this.resetSelectedControlValue();
                return;
        }
    }

    private refreshSnapshot(force: boolean): void {
        if (!force && !this._inspectorSnapshot) {
            return;
        }

        try {
            const profilerModule =
                FLFrameworkLaunch.tryGetModule(RuntimeProfilerModule)
                ?? FLFrameworkLaunch.getModule(RuntimeProfilerModule);
            this._controlSnapshot = profilerModule.captureControlSnapshot();
            this._inspectorSnapshot = profilerModule.captureInspectorSnapshot({
                diagnosticsOptions: {
                    activeAssetsOnly: true,
                    includeAssetHistory: false
                },
                includeDiagnostics: true,
                logOptions: {
                    limit: 120,
                    reverse: true
                },
                maxLogLines: 80,
                maxPanelLines: 80,
                resourceOptions: {
                    limit: 120,
                    reverse: true
                },
                title: "Runtime Inspector",
                timelineOptions: {
                    limit: 80,
                    reverse: true
                }
            });
            this._profilerSnapshot = this._inspectorSnapshot.snapshot;
            this._snapshot = this._profilerSnapshot.diagnostics;
            this.ensureSelectedTopicIsValid();
            this.ensureSelectedControlIsValid();
            this.syncNavigation();
            this.refreshNavigationVisuals();
            this.applySnapshotToLabels();
        } catch (error) {
            this._controlSnapshot = null;
            this._inspectorSnapshot = null;
            this._snapshot = null;
            this._profilerSnapshot = null;
            this.ensureSelectedTopicIsValid();
            this.syncNavigation();
            this.refreshNavigationVisuals();
            this.applyErrorToLabels(error);
        }
    }

    private applySnapshotToLabels(): void {
        if (!this._snapshot || !this._summaryLabel || !this._detailLabel || !this._issueLabel) {
            return;
        }

        const snapshot = this._snapshot;
        const logSummary = this._profilerSnapshot?.logSummary;
        const profiler = this._profilerSnapshot;
        const runtimeAlerts = this.buildRuntimeHealthAlerts(snapshot, profiler ?? null);
        this.updateKpiCards(snapshot, profiler ?? null, runtimeAlerts);
        this._summaryLabel.string = this.buildPanelContextLine(snapshot, profiler ?? null, logSummary);
        this._summaryLabel.color = new Color(178, 198, 224, 255);

        this.applyDetailText(this.buildSelectedTopicDetail(snapshot), false);
        this._detailLabel.color = new Color(236, 242, 248, 255);
        this.syncHistoryGraphs(profiler ?? null);
        this.syncInspectorVisuals();
        this.refreshToolbarVisuals();

        this._issueLabel.string = this.buildIssueDigest(snapshot, runtimeAlerts);
        if (this._detailScrollHint) {
            this._issueLabel.string = `${this._issueLabel.string}  |  ${this._detailScrollHint}`;
        }
        this._issueLabel.color = this.resolveHealthColor(runtimeAlerts, snapshot.issues.length > 0);
    }

    private buildPanelContextLine(
        snapshot: RuntimeSnapshot,
        profiler: RuntimeProfilerSnapshot | null,
        logSummary: RuntimeProfilerSnapshot["logSummary"] | undefined
    ): string {
        if (this._selectedTopicId === "controls") {
            return this.buildControlSummaryLine();
        }
        if (this._selectedTopicId === "logs") {
            return `日志 ${this.formatLogPanelMode(this._logPanelMode)} / 总数 ${logSummary?.totalCount ?? 0} / E${logSummary?.errorCount ?? 0} W${logSummary?.warnCount ?? 0}`;
        }
        const panel = this.findInspectorPanel(this._selectedTopicId);
        const topic = panel?.title ? this.localizeRuntimeText(panel.title) : this._selectedTopicId === HISTORY_TOPIC_ID ? "趋势曲线" : "运行总览";
        const frame = profiler ? ` / ${profiler.frame.currentFrameMs.toFixed(1)}ms` : "";
        return `${topic} / #${snapshot.sequence} / 运行 ${this.formatDuration(snapshot.uptimeMs)}${frame}`;
    }

    private updateKpiCards(
        snapshot: RuntimeSnapshot,
        profiler: RuntimeProfilerSnapshot | null,
        runtimeAlerts: readonly RuntimeHealthAlert[]
    ): void {
        const errorCount = runtimeAlerts.filter((alert) => alert.severity === "error").length + snapshot.issues.filter((issue) => issue.severity === "error").length;
        const warningCount = runtimeAlerts.filter((alert) => alert.severity === "warning").length + snapshot.issues.filter((issue) => issue.severity === "warning").length;
        const severity = errorCount > 0 ? "error" : warningCount > 0 ? "warning" : "ok";
        this.updateKpiCard("health", severity === "ok" ? "OK" : severity === "warning" ? `W${warningCount}` : `E${errorCount}`, "健康", severity);
        this.updateKpiCard(
            "frame",
            profiler ? `${profiler.frame.currentFps.toFixed(0)} FPS` : "-",
            profiler ? `帧 ${profiler.frame.currentFrameMs.toFixed(1)}ms` : "帧",
            profiler?.health.severity ?? severity
        );
        this.updateKpiCard(
            "memory",
            profiler ? this.formatProfilerMemoryKpi(profiler) : this.formatMemorySummary(snapshot),
            "内存",
            runtimeAlerts.some((alert) => alert.source.toLowerCase().includes("memory")) ? "warning" : "ok"
        );
        this.updateKpiCard(
            "self",
            profiler ? `${profiler.self.lastSnapshotCaptureMs.toFixed(profiler.self.lastSnapshotCaptureMs >= 10 ? 0 : 1)}ms` : "-",
            `自身 / 跳过 ${profiler?.self.frameSamplesSkipped ?? 0}`,
            profiler && profiler.self.maxSnapshotCaptureMs >= 16 ? "error" : profiler && profiler.self.maxSnapshotCaptureMs >= 8 ? "warning" : "ok"
        );
    }

    private updateKpiCard(cardId: KpiCardId, value: string, caption: string, severity: "ok" | "warning" | "error"): void {
        const cardNode = this._kpiCardNodes.get(cardId);
        if (!cardNode) {
            return;
        }

        const graphics = cardNode.getComponent(Graphics) ?? cardNode.addComponent(Graphics);
        graphics.clear();
        const accent = severity === "error"
            ? new Color(255, 121, 105, 255)
            : severity === "warning"
                ? new Color(244, 183, 77, 255)
                : new Color(106, 231, 147, 255);
        graphics.fillColor = new Color(8, 20, 36, 248);
        graphics.roundRect(-61, -20, 122, 40, 8);
        graphics.fill();
        graphics.fillColor = accent;
        graphics.roundRect(-56, -16, 4, 32, 2);
        graphics.fill();
        graphics.lineWidth = 1;
        graphics.strokeColor = new Color(accent.r, accent.g, accent.b, 145);
        graphics.roundRect(-61, -20, 122, 40, 8);
        graphics.stroke();

        const valueLabel = this._kpiValueLabels.get(cardId);
        if (valueLabel) {
            valueLabel.string = this.truncateText(value, 16);
            valueLabel.color = new Color(232, 241, 250, 255);
        }
        const captionLabel = this._kpiCaptionLabels.get(cardId);
        if (captionLabel) {
            captionLabel.string = this.truncateText(caption, 18);
        }
    }

    private formatProfilerMemoryKpi(snapshot: RuntimeProfilerSnapshot): string {
        const used = snapshot.memory.usedMemoryBytes
            ?? snapshot.memory.usedJSHeapSize
            ?? snapshot.memory.heapUsed
            ?? snapshot.memory.rss
            ?? snapshot.memory.gpuMemoryBytes
            ?? this.resolveGpuMemoryTotal(snapshot.render.textureMemoryBytes, snapshot.render.bufferMemoryBytes);
        return this.formatBytesShort(used);
    }

    private applyErrorToLabels(error: unknown): void {
        this.updateKpiCard("health", "ERR", "采集", "error");
        this.updateKpiCard("frame", "-", "帧", "error");
        this.updateKpiCard("memory", "-", "内存", "error");
        this.updateKpiCard("self", "-", "自身", "error");
        if (this._summaryLabel) {
            this._summaryLabel.string = "诊断采集失败。";
            this._summaryLabel.color = new Color(255, 150, 136, 255);
        }
        if (this._detailLabel) {
            this.applyDetailText(error instanceof Error ? error.message : String(error), true);
            this._detailLabel.color = new Color(255, 202, 194, 255);
        }
        if (this._issueLabel) {
            this._issueLabel.string = "请查看控制台堆栈获取详情。";
            this._issueLabel.color = new Color(255, 199, 116, 255);
        }
        this.syncHistoryGraphs(null);
        this.clearInspectorVisual();
    }

    private buildSelectedTopicDetail(snapshot: RuntimeSnapshot): string {
        void snapshot;
        if (this._selectedTopicId === HISTORY_TOPIC_ID) {
            return this.buildHistoryDetail();
        }

        const panel = this.findInspectorPanel(this._selectedTopicId);
        if (!panel) {
            return "当前主题暂无 Inspector 面板数据。";
        }

        if (panel.id === "logs") {
            return `${this.buildInspectorPanelDetail(panel)}\n\n${this.buildLogsDetail()}`;
        }

        if (panel.id === "controls") {
            return `${this.buildSelectedControlDetail()}\n\n${this.buildInspectorPanelDetail(panel)}`;
        }

        if (panel.id === "resources") {
            return this.buildResourcesReadableDetail(panel);
        }

        if (panel.id === "incidents") {
            return [
                "根因分析：把规则命中、健康告警和诊断问题关联到相关面板，帮助判断优先排查方向。",
                "它不是调用栈；如果需要原始证据，请切到规则、内存、资源、日志等面板。",
                "",
                this.buildInspectorPanelDetail(panel)
            ].join("\n");
        }

        return this.buildInspectorPanelDetail(panel);
    }

    private findInspectorPanel(panelId: string): RuntimeProfilerInspectorPanel | null {
        return this._inspectorSnapshot?.panels.find((panel) => panel.id === panelId) ?? null;
    }

    private buildInspectorPanelDetail(panel: RuntimeProfilerInspectorPanel): string {
        if (this._inspectorSnapshot) {
            const view = createRuntimeProfilerInspectorView(this._inspectorSnapshot, {
                includePanelHeader: false,
                pageSize: 240,
                panelId: panel.id,
                wrapColumn: 160
            });
            return view.page.lines.join("\n");
        }

        const lines: string[] = [
            `${panel.title} / ${panel.source}`,
            `级别 ${panel.severity}  告警 ${panel.alertCount}  问题 ${panel.issueCount}`,
            panel.summary,
            ""
        ];

        if (panel.entries.length > 0) {
            lines.push("指标");
            lines.push(...panel.entries.map((entry) => {
                const severity = entry.severity && entry.severity !== "ok" ? ` [${entry.severity}]` : "";
                const detail = entry.detail ? `  ${entry.detail}` : "";
                return `- ${entry.label}: ${this.formatPanelValue(entry.value, entry.unit)}${severity}${detail}`;
            }));
            lines.push("");
        }

        if (panel.lines.length > 0) {
            lines.push("详情");
            lines.push(...panel.lines);
        } else {
            lines.push("详情", "- 暂无详情行。");
        }

        return lines.join("\n");
    }

    private buildOverviewDetail(snapshot: RuntimeSnapshot): string {
        const sectionLines = snapshot.sections
            .map((section) => `${section.title}: ${this.formatMetricsInline(section)}`)
            .slice(0, 3);
        const moduleLines = snapshot.framework.modules
            .map((item) => `${item.order}. ${item.name}(p${item.priority})`)
            .slice(0, 5);

        return [
            "框架模块",
            moduleLines.length > 0 ? moduleLines.join("\n") : "暂无框架模块。",
            "",
            "性能总览",
            this._profilerSnapshot
                ? [
                    `FPS ${this._profilerSnapshot.frame.currentFps.toFixed(0)} / AVG ${this._profilerSnapshot.frame.averageFps.toFixed(0)} / ${this._profilerSnapshot.frame.currentFrameMs.toFixed(1)}ms`,
                    this.formatRenderSummary(this._profilerSnapshot),
                    `日志 ${this._profilerSnapshot.logSummary.totalCount} / W${this._profilerSnapshot.logSummary.warnCount} / E${this._profilerSnapshot.logSummary.errorCount}`,
                    `时间线 ${this._profilerSnapshot.timelineSummary.totalCount} / W${this._profilerSnapshot.timelineSummary.warningCount} / E${this._profilerSnapshot.timelineSummary.errorCount}`,
                    `资源 ${this._profilerSnapshot.resourceSummary.totalCount} / CPU ${this.formatBytes(this._profilerSnapshot.resourceSummary.totalSizeBytes)} / GPU ${this.formatBytes(this._profilerSnapshot.resourceSummary.totalGpuMemoryBytes)}`
                ].join("\n")
                : "RuntimeProfilerModule 暂未生成快照。",
            "",
            "诊断区块",
            sectionLines.length > 0 ? sectionLines.join("\n") : "暂无诊断区块。"
        ].join("\n");
    }

    private buildControlSummaryLine(): string {
        const item = this.getSelectedControlItem();
        const items = this._controlSnapshot?.items ?? [];
        const visibleItems = this.getVisibleControlItems();
        if (!item) {
            return `控制项不可用：分类=${this.formatControlCategory(this._selectedControlCategory)} 过滤=${this._controlWritableOnly ? "可写" : "全部"}`;
        }

        return `选中 ${this.localizeRuntimeText(item.label)} / ${this.formatControlValue(item)} / ${item.editable ? "可编辑" : "只读"} / 可见 ${visibleItems.length}/${items.length}`;
    }

    private buildSelectedControlDetail(): string {
        const item = this.getSelectedControlItem();
        const controls = this._controlSnapshot;
        if (!item || !controls) {
            return "当前 Profiler 快照没有可用控制项。";
        }

        const items = controls.items;
        const visibleItems = this.getVisibleControlItems();
        const index = Math.max(0, visibleItems.findIndex((candidate) => candidate.key === item.key));
        const writableCount = items.filter((candidate) => candidate.editable).length;
        const categories = this.getControlCategories();
        const lines = [
            `选中 ${index + 1}/${Math.max(1, visibleItems.length)} 可见 / 总数 ${items.length} / 可写 ${writableCount}`,
            `分类：${this.formatControlCategory(this._selectedControlCategory)} / 分类数 ${Math.max(0, categories.length - 1)} / 过滤 ${this._controlWritableOnly ? "可写" : "全部"} / 搜索 ${this.getCurrentSearchText() || "-"}`,
            `步进模式：${this._controlStepMode === "fine" ? "精细" : "粗调"}`,
            "",
            `${this.localizeRuntimeText(item.label)}  (${item.key})`,
            `当前：${this.formatControlValue(item)}`,
            `默认：${this.formatControlValue(item, item.defaultValue)}`,
            `分类：${item.category ?? "-"}`,
            `类型：${item.type} / ${item.editable ? "可编辑" : "只读"}`
        ];

        if (item.type === "number" && item.editable) {
            lines.push(`步进：${this.formatControlStep(this.resolveControlStep(item), item.unit)}`);
        }
        if (item.description) {
            lines.push("", "说明", item.description);
        }
        lines.push(
            "",
            "编辑器",
            "- 类< / 类> 切换分类。",
            "- 全部 / 可写 切换控制项过滤。",
            "- 工具栏“搜索”切换标签、key 与分类搜索词。",
            "- 精细 / 粗调 切换数值步进。",
            "- 上项 / 下项 切换控制项。",
            item.type === "boolean"
                ? "- 使用关 / 开 修改布尔控制项。"
                : item.type === "number" && item.editable
                    ? "- 使用 - / + 调整数值控制项。"
                    : "- 当前控制项为只读。",
            item.editable && item.defaultValue !== undefined
                ? "- 重置恢复默认值。"
                : "- 没有默认值的控制项不可重置。"
        );
        return lines.join("\n");
    }

    private buildRenderDetail(): string {
        const snapshot = this._profilerSnapshot;
        if (!snapshot) {
            return "RuntimeProfilerModule has not captured render data yet.";
        }

        const render = snapshot.render;
        const lines = [
            "Frame",
            `FPS current ${snapshot.frame.currentFps.toFixed(0)} / average ${snapshot.frame.averageFps.toFixed(0)} / min ${snapshot.frame.minFps.toFixed(0)} / max ${snapshot.frame.maxFps.toFixed(0)}`,
            `Frame current ${snapshot.frame.currentFrameMs.toFixed(1)}ms / average ${snapshot.frame.averageFrameMs.toFixed(1)}ms / max ${snapshot.frame.maxFrameMs.toFixed(1)}ms`,
            `Slow frames ${snapshot.frame.slowFrameCount} / ${(snapshot.frame.slowFrameRatio * 100).toFixed(1)}% / threshold ${snapshot.settings.slowFrameThresholdMs}ms`,
            "",
            "Render"
        ];

        if (!render.supported) {
            lines.push("The active engine adapter does not provide render stats.");
            lines.push(...(render.notes ?? []));
            return lines.join("\n");
        }

        lines.push(
            `Draw Calls ${this.formatCount(render.drawCalls)} / Instances ${this.formatCount(render.instances)}`,
            `Triangles ${this.formatCount(render.triangles)} / Vertices ${this.formatCount(render.vertices)}`,
            `GPU Total ${this.formatBytes(this.resolveGpuMemoryTotal(render.textureMemoryBytes, render.bufferMemoryBytes))}`,
            `Texture ${this.formatBytes(render.textureMemoryBytes)} / Buffer ${this.formatBytes(render.bufferMemoryBytes)}`,
            `Renderer ${render.renderer ?? "-"} / Vendor ${render.vendor ?? "-"} / API ${String(render.gfxAPI ?? "-")}`
        );
        const timingLines = this.buildProfilerTimingCounterLines(snapshot);
        if (timingLines.length > 0) {
            lines.push("", "Profiler Timings", ...timingLines);
        }
        if (render.counters?.length) {
            lines.push("", "Profiler Counters");
            lines.push(...render.counters
                .slice(0, 16)
                .map((counter) => `- ${counter.label ?? counter.name}: ${this.formatCounterValue(counter.value, counter.unit)}${counter.source ? ` (${counter.source})` : ""}`));
        }
        if (render.notes?.length) {
            lines.push("", "Notes", ...render.notes.map((item) => `- ${item}`));
        }
        return lines.join("\n");
    }

    private buildHistoryDetail(): string {
        const snapshot = this._profilerSnapshot;
        if (!snapshot) {
            return "RuntimeProfilerModule is not available.";
        }

        const samples = snapshot.frame.samples.slice(-HISTORY_SAMPLE_COUNT);
        const slowSamples = samples.filter((sample) => sample.deltaMs >= snapshot.settings.slowFrameThresholdMs);
        const latestTrend = snapshot.trends[snapshot.trends.length - 1];
        const gpuMemory = latestTrend?.gpuMemoryBytes;
        const jsMemory = latestTrend?.jsMemoryBytes;

        return [
            `Recent ${samples.length} samples | FPS current ${snapshot.frame.currentFps.toFixed(0)} / avg ${snapshot.frame.averageFps.toFixed(0)} / min ${snapshot.frame.minFps.toFixed(0)} / max ${snapshot.frame.maxFps.toFixed(0)}`,
            `Frame ${snapshot.frame.currentFrameMs.toFixed(1)}ms / avg ${snapshot.frame.averageFrameMs.toFixed(1)}ms / max ${snapshot.frame.maxFrameMs.toFixed(1)}ms | slow ${slowSamples.length}/${samples.length}`,
            `Memory JS ${this.formatBytes(jsMemory)} / GPU ${this.formatBytes(gpuMemory)} | trends ${snapshot.trends.length} samples`
        ].join("\n");
    }

    private buildSectionDetail(section: RuntimeSection): string {
        const lines: string[] = [
            `${section.title} / ${new Date(section.capturedAt).toLocaleTimeString()}`,
            "",
            "Metrics"
        ];
        if (section.metrics?.length) {
            lines.push(...section.metrics.map((metric) => `- ${metric.label ?? metric.name}: ${String(metric.value)}${metric.unit ?? ""}`));
        } else {
            lines.push("- No metrics.");
        }

        lines.push("", "Details");
        lines.push(...this.summarizeSectionData(section.id, section.data));
        return lines.join("\n");
    }

    private buildAssetDetail(section: RuntimeSection): string {
        const lines = this.buildSectionDetail(section).split("\n");
        const snapshot = this._profilerSnapshot;
        lines.push("", "Resource Attribution");
        if (!snapshot || snapshot.resources.length === 0) {
            lines.push("- No RuntimeProfiler resource attribution records.");
            return lines.join("\n");
        }

        const summary = snapshot.resourceSummary;
        lines.push(`Records ${summary.visibleCount}/${summary.totalCount}  CPU ${this.formatBytes(summary.totalSizeBytes)}  GPU ${this.formatBytes(summary.totalGpuMemoryBytes)}  Deps ${summary.dependencyCount}`);
        if (summary.byKind.length > 0) {
            lines.push(`Kinds ${summary.byKind.map((item) => `${item.key}:${item.count}`).join(" / ")}`);
        }
        if (summary.byOwnerType.length > 0) {
            lines.push(`Owners ${summary.byOwnerType.map((item) => `${item.key}:${item.count}`).join(" / ")}`);
        }

        lines.push("", "Records");
        lines.push(...snapshot.resources.slice(0, 10).map((item, index) => {
            const owner = item.ownerType ? `${item.ownerType}:${item.ownerId ?? item.ownerName ?? "-"}` : "owner:-";
            const deps = item.dependencies?.length ?? 0;
            return `${index + 1}. ${item.kind} ${item.key} / ${owner} / CPU ${this.formatBytes(item.sizeBytes)} / GPU ${this.formatBytes(item.gpuMemoryBytes)} / deps ${deps}`;
        }));
        return lines.join("\n");
    }

    private buildResourcesReadableDetail(_panel: RuntimeProfilerInspectorPanel): string {
        const snapshot = this._profilerSnapshot;
        const lines: string[] = [
            "资源来源：看谁持有资源、占用多少内存、依赖了什么；用于排查资源释放不掉和内存增长。"
        ];
        if (!snapshot || snapshot.resources.length === 0) {
            lines.push("暂无资源来源记录。");
            return lines.join("\n");
        }

        const summary = snapshot.resourceSummary;
        lines.push(`概览 ${summary.visibleCount}/${summary.totalCount} 条 / CPU ${this.formatBytes(summary.totalSizeBytes)} / GPU ${this.formatBytes(summary.totalGpuMemoryBytes)} / 依赖 ${summary.dependencyCount}`);
        lines.push(...snapshot.resources.slice(0, 6).map((item, index) => this.formatResourceAttributionLine(item, index)));
        if (snapshot.resources.length > 6) {
            lines.push(`还有 ${snapshot.resources.length - 6} 条，使用搜索或翻页查看。`);
        }
        return lines.join("\n");
    }

    private formatResourceAttributionLine(item: RuntimeProfilerResourceAttribution, index: number): string {
        const owner = this.formatResourceOwner(item);
        const resource = `${this.localizeGraphKind(item.kind)} ${this.compactResourceKey(item.key)}`;
        const gpuMemory = item.gpuMemoryBytes ?? 0;
        const cpuMemory = item.sizeBytes ?? 0;
        const memory = gpuMemory > 0
            ? `GPU ${this.formatBytesShort(gpuMemory)}`
            : cpuMemory > 0
                ? `CPU ${this.formatBytesShort(cpuMemory)}`
                : "内存 -";
        const dependencyCount = item.dependencies?.length ?? 0;
        return `${index + 1}. ${owner} -> ${resource} / ${memory} / 依赖 ${dependencyCount}`;
    }

    private formatResourceOwner(item: RuntimeProfilerResourceAttribution): string {
        const ownerType = item.ownerType ?? "owner";
        const ownerName = item.ownerName ?? item.ownerId ?? ownerType;
        return `${this.localizeGraphKind(ownerType)} ${this.compactResourceKey(ownerName)}`;
    }

    private buildMemoryDetail(snapshot: RuntimeSnapshot): string {
        const memory = this._profilerSnapshot?.memory ?? snapshot.memory;
        const render = this._profilerSnapshot?.render ?? null;
        const textureMemory = memory.textureMemoryBytes ?? (render?.supported ? render.textureMemoryBytes : undefined);
        const bufferMemory = memory.bufferMemoryBytes ?? (render?.supported ? render.bufferMemoryBytes : undefined);
        const gpuTotal = memory.gpuMemoryBytes ?? this.resolveGpuMemoryTotal(textureMemory, bufferMemory);
        const lines: string[] = ["Runtime Memory", "JS / Process"];
        if (!memory.supported) {
            lines.push("- JS/Process: unsupported");
            lines.push("- Source: unsupported");
        } else {
            lines.push(`- Source: ${memory.source}`);
            lines.push(`- Used / Total / Free: ${this.formatBytes(memory.usedMemoryBytes)} / ${this.formatBytes(memory.totalMemoryBytes)} / ${this.formatBytes(memory.freeMemoryBytes)}`);
            if (typeof memory.usedJSHeapSize === "number") {
                lines.push(`- JS Heap Used / Total: ${this.formatBytes(memory.usedJSHeapSize)} / ${this.formatBytes(memory.totalJSHeapSize)}`);
                lines.push(`- JS Heap Limit: ${this.formatBytes(memory.jsHeapSizeLimit)}`);
            }
            if (typeof memory.heapUsed === "number") {
                lines.push(`- Process Heap Used / Total: ${this.formatBytes(memory.heapUsed)} / ${this.formatBytes(memory.heapTotal)}`);
            }
            if (typeof memory.rss === "number") {
                lines.push(`- RSS / Total Resident: ${this.formatBytes(memory.rss)}`);
            }
            if (typeof memory.external === "number") {
                lines.push(`- External: ${this.formatBytes(memory.external)}`);
            }
            if (typeof memory.arrayBuffers === "number") {
                lines.push(`- ArrayBuffers: ${this.formatBytes(memory.arrayBuffers)}`);
            }
            if (typeof memory.nativeMemoryBytes === "number" || typeof memory.managedMemoryBytes === "number") {
                lines.push(`- Native / Managed: ${this.formatBytes(memory.nativeMemoryBytes)} / ${this.formatBytes(memory.managedMemoryBytes)}`);
            }
            if (typeof memory.audioMemoryBytes === "number") {
                lines.push(`- Audio: ${this.formatBytes(memory.audioMemoryBytes)}`);
            }
        }

        lines.push("", "Cocos GPU / Render");
        if (render?.supported || memory.gpuMemoryBytes != null) {
            lines.push(`- GPU Total: ${this.formatBytes(gpuTotal)}`);
            lines.push(`- Texture: ${this.formatBytes(textureMemory)}`);
            lines.push(`- Buffer: ${this.formatBytes(bufferMemory)}`);
            lines.push(`- Render Source: ${render?.source ?? memory.source}`);
            lines.push(`- Renderer: ${render?.renderer ?? "-"} / Vendor: ${render?.vendor ?? "-"} / API: ${String(render?.gfxAPI ?? "-")}`);
        } else {
            lines.push("- GPU Total: unsupported");
            lines.push("- Texture: unsupported");
            lines.push("- Buffer: unsupported");
        }
        lines.push("", "Notes");
        lines.push("- JS Heap source: performance.memory");
        lines.push("- Process fallback: process.memoryUsage");
        lines.push("- Texture/Buffer source: cc.profiler.stats");
        lines.push("- GPU fallback: director.root.device.memoryStatus");
        if (memory.notes?.length) {
            lines.push(...memory.notes.map((note) => `- ${note}`));
        }
        return lines.join("\n");
    }

    private buildLogsDetail(): string {
        const snapshot = this._profilerSnapshot;
        if (!snapshot) {
            return "RuntimeProfilerModule has not captured logs yet.";
        }

        const summary = snapshot.logSummary;
        const selectedLogs = this.selectLogsForPanel(snapshot.logs);
        const alertLogs = snapshot.logs.filter((entry) => this.isWarningOrErrorLog(entry)).slice(0, 8);
        const lines = [
            "Log Console",
            `Mode ${this.formatLogPanelMode(this._logPanelMode)}  |  tap Logs tab to cycle`,
            `Buffer ${summary.totalCount} / Visible ${summary.visibleCount} / Debug ${summary.debugCount} / Info ${summary.infoCount} / Warn ${summary.warnCount} / Error ${summary.errorCount}`,
            ""
        ];

        if (snapshot.logs.length === 0) {
            lines.push("No runtime logs captured.");
            return lines.join("\n");
        }

        if (this._logPanelMode === "latest" && alertLogs.length > 0) {
            lines.push("Warnings / Errors");
            lines.push(...alertLogs.map((entry) => this.formatLogEntryLine(entry, 96)));
            lines.push("");
        }

        lines.push(this._logPanelMode === "latest" ? "Recent Logs" : "Filtered Logs");
        if (selectedLogs.length === 0) {
            lines.push("No logs matched current filter.");
            return lines.join("\n");
        }

        lines.push(...selectedLogs.slice(0, 24).map((entry) => this.formatLogEntryLine(entry, 112)));
        if (snapshot.timeline.length > 0) {
            lines.push("", "Timeline Events");
            lines.push(`Total ${snapshot.timelineSummary.totalCount} / Visible ${snapshot.timelineSummary.visibleCount} / W${snapshot.timelineSummary.warningCount} / E${snapshot.timelineSummary.errorCount}`);
            lines.push(...snapshot.timeline.slice(0, 8).map((event, index) => `${index + 1}. [${event.severity}] ${event.category}:${event.name} ${event.source ?? "-"} ${event.ownerType ?? ""}${event.ownerId ? `/${event.ownerId}` : ""}`));
        }
        return lines.join("\n");
    }

    private selectLogsForPanel(logs: readonly RuntimeProfilerLogEntry[]): readonly RuntimeProfilerLogEntry[] {
        switch (this._logPanelMode) {
            case "warn":
                return logs.filter((entry) => this.isWarningOrErrorLog(entry));
            case "error":
                return logs.filter((entry) => entry.level === "error");
            default:
                return logs;
        }
    }

    private isWarningOrErrorLog(entry: RuntimeProfilerLogEntry): boolean {
        return entry.level === "warn" || entry.level === "error";
    }

    private formatLogPanelMode(mode: LogPanelMode): string {
        switch (mode) {
            case "warn":
                return "告警+错误";
            case "error":
                return "错误";
            default:
                return "最新";
        }
    }

    private formatLogEntryLine(entry: RuntimeProfilerLogEntry, maxLength: number): string {
        const time = new Date(entry.timestamp).toLocaleTimeString();
        const text = this.truncateText(entry.text.replace(/\s+/g, " ").trim(), maxLength);
        return `#${entry.sequence} [${time}] [${entry.level}] ${text}`;
    }

    private buildIssuesDetail(snapshot: RuntimeSnapshot): string {
        const runtimeAlerts = this.buildRuntimeHealthAlerts(snapshot, this._profilerSnapshot);
        if (snapshot.issues.length === 0 && runtimeAlerts.length === 0) {
            return "No RuntimeDiagnosticsIssue or RuntimeHealth alert is active.";
        }

        const lines: string[] = [];
        if (runtimeAlerts.length > 0) {
            lines.push("Runtime Health");
            lines.push(...runtimeAlerts.slice(0, 8).map((alert, index) => `${index + 1}. [${alert.severity}] ${alert.source}: ${alert.message}`));
        }
        if (snapshot.issues.length > 0) {
            if (lines.length > 0) {
                lines.push("");
            }
            lines.push("RuntimeDiagnosticsIssue");
            lines.push(...snapshot.issues
                .slice(0, 8)
                .map((issue, index) => this.formatDiagnosticIssueLine(issue, index)));
        }
        return lines.join("\n");
    }

    private formatDiagnosticIssueLine(issue: RuntimeDiagnosticIssue, index: number): string {
        const head = `${index + 1}. [${issue.severity}] ${issue.source}: ${issue.message}`;
        if (issue.details == null) {
            return head;
        }

        return `${head}\n   details: ${this.truncateText(this.stringifyCompact(issue.details), 140)}`;
    }

    private buildIssueDigest(snapshot: RuntimeSnapshot, runtimeAlerts = this.buildRuntimeHealthAlerts(snapshot, this._profilerSnapshot)): string {
        if (snapshot.issues.length === 0 && runtimeAlerts.length === 0) {
            return "问题摘要：暂无活跃问题。";
        }

        const digestItems = [
            ...runtimeAlerts.slice(0, 2).map((alert) => `[${this.formatSeverity(alert.severity)}] ${this.localizeRuntimeText(alert.source)}`),
            ...snapshot.issues.slice(0, 2).map((issue) => `[${this.formatSeverity(issue.severity)}] ${this.localizeRuntimeText(issue.source)}`)
        ].slice(0, 3);
        return `问题摘要：${digestItems.join("  /  ")}`;
    }

    private summarizeSectionData(sectionId: string, data: unknown): string[] {
        const record = this.asRecord(data);
        if (record && record.initialized === false) {
            return [`Module not initialized: ${String(record.moduleName ?? sectionId)}`];
        }

        switch (sectionId) {
            case "framework":
                return this.summarizeFrameworkData(record);
            case "asset":
                return this.summarizeAssetData(record);
            case "ui":
                return this.summarizeUIData(record);
            case "procedure":
                return this.summarizeProcedureData(record);
            case "entity":
                return this.summarizeEntityData(record);
            case "network":
                return this.summarizeNetworkData(record);
            case "objectPool":
                return this.summarizeObjectPoolData(record);
            default:
                return [this.stringifyCompact(data)];
        }
    }

    private summarizeFrameworkData(record: Record<string, unknown> | null): string[] {
        const modules = Array.isArray(record?.modules) ? record.modules : [];
        if (modules.length === 0) {
            return ["No framework modules."];
        }

        return modules
            .slice(0, 10)
            .map((item) => {
                const moduleInfo = this.asRecord(item);
                return `${String(moduleInfo?.order ?? "?")}. ${String(moduleInfo?.name ?? "unknown")}  priority=${String(moduleInfo?.priority ?? "?")}`;
            });
    }

    private summarizeAssetData(record: Record<string, unknown> | null): string[] {
        const summary = this.asRecord(record?.summary);
        const blockedBundles = Array.isArray(record?.unloadBlockedBundleNames) ? record.unloadBlockedBundleNames : [];
        const assetGraph = Array.isArray(record?.assetGraph) ? record.assetGraph : [];
        const bundleGraph = Array.isArray(record?.bundleGraph) ? record.bundleGraph : [];
        const scopeInfos = Array.isArray(record?.scopeInfos) ? record.scopeInfos : [];
        const lines = [
            `Assets: total ${String(summary?.assetCount ?? 0)} active ${String(summary?.activeAssetCount ?? 0)} retained ${String(summary?.retainedAssetCount ?? 0)} idle ${String(summary?.idleAssetCount ?? 0)}`,
            `Bundles: total ${String(summary?.bundleCount ?? 0)} loaded ${String(summary?.loadedBundleCount ?? 0)} unloadable ${String(summary?.unloadableBundleCount ?? 0)} blocked ${blockedBundles.length}`,
            `Scope: ${scopeInfos.length}  backend idle: ${String(summary?.backendRetainedIdleAssetCount ?? 0)}`
        ];
        if (blockedBundles.length > 0) {
            lines.push(`Blocked bundles: ${blockedBundles.slice(0, 4).map(String).join(" / ")}`);
        }
        lines.push("", "Top Assets");
        lines.push(...assetGraph.slice(0, 6).map((item, index) => {
            const asset = this.asRecord(item);
            return `${index + 1}. ${String(asset?.assetName ?? asset?.assetKey ?? "unknown")}  ${String(asset?.state ?? "-")}  ref=${String(asset?.refCount ?? 0)}  scope=${this.arrayLength(asset?.ownerScopeIds)}`;
        }));
        if (assetGraph.length === 0) {
            lines.push("- No asset records.");
        }
        lines.push("", "Bundles");
        lines.push(...bundleGraph.slice(0, 4).map((item, index) => {
            const bundle = this.asRecord(item);
            return `${index + 1}. ${String(bundle?.bundleName ?? "unknown")}  ref=${String(bundle?.refCount ?? 0)}  active=${this.arrayLength(bundle?.activeAssetKeys)}  unloadable=${String(bundle?.isUnloadable ?? false)}`;
        }));
        if (bundleGraph.length === 0) {
            lines.push("- No bundle records.");
        }
        lines.push("", "Scopes");
        lines.push(...scopeInfos.slice(0, 4).map((item, index) => {
            const scope = this.asRecord(item);
            return `${index + 1}. ${String(scope?.name ?? scope?.id ?? "scope")}  disposed=${String(scope?.isDisposed ?? false)}  assets=${this.arrayLength(scope?.assetKeys)}`;
        }));
        if (scopeInfos.length === 0) {
            lines.push("- No asset scopes.");
        }
        return lines;
    }

    private summarizeUIData(record: Record<string, unknown> | null): string[] {
        const groups = Array.isArray(record?.groups) ? record.groups : [];
        const ctrls = Array.isArray(record?.loadedUICtrls) ? record.loadedUICtrls : [];
        const loadingIds = Array.isArray(record?.loadingUIIds) ? record.loadingUIIds : [];
        const releaseOnLoadIds = Array.isArray(record?.releaseOnLoadUIIds) ? record.releaseOnLoadUIIds : [];
        const lines = [
            `UI: groups ${String(record?.uiGroupCount ?? groups.length)} opened ${String(record?.loadedUICtrlCount ?? ctrls.length)} loading ${loadingIds.length} releaseOnLoad ${releaseOnLoadIds.length}`,
            `Freeze backend: ${String(record?.freezeBackendReady ?? false)}`,
            "",
            "Groups"
        ];
        lines.push(...groups.slice(0, 8).map((item, index) => {
            const group = this.asRecord(item);
            return `${index + 1}. ${String(group?.name ?? "Group")} depth=${String(group?.depth ?? "?")} count=${String(group?.uiCtrlCount ?? "?")} top=${String(group?.currentAssetName ?? "-")}`;
        }));
        if (groups.length === 0) {
            lines.push("- No UI groups.");
        }
        lines.push("", "Opened UI");
        lines.push(...ctrls.slice(0, 10).map((item, index) => {
            const ctrl = this.asRecord(item);
            const flags = [
                this.truthy(ctrl?.covered) ? "covered" : "",
                this.truthy(ctrl?.paused) ? "paused" : "",
                this.truthy(ctrl?.coveredByModal) ? "modal" : "",
                this.truthy(ctrl?.heavyEffectsSuspended) ? "heavy-off" : ""
            ].filter(Boolean).join(",");
            return `${index + 1}. #${String(ctrl?.uiId ?? "?")} ${String(ctrl?.assetName ?? "unknown")} @${String(ctrl?.groupName ?? "?")} d=${String(ctrl?.depthInGroup ?? "?")}${flags ? ` [${flags}]` : ""}`;
        }));
        if (ctrls.length === 0) {
            lines.push("- No opened UI.");
        }
        if (loadingIds.length > 0) {
            lines.push("", `Loading: ${loadingIds.slice(0, 8).map(String).join(" / ")}`);
        }
        return lines;
    }

    private summarizeProcedureData(record: Record<string, unknown> | null): string[] {
        const procedures = Array.isArray(record?.procedures) ? record.procedures : [];
        const lines = [
            `Procedure: initialized=${String(record?.initialized ?? false)} running=${String(record?.running ?? false)} count=${String(record?.procedureCount ?? procedures.length)}`,
            `Current: ${String(record?.currentProcedureName ?? "-")}  stay=${this.formatSeconds(Number(record?.currentProcedureStayTime ?? 0))}`,
            "",
            "Registered"
        ];
        lines.push(...procedures.slice(0, 12).map((item, index) => {
            const procedure = this.asRecord(item);
            const prefix = this.truthy(procedure?.current) ? "*" : " ";
            return `${prefix} ${index + 1}. ${String(procedure?.name ?? "unknown")}`;
        }));
        if (procedures.length === 0) {
            lines.push("- No procedures. initialize() may not have run yet.");
        }
        return lines;
    }

    private summarizeEntityData(record: Record<string, unknown> | null): string[] {
        const groups = Array.isArray(record?.groups) ? record.groups : [];
        const entities = Array.isArray(record?.entities) ? record.entities : [];
        const loadingIds = Array.isArray(record?.loadingEntityIds) ? record.loadingEntityIds : [];
        const lines = [
            `Entity: groups ${String(record?.entityGroupCount ?? groups.length)} loaded ${String(record?.entityCount ?? entities.length)} loading ${loadingIds.length}`,
            "",
            "Groups"
        ];
        lines.push(...groups.slice(0, 6).map((item, index) => {
            const group = this.asRecord(item);
            return `${index + 1}. ${String(group?.name ?? "Group")} count=${String(group?.entityCount ?? 0)} cap=${String(group?.instanceCapacity ?? "-")} expire=${String(group?.instanceExpireTime ?? "-")}s`;
        }));
        if (groups.length === 0) {
            lines.push("- No entity groups.");
        }
        lines.push("", "Entities");
        lines.push(...entities.slice(0, 10).map((item, index) => {
            const entity = this.asRecord(item);
            return `${index + 1}. #${String(entity?.entityId ?? "?")} ${String(entity?.assetName ?? "unknown")} @${String(entity?.groupName ?? "?")} status=${String(entity?.status ?? "-")} child=${this.arrayLength(entity?.childEntityIds)}`;
        }));
        if (entities.length === 0) {
            lines.push("- No entities.");
        }
        if (loadingIds.length > 0) {
            lines.push("", `Loading: ${loadingIds.slice(0, 8).map(String).join(" / ")}`);
        }
        return lines;
    }

    private summarizeNetworkData(record: Record<string, unknown> | null): string[] {
        const channels = Array.isArray(record?.channels) ? record.channels : [];
        const pendingReconnects = Array.isArray(record?.pendingReconnects) ? record.pendingReconnects : [];
        const lines = [
            `Network: channels ${String(record?.channelCount ?? channels.length)} pendingReconnect ${String(record?.pendingReconnectCount ?? pendingReconnects.length)} reconnect=${String(record?.reconnectPolicyEnabled ?? false)}`,
            "",
            "Channels"
        ];
        lines.push(...channels.slice(0, 8).map((item, index) => {
            const channel = this.asRecord(item);
            return `${index + 1}. #${String(channel?.channelId ?? "?")} ${String(channel?.state ?? "-")} active=${String(channel?.active ?? false)} connected=${String(channel?.isConnected ?? false)} send=${String(channel?.sendMsgCount ?? 0)} recv=${String(channel?.receiveMsgCount ?? 0)} pending=${String(channel?.pendingSendMsgCount ?? 0)}`;
        }));
        if (channels.length === 0) {
            lines.push("- No network channels.");
        }
        if (pendingReconnects.length > 0) {
            lines.push("", "Reconnect");
            lines.push(...pendingReconnects.slice(0, 4).map((item, index) => {
                const reconnect = this.asRecord(item);
                return `${index + 1}. #${String(reconnect?.channelId ?? "?")} attempt=${String(reconnect?.attempt ?? 0)} wait=${this.formatSeconds(Number(reconnect?.remainingDelaySeconds ?? 0))}`;
            }));
        }
        return lines;
    }

    private summarizeObjectPoolData(record: Record<string, unknown> | null): string[] {
        const pools = Array.isArray(record?.pools) ? record.pools : [];
        const lines = [
            `ObjectPool: pools ${String(record?.poolCount ?? pools.length)} objects ${String(record?.objectCount ?? 0)} releasable ${String(record?.canReleaseObjectCount ?? 0)}`,
            "",
            "Pools"
        ];
        lines.push(...pools.slice(0, 12).map((item, index) => {
            const pool = this.asRecord(item);
            return `${index + 1}. ${String(pool?.name ?? pool?.fullName ?? "pool")} type=${String(pool?.objectTypeName ?? "-")} count=${String(pool?.count ?? 0)} free=${String(pool?.canReleaseCount ?? 0)} cap=${String(pool?.capacity ?? "-")} prio=${String(pool?.priority ?? "-")}`;
        }));
        if (pools.length === 0) {
            lines.push("- No object pools.");
        }
        return lines;
    }

    private formatMetricsInline(section: RuntimeSection): string {
        if (!section.metrics?.length) {
            return "no metrics";
        }

        return section.metrics
            .slice(0, 3)
            .map((metric) => `${metric.label ?? metric.name}=${String(metric.value)}`)
            .join(", ");
    }

    private formatMemorySummary(snapshot: RuntimeSnapshot): string {
        if (!snapshot.memory.supported) {
            return "unsupported";
        }

        const used = snapshot.memory.usedMemoryBytes ?? snapshot.memory.usedJSHeapSize ?? snapshot.memory.heapUsed ?? snapshot.memory.rss;
        return used == null ? snapshot.memory.source : `${snapshot.memory.source} ${this.formatBytes(used)}`;
    }

    private formatRenderSummary(snapshot: RuntimeProfilerSnapshot): string {
        const render = snapshot.render;
        if (!render.supported) {
            return "不支持";
        }

        return `DC ${this.formatCount(render.drawCalls)} / 三角 ${this.formatCount(render.triangles)} / 顶点 ${this.formatCount(render.vertices)} / GPU ${this.formatBytes(this.resolveGpuMemoryTotal(render.textureMemoryBytes, render.bufferMemoryBytes))}`;
    }

    private resolveGpuMemoryTotal(textureMemoryBytes?: number, bufferMemoryBytes?: number): number | undefined {
        if (typeof textureMemoryBytes !== "number" && typeof bufferMemoryBytes !== "number") {
            return undefined;
        }

        return (textureMemoryBytes ?? 0) + (bufferMemoryBytes ?? 0);
    }

    private formatProfilerMemorySummary(snapshot: RuntimeProfilerSnapshot): string {
        if (!snapshot.memory.supported) {
            return "不支持";
        }

        const used = snapshot.memory.usedJSHeapSize ?? snapshot.memory.heapUsed ?? snapshot.memory.rss;
        return used == null ? snapshot.memory.source : `${snapshot.memory.source} ${this.formatBytes(used)}`;
    }

    private formatDuration(milliseconds: number): string {
        const seconds = Math.floor(milliseconds / 1000);
        const minutes = Math.floor(seconds / 60);
        const remainSeconds = seconds % 60;
        return minutes > 0 ? `${minutes}m${remainSeconds}s` : `${remainSeconds}s`;
    }

    private formatBytes(value?: number): string {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            return "-";
        }

        if (value >= 1024 * 1024) {
            return `${(value / 1024 / 1024).toFixed(1)} MB`;
        }

        if (value >= 1024) {
            return `${(value / 1024).toFixed(1)} KB`;
        }

        return `${value} B`;
    }

    private formatBytesShort(value?: number): string {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            return "-";
        }

        if (value >= 1024 * 1024 * 1024) {
            return `${(value / 1024 / 1024 / 1024).toFixed(1)}G`;
        }
        if (value >= 1024 * 1024) {
            return `${(value / 1024 / 1024).toFixed(value >= 100 * 1024 * 1024 ? 0 : 1)}M`;
        }
        if (value >= 1024) {
            return `${(value / 1024).toFixed(0)}K`;
        }
        return `${Math.round(value)}B`;
    }

    private bytesToMegabytes(value?: number): number {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            return 0;
        }

        return value / 1024 / 1024;
    }

    private formatCount(value?: number): string {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            return "-";
        }

        if (value >= 1000000) {
            return `${(value / 1000000).toFixed(2)}m`;
        }

        if (value >= 1000) {
            return `${(value / 1000).toFixed(1)}k`;
        }

        return String(Math.round(value));
    }

    private formatCounterValue(value: number | string | boolean | null, unit?: string): string {
        if (typeof value === "number") {
            const text = Math.abs(value) >= 100 ? value.toFixed(0) : value.toFixed(2).replace(/\.?0+$/, "");
            if (!unit || unit === "count") {
                return text;
            }
            return `${text} ${unit}`;
        }

        if (typeof value === "boolean") {
            return value ? "开" : "关";
        }

        return value == null ? "-" : value;
    }

    private formatSeverity(severity: string): string {
        switch (severity) {
            case "error":
                return "错误";
            case "warning":
            case "warn":
                return "告警";
            case "ok":
                return "正常";
            default:
                return severity;
        }
    }

    private formatControlCategory(category: string | null | undefined): string {
        if (!category || category === "all") {
            return "全部";
        }
        return this.localizeRuntimeText(category);
    }

    private localizeRuntimeText(value: string): string {
        const replacements: readonly [RegExp, string][] = [
            [/\bRuntime Diagnostics Panel\b/g, "运行诊断面板"],
            [/\bRuntimeProfilerModule\b/g, "RuntimeProfilerModule"],
            [/\bRuntimeDiagnosticsIssue\b/g, "RuntimeDiagnosticsIssue"],
            [/\bMonitor Enabled\b/g, "监控开关"],
            [/\bSampling Interval\b/g, "采样间隔"],
            [/\bPanel Refresh\b/g, "面板刷新"],
            [/\bTrend Warmup Window\b/g, "趋势预热窗口"],
            [/\bMax Panel Lines\b/g, "面板行数上限"],
            [/\bMax Log Lines\b/g, "日志行数上限"],
            [/\bCapture Log Payloads\b/g, "采集日志载荷"],
            [/\bRedact Log Text\b/g, "日志脱敏"],
            [/\bRule Thresholds\b/g, "规则阈值"],
            [/\bWarn Sustained Memory Growth\b/g, "持续内存增长告警"],
            [/\bError Sustained Memory Growth\b/g, "持续内存增长错误"],
            [/\bOverview\b/g, "总览"],
            [/\bIncidents\b/g, "根因分析"],
            [/\bIncident\b/g, "根因"],
            [/\bControls\b/g, "控制"],
            [/\bProfiler Self\b/g, "自监控"],
            [/\bProfiler\b/g, "自监控"],
            [/\bRules\b/g, "规则"],
            [/\bRule Results\b/g, "规则结果"],
            [/\bPerformance Overview\b/g, "性能总览"],
            [/\bPerformance\b/g, "性能"],
            [/\bRender\b/g, "渲染"],
            [/\bHistory\b/g, "曲线"],
            [/\bMemory\b/g, "内存"],
            [/\bResources\b/g, "资源"],
            [/\bResource Attribution\b/g, "资源来源"],
            [/\bResource Dependency Graph\b/g, "资源来源图"],
            [/\bResource\b/g, "资源"],
            [/\bDependency\b/g, "依赖"],
            [/\bTimeline\b/g, "时间线"],
            [/\bLogs\b/g, "日志"],
            [/\bLog Console\b/g, "日志控制台"],
            [/\bFramework Modules\b/g, "框架模块"],
            [/\bFramework\b/g, "框架"],
            [/\bAssets\b/g, "资产"],
            [/\bEntity\b/g, "实体"],
            [/\bFlow\b/g, "流程"],
            [/\bNetwork\b/g, "网络"],
            [/\bObjectPool\b/g, "对象池"],
            [/\bPool\b/g, "对象池"],
            [/\bIssue digest\b/g, "问题摘要"],
            [/\bIssues\b/g, "问题"],
            [/\bIssue\b/g, "问题"],
            [/\bTitle\b/g, "标题"],
            [/\bSummary\b/g, "摘要"],
            [/\bEvidence\b/g, "证据"],
            [/\bActions\b/g, "建议"],
            [/\bPanels\b/g, "面板"],
            [/\bRule:/g, "规则:"],
            [/\bSeverity\b/g, "级别"],
            [/\bAlerts\b/g, "告警"],
            [/\bHealth\b/g, "健康"],
            [/\bSnapshot capture\b/g, "快照采集"],
            [/\bBundle build\b/g, "诊断包构建"],
            [/\bBundle dispatch\b/g, "诊断包分发"],
            [/\bFrame recorded\b/g, "帧记录"],
            [/\bSkipped writes\b/g, "跳过写入"],
            [/\bLast policy reason\b/g, "最后策略原因"],
            [/\bself\b/g, "自身"],
            [/\blast\b/g, "最近"],
            [/\bcount\b/g, "次数"],
            [/\bthreshold\b/g, "阈值"],
            [/\bratio\b/g, "占比"],
            [/\bcapture\b/g, "采集"],
            [/\bbundle\b/g, "诊断包"],
            [/\bdispatch\b/g, "分发"],
            [/\brecorded\b/g, "已记录"],
            [/\bthrottled\b/g, "节流"],
            [/\bpolicy-skipped\b/g, "策略跳过"],
            [/\blogs\b/g, "日志"],
            [/\btimeline\b/g, "时间线"],
            [/\bresources\b/g, "资源"],
            [/\bdispatches\b/g, "分发"],
            [/\bMetrics\b/g, "指标"],
            [/\bTimings\b/g, "耗时"],
            [/\bCounters\b/g, "计数器"],
            [/\bCounter\b/g, "计数器"],
            [/\bDetails\b/g, "详情"],
            [/\bNotes\b/g, "备注"],
            [/\bVisuals\b/g, "可视化"],
            [/\bRecords\b/g, "记录"],
            [/\bOwners\b/g, "归属"],
            [/\bOwner\b/g, "使用方"],
            [/\bKinds\b/g, "类型"],
            [/\bDraw Calls\b/g, "绘制调用"],
            [/\bInstances\b/g, "实例"],
            [/\bTriangles\b/g, "三角形"],
            [/\bVertices\b/g, "顶点"],
            [/\bMemory Breakdown\b/g, "内存分解"],
            [/\bMemory Used \/ GPU\b/g, "内存已用 / GPU"],
            [/\bGPU Total\b/g, "GPU 总量"],
            [/\bJS \/ Process\b/g, "JS/进程"],
            [/\bUsed\b/g, "已用"],
            [/\bTexture\b/g, "贴图"],
            [/\bBuffer\b/g, "缓冲"],
            [/\bRenderer\b/g, "渲染器"],
            [/\bVendor\b/g, "厂商"],
            [/\bSource\b/g, "来源"],
            [/\bUsed \/ Total \/ Free\b/g, "已用 / 总量 / 空闲"],
            [/\bRecent Logs\b/g, "最近日志"],
            [/\bFiltered Logs\b/g, "过滤日志"],
            [/\bWarnings \/ Errors\b/g, "告警 / 错误"],
            [/\bMode\b/g, "模式"],
            [/\bBuffer\b/g, "缓冲"],
            [/\bVisible\b/g, "可见"],
            [/\bSelected\b/g, "选中"],
            [/\bCurrent\b/g, "当前"],
            [/\bDefault\b/g, "默认"],
            [/\bType\b/g, "类型"],
            [/\bCategory\b/g, "分类"],
            [/\bDescription\b/g, "说明"],
            [/\bEditor\b/g, "编辑器"],
            [/\bSample\b/g, "采样"],
            [/\bUptime\b/g, "运行"],
            [/\bFrame\b/g, "帧"],
            [/\bRecent\b/g, "最近"],
            [/\bcurrent\b/g, "当前"],
            [/\baverage\b/g, "平均"],
            [/\bavg\b/g, "平均"],
            [/\bmin\b/g, "最低"],
            [/\bmax\b/g, "最高"],
            [/\bslow\b/g, "慢帧"],
            [/\bsamples\b/g, "样本"],
            [/\btrends\b/g, "趋势"],
            [/\bwarning\b/g, "告警"],
            [/\bwarn\b/g, "告警"],
            [/\berror\b/g, "错误"],
            [/\bunsupported\b/g, "不支持"],
            [/\breadonly\b/g, "只读"],
            [/\beditable\b/g, "可编辑"],
            [/\bwritable\b/g, "可写"],
            [/\ball\b/g, "全部"]
        ];

        let text = value;
        for (const [pattern, replacement] of replacements) {
            text = text.replace(pattern, replacement);
        }
        return text;
    }

    private formatPanelValue(value: number | string | boolean | null, unit?: string): string {
        if (typeof value === "number") {
            if (unit === "bytes") {
                return this.formatBytes(value);
            }
            if (unit === "ratio") {
                return `${(value * 100).toFixed(1)}%`;
            }
            return this.formatCounterValue(value, unit);
        }

        return this.formatCounterValue(value, unit);
    }

    private buildProfilerTimingCounterLines(snapshot: RuntimeProfilerSnapshot): string[] {
        const lines: string[] = [];
        for (const counterName of ["frame", "game", "logic", "render", "physics"]) {
            const counter = RuntimeProfilerModule.findRenderCounter(snapshot, counterName);
            if (!counter) {
                continue;
            }

            lines.push(`- ${counter.label ?? counter.name}: ${this.formatCounterValue(counter.value, counter.unit)}`);
        }
        return lines;
    }

    private formatSeconds(value: number): string {
        if (!Number.isFinite(value)) {
            return "-";
        }

        return `${value.toFixed(value >= 10 ? 0 : 1)}s`;
    }

    private arrayLength(value: unknown): number {
        return Array.isArray(value) ? value.length : 0;
    }

    private truthy(value: unknown): boolean {
        return value === true;
    }

    private buildRuntimeHealthAlerts(snapshot: RuntimeSnapshot, profiler: RuntimeProfilerSnapshot | null): RuntimeHealthAlert[] {
        const alerts: RuntimeHealthAlert[] = profiler?.health.alerts.map((alert) => ({
            message: alert.message,
            severity: alert.severity,
            source: alert.source
        })) ?? [];
        alerts.push(...(this._inspectorSnapshot?.ruleResults
            .filter((result) => result.severity !== "ok")
            .slice(0, 6)
            .map((result): RuntimeHealthAlert => ({
                message: result.message,
                severity: result.severity === "error" ? "error" : "warning",
                source: `Rule:${result.scope}`
            })) ?? []));
        if (snapshot.issues.length > 0) {
            alerts.push({
                severity: snapshot.issues.some((issue) => issue.severity === "error") ? "error" : "warning",
                source: "Diagnostics",
                message: `RuntimeDiagnosticsIssue count=${snapshot.issues.length}. See the diagnostics list below.`
            });
        }

        return alerts;
    }

    private resolveHealthColor(alerts: readonly RuntimeHealthAlert[], hasDiagnosticsIssues: boolean): Color {
        if (alerts.some((alert) => alert.severity === "error")) {
            return new Color(255, 154, 140, 255);
        }
        if (hasDiagnosticsIssues || alerts.some((alert) => alert.severity === "warning")) {
            return new Color(255, 199, 116, 255);
        }
        return new Color(154, 177, 207, 255);
    }

    private refreshNavigationVisuals(): void {
        for (const [topicId, buttonNode] of this._topicButtonNodes) {
            const selected = topicId === this._selectedTopicId;
            const height = buttonNode.getComponent(UITransform)?.contentSize.height ?? NAV_BUTTON_HEIGHT;
            const graphics = buttonNode.getComponent(Graphics) ?? buttonNode.addComponent(Graphics);
            graphics.clear();
            graphics.fillColor = selected ? new Color(30, 55, 91, 255) : new Color(10, 23, 41, 235);
            graphics.roundRect(-NAV_BUTTON_WIDTH / 2, -height / 2, NAV_BUTTON_WIDTH, height, 6);
            graphics.fill();
            if (selected) {
                graphics.fillColor = new Color(244, 183, 77, 255);
                graphics.roundRect(-NAV_BUTTON_WIDTH / 2 + 5, -height / 2 + 4, 4, Math.max(5, height - 8), 2);
                graphics.fill();
                graphics.lineWidth = 1;
                graphics.strokeColor = new Color(72, 132, 205, 230);
                graphics.roundRect(-NAV_BUTTON_WIDTH / 2, -height / 2, NAV_BUTTON_WIDTH, height, 6);
                graphics.stroke();
            }

            const label = buttonNode.getChildByName("Label")?.getComponent(Label) ?? null;
            if (label) {
                label.color = selected ? new Color(255, 238, 196, 255) : new Color(179, 198, 224, 255);
                label.isBold = selected;
            }
        }
    }

    private refreshToolbarVisuals(): void {
        const visibleActions = TOOLBAR_ACTIONS.filter((action) => this.resolveToolbarState(action).visible);
        const totalWidth = visibleActions.length * TOOLBAR_BUTTON_WIDTH + Math.max(0, visibleActions.length - 1) * TOOLBAR_BUTTON_GAP;
        const rightX = DETAIL_WIDTH / 2 - 24;
        for (const [action, buttonNode] of this._toolbarButtonNodes) {
            const state = this.resolveToolbarState(action);
            buttonNode.active = state.visible;
            if (!state.visible) {
                continue;
            }

            const visibleIndex = Math.max(0, visibleActions.indexOf(action));
            buttonNode.setPosition(
                rightX - totalWidth + TOOLBAR_BUTTON_WIDTH / 2 + visibleIndex * (TOOLBAR_BUTTON_WIDTH + TOOLBAR_BUTTON_GAP),
                0,
                0
            );

            const graphics = buttonNode.getComponent(Graphics) ?? buttonNode.addComponent(Graphics);
            graphics.clear();
            graphics.fillColor = state.accent
                ? new Color(55, 74, 101, 250)
                : state.enabled
                    ? new Color(14, 31, 52, 245)
                    : new Color(12, 20, 34, 220);
            graphics.roundRect(-TOOLBAR_BUTTON_WIDTH / 2, -TOOLBAR_BUTTON_HEIGHT / 2, TOOLBAR_BUTTON_WIDTH, TOOLBAR_BUTTON_HEIGHT, 7);
            graphics.fill();
            graphics.lineWidth = 1.2;
            graphics.strokeColor = state.accent
                ? new Color(244, 183, 77, 255)
                : state.enabled
                    ? new Color(49, 92, 150, 255)
                    : new Color(54, 74, 104, 255);
            graphics.roundRect(-TOOLBAR_BUTTON_WIDTH / 2, -TOOLBAR_BUTTON_HEIGHT / 2, TOOLBAR_BUTTON_WIDTH, TOOLBAR_BUTTON_HEIGHT, 7);
            graphics.stroke();

            const label = buttonNode.getChildByName('Label')?.getComponent(Label) ?? null;
            if (label) {
                label.string = state.label;
                label.color = state.accent
                    ? new Color(255, 238, 196, 255)
                    : state.enabled
                        ? new Color(222, 235, 250, 255)
                        : new Color(142, 160, 188, 255);
                label.isBold = state.accent;
            }
        }
    }

    private resolveToolbarState(action: ToolbarAction): { label: string; accent: boolean; enabled: boolean; visible: boolean } {
        switch (action) {
            case 'primary':
            case 'secondary': {
                const panelAction = this.resolveContextualToolbarAction(action);
                return {
                    accent: true,
                    enabled: panelAction?.enabled !== false,
                    label: panelAction ? this.resolvePanelActionLabel(panelAction) : '',
                    visible: panelAction != null
                };
            }
            case 'filter':
                return {
                    accent: false,
                    enabled: true,
                    label: this._detailFilterMode === 'all' ? '全部' : this._detailFilterMode === 'warn' ? '告警' : '错误',
                    visible: true
                };
            case 'search': {
                const text = this.getCurrentSearchText();
                return {
                    accent: false,
                    enabled: true,
                    label: text ? '搜索*' : '搜索',
                    visible: true
                };
            }
            case 'pagePrev':
                return { accent: false, enabled: true, label: '上翻', visible: true };
            case 'pageNext':
                return { accent: false, enabled: true, label: '下翻', visible: true };
            default:
                return { accent: false, enabled: false, label: '', visible: false };
        }
    }

    private resolvePanelActionLabel(action: RuntimeProfilerPanelAction): string {
        switch (action.kind) {
            case 'toggle':
                return action.value === true ? '开启' : '关闭';
            case 'remoteUpload':
                return action.value === true ? '上报开' : '上报关';
            case 'dispatchBundle':
                return '发送包';
            case 'copyBundle':
                return '诊断包';
            case 'clearLogs':
                return '清空';
            case 'copyReport':
                return '复制';
            default:
                return this.truncateText(action.label, 4);
        }
    }
    private syncHistoryGraphs(snapshot: RuntimeProfilerSnapshot | null): void {
        const visible = this._selectedTopicId === HISTORY_TOPIC_ID && snapshot != null;
        this.setHistoryGraphsVisible(visible);
        if (!visible || !snapshot) {
            this.clearHistoryGraph(this._historyFpsGraphNode);
            this.clearHistoryGraph(this._historyFrameGraphNode);
            this.clearHistoryGraph(this._historyMemoryGraphNode);
            return;
        }

        const samples = snapshot.frame.samples.slice(-HISTORY_SAMPLE_COUNT);
        const memorySamples = snapshot.trends.slice(-HISTORY_SAMPLE_COUNT);
        const memoryValues = memorySamples
            .map((sample) => this.bytesToMegabytes((sample.jsMemoryBytes ?? 0) + (sample.gpuMemoryBytes ?? 0)))
            .filter((value) => Number.isFinite(value) && value > 0);
        this.drawHistoryGraph(
            this._historyFpsGraphNode,
            samples.map((sample) => sample.fps),
            0,
            60,
            "fps",
            snapshot.settings.slowFrameThresholdMs
        );
        this.drawHistoryGraph(
            this._historyFrameGraphNode,
            samples.map((sample) => sample.deltaMs),
            0,
            Math.max(snapshot.settings.slowFrameThresholdMs, snapshot.frame.maxFrameMs, 20),
            "frame",
            snapshot.settings.slowFrameThresholdMs
        );
        this.drawHistoryGraph(
            this._historyMemoryGraphNode,
            memoryValues,
            0,
            Math.max(1, ...memoryValues) * 1.1,
            "memory",
            snapshot.settings.slowFrameThresholdMs
        );
    }

    private syncInspectorVisuals(): void {
        if (this._selectedTopicId === "controls") {
            if (!this._inspectorVisualNode) {
                return;
            }
            this._inspectorVisualNode.active = true;
            this.drawControlEditorVisual(this._inspectorVisualNode);
            return;
        }

        const visual = this.getSelectedInspectorVisual();
        if (!visual || this._selectedTopicId === HISTORY_TOPIC_ID) {
            this.clearInspectorVisual();
            return;
        }

        if (!this._inspectorVisualNode) {
            return;
        }

        this._inspectorVisualNode.active = true;
        this.setControlEditorVisible(false);
        switch (visual.kind) {
            case "resourceGraph":
                this.drawResourceGraphVisual(this._inspectorVisualNode, visual);
                break;
            case "sparkline":
            case "barChart":
                this.drawInspectorChartVisual(this._inspectorVisualNode, visual);
                break;
            case "logList":
            case "table":
                this.clearInspectorVisual();
                break;
            default:
                this.clearInspectorVisual();
                break;
        }
    }

    private clearInspectorVisual(): void {
        if (this._inspectorVisualNode) {
            this._inspectorVisualNode.active = false;
            this._inspectorVisualNode.getComponent(Graphics)?.clear();
        }
        this.clearInspectorVisualLabels();
        this.setControlEditorVisible(false);
    }

    private getSelectedInspectorVisual(): RuntimeProfilerInspectorVisual | null {
        if (this._selectedTopicId === HISTORY_TOPIC_ID) {
            return null;
        }
        const panel = this.findInspectorPanel(this._selectedTopicId);
        const visuals = panel?.visuals ?? [];
        return visuals.find((visual) => visual.kind === "resourceGraph")
            ?? visuals.find((visual) => visual.kind === "sparkline" || visual.kind === "barChart")
            ?? null;
    }

    private selectedTopicUsesVisualArea(): boolean {
        return this._selectedTopicId === "controls" || this.getSelectedInspectorVisual() != null;
    }

    private drawInspectorChartVisual(graphNode: Node, visual: RuntimeProfilerInspectorVisual): void {
        const graphics = this.prepareInspectorVisualCanvas(graphNode);
        const series = visual.series?.filter((item) => item.points.length > 0).slice(0, 4) ?? [];
        if (series.length === 0) {
            this.drawInspectorVisualEmpty(graphics, "暂无图表数据");
            return;
        }
        this.updateInspectorVisualLabels(graphNode, visual.title ?? "", this.resolveVisualLegendText(visual, series.map((item) => item.label)));

        const graphWidth = HISTORY_GRAPH_WIDTH - 26;
        const graphHeight = INSPECTOR_VISUAL_HEIGHT - 42;
        const left = -HISTORY_GRAPH_WIDTH / 2 + 13;
        const bottom = -INSPECTOR_VISUAL_HEIGHT / 2 + 12;
        const values: number[] = [];
        for (const item of series) {
            values.push(item.maxValue ?? 0);
            for (const point of item.points) {
                values.push(point.value);
            }
        }
        const maxValue = Math.max(1, ...values);
        series.forEach((item, seriesIndex) => {
            const barGap = series.length > 1 ? 1 : 2;
            const pointCount = Math.max(1, item.points.length);
            const slotWidth = graphWidth / pointCount;
            const barWidth = Math.max(2, slotWidth / series.length - barGap);
            item.points.forEach((point, index) => {
                const normalized = this.clampNumber(point.value / maxValue, 0.03, 1);
                const barHeight = Math.max(2, graphHeight * normalized);
                graphics.fillColor = this.resolveInspectorPointColor(point.severity, seriesIndex);
                graphics.roundRect(left + index * slotWidth + seriesIndex * (barWidth + barGap), bottom, barWidth, barHeight, 1.5);
                graphics.fill();
            });
        });
    }

    private drawResourceGraphVisual(graphNode: Node, visual: RuntimeProfilerInspectorVisual): void {
        const graphics = this.prepareInspectorVisualCanvas(graphNode);
        const allNodes = visual.nodes ?? [];
        if (allNodes.length === 0) {
            this.drawInspectorVisualEmpty(graphics, "No resource graph");
            return;
        }
        this.updateResourceVisualLabels(graphNode);

        const positions = new Map<string, { x: number; y: number }>();
        const ownerNodes = allNodes.filter((node) => node.kind === "owner").slice(0, 2);
        const dependencyNodes = allNodes.filter((node) => node.kind === "dependency").slice(0, 2);
        const resourceNodes = allNodes.filter((node) => node.kind !== "owner" && node.kind !== "dependency").slice(0, 4);
        const nodes = [...ownerNodes, ...resourceNodes, ...dependencyNodes];
        const visibleNodeIds = new Set(nodes.map((node) => node.id));
        const edges = (visual.edges ?? [])
            .filter((edge) => visibleNodeIds.has(edge.from) && visibleNodeIds.has(edge.to))
            .slice(0, 28);
        this.layoutGraphColumn(ownerNodes, positions, -172);
        this.layoutGraphColumn(resourceNodes, positions, 0);
        this.layoutGraphColumn(dependencyNodes, positions, 172);

        this.updateInspectorVisualLabel(graphNode, "GraphColumnLabelOwner", -236, INSPECTOR_VISUAL_HEIGHT / 2 - 36, 108, 14, "使用方", new Color(255, 218, 126, 255), true, 10, 12);
        this.updateInspectorVisualLabel(graphNode, "GraphColumnLabelResource", -54, INSPECTOR_VISUAL_HEIGHT / 2 - 36, 108, 14, "占用资源", new Color(118, 239, 159, 255), true, 10, 12);
        this.updateInspectorVisualLabel(graphNode, "GraphColumnLabelDependency", 124, INSPECTOR_VISUAL_HEIGHT / 2 - 36, 116, 14, "依赖资源", new Color(130, 212, 255, 255), true, 10, 12);

        graphics.lineWidth = 1.6;
        graphics.strokeColor = new Color(93, 171, 238, 135);
        for (const edge of edges) {
            const from = positions.get(edge.from);
            const to = positions.get(edge.to);
            if (!from || !to) {
                continue;
            }
            const fromWidth = this.resolveGraphNodeWidth(allNodes.find((node) => node.id === edge.from));
            const toWidth = this.resolveGraphNodeWidth(allNodes.find((node) => node.id === edge.to));
            graphics.moveTo(from.x + Math.sign(to.x - from.x || 1) * fromWidth / 2, from.y);
            graphics.lineTo(to.x - Math.sign(to.x - from.x || 1) * toWidth / 2, to.y);
            graphics.stroke();
        }

        nodes.forEach((node, index) => {
            const position = positions.get(node.id);
            if (!position) {
                return;
            }
            const width = this.resolveGraphNodeWidth(node);
            const height = RESOURCE_GRAPH_NODE_HEIGHT;
            graphics.fillColor = node.kind === "owner"
                ? new Color(105, 76, 34, 252)
                : node.kind === "dependency"
                    ? new Color(27, 82, 123, 248)
                    : this.resolveGraphNodeColor(node);
            graphics.roundRect(position.x - width / 2, position.y - height / 2, width, height, 7);
            graphics.fill();
            graphics.lineWidth = 1;
            graphics.strokeColor = node.kind === "owner"
                ? new Color(255, 207, 105, 150)
                : node.kind === "dependency"
                    ? new Color(129, 212, 255, 150)
                    : new Color(118, 239, 159, 145);
            graphics.roundRect(position.x - width / 2, position.y - height / 2, width, height, 7);
            graphics.stroke();
            this.drawGraphNodeLabel(graphNode, node, index, position);
        });
    }

    private updateResourceVisualLabels(graphNode: Node): void {
        this.updateInspectorVisualLabel(graphNode, "VisualTitle", -HISTORY_GRAPH_WIDTH / 2 + 16, INSPECTOR_VISUAL_HEIGHT / 2 - 16, 136, 18, "资源来源图", new Color(255, 230, 151, 255), true, 11, 13);
        this.updateInspectorVisualLabel(graphNode, "VisualLegend", -HISTORY_GRAPH_WIDTH / 2 + 158, INSPECTOR_VISUAL_HEIGHT / 2 - 16, 330, 18, "黄=使用方  绿=资源  蓝=依赖", new Color(213, 232, 249, 255), false, 10, 12);
    }

    private drawGraphNodeLabel(
        graphNode: Node,
        node: RuntimeProfilerInspectorGraphNode,
        index: number,
        position: { x: number; y: number }
    ): void {
        const width = this.resolveGraphNodeWidth(node) - 14;
        const maxLength = node.kind === "dependency" ? 22 : node.kind === "owner" ? 22 : 24;
        this.updateInspectorVisualLabel(
            graphNode,
            `GraphNodeLabel${index}`,
            position.x - width / 2,
            position.y,
            width,
            RESOURCE_GRAPH_NODE_HEIGHT,
            this.fitResourceGraphLabel(this.formatGraphNodeLabel(node), maxLength),
            new Color(243, 249, 255, 255),
            false,
            RESOURCE_GRAPH_NODE_FONT_SIZE,
            RESOURCE_GRAPH_NODE_LINE_HEIGHT
        );
    }

    private formatGraphNodeLabel(node: RuntimeProfilerInspectorGraphNode): string {
        const label = this.compactResourceKey(node.label);
        if (node.kind === "owner") {
            return `${this.localizeGraphKind(node.ownerType ?? "owner")} ${label}`;
        }
        if (node.kind === "dependency") {
            return label;
        }

        const memoryText = node.gpuMemoryBytes != null && node.gpuMemoryBytes > 0
            ? ` ${this.formatBytesShort(node.gpuMemoryBytes)}`
            : "";
        return `${this.localizeGraphKind(node.kind ?? "resource")} ${label}${memoryText}`;
    }

    private compactResourceKey(value: string | number | null | undefined): string {
        let text = String(value ?? "-").replace(/\\/g, "/").trim();
        if (text.length === 0) {
            return "-";
        }

        const assetKeyMatch = text.match(/^(asset|prefab|texture|material|audio|scene|script|bundle|buffer):([^:]*):([^:]*)(?::.*)?$/i);
        if (assetKeyMatch) {
            text = assetKeyMatch[3] || assetKeyMatch[2] || text;
        }

        text = text
            .replace(/^fl-asset:/i, "")
            .replace(/^asset-cache:/i, "")
            .replace(/^(asset|prefab|texture|material|audio|scene|script|bundle|buffer):/i, "")
            .replace(/^resources[.:/_-]+/i, "")
            .replace(/^resources\//i, "")
            .replace(/(^|[:/])resources[.:/_-]+/gi, "$1")
            .replace(/(^|:)resources\//gi, "$1");
        text = text.replace(/\.(prefab|png|jpg|jpeg|webp|plist|json|atlas|material|effect|mp3|wav)\b.*/i, "");
        const pathParts = text.split("/").filter((part) => part.length > 0);
        if (pathParts.length > 2) {
            text = pathParts.slice(-2).join("/");
        }
        return text.length > 0 ? text : "-";
    }

    private fitResourceGraphLabel(value: string, maxLength: number): string {
        const text = value.trim();
        if (text.length <= maxLength) {
            return text;
        }

        const noExtension = text.replace(/\.[^.\/\s]+$/i, "");
        if (noExtension.length <= maxLength) {
            return noExtension;
        }

        const segments = noExtension.split(/[/:]/).filter((part) => part.length > 0);
        const tailTwo = segments.slice(-2).join("/");
        if (tailTwo.length > 0 && tailTwo.length <= maxLength) {
            return tailTwo;
        }

        const tailOne = segments[segments.length - 1] ?? noExtension;
        if (tailOne.length <= maxLength) {
            return tailOne;
        }

        return tailOne.slice(0, maxLength);
    }

    private localizeGraphKind(kind: string): string {
        switch (kind) {
            case "asset-cache":
                return "缓存";
            case "asset":
                return "资产";
            case "bundle":
                return "Bundle";
            case "buffer":
                return "缓冲";
            case "dependency":
                return "依赖";
            case "entity":
                return "实体";
            case "material":
                return "材质";
            case "owner":
                return "归属";
            case "prefab":
                return "预制体";
            case "procedure":
                return "流程";
            case "scene":
                return "场景";
            case "texture":
                return "贴图";
            case "ui":
                return "UI";
            default:
                return this.localizeRuntimeText(kind);
        }
    }

    private drawInspectorTableHint(graphNode: Node, visual: RuntimeProfilerInspectorVisual): void {
        const graphics = this.prepareInspectorVisualCanvas(graphNode);
        this.updateInspectorVisualLabels(graphNode, visual.title ?? "", "表格类数据已在上方文本区展示");
        const rowCount = visual.rows?.length ?? 0;
        const columnCount = visual.columns?.length ?? 0;
        const bars = Math.min(28, rowCount);
        const left = -HISTORY_GRAPH_WIDTH / 2 + 16;
        const bottom = -INSPECTOR_VISUAL_HEIGHT / 2 + 18;
        const width = HISTORY_GRAPH_WIDTH - 32;
        for (let index = 0; index < bars; index++) {
            graphics.fillColor = index % 2 === 0 ? new Color(87, 178, 239, 210) : new Color(105, 226, 145, 210);
            graphics.roundRect(left, bottom + index * 3, width * this.clampNumber((index + 1) / Math.max(1, bars), 0.15, 1), 2, 1);
            graphics.fill();
        }
        void columnCount;
    }

    private prepareInspectorVisualCanvas(graphNode: Node): Graphics {
        const graphics = graphNode.getComponent(Graphics) ?? graphNode.addComponent(Graphics);
        graphics.clear();
        this.clearInspectorVisualLabels();
        graphics.fillColor = new Color(4, 10, 20, 235);
        graphics.roundRect(-HISTORY_GRAPH_WIDTH / 2, -INSPECTOR_VISUAL_HEIGHT / 2, HISTORY_GRAPH_WIDTH, INSPECTOR_VISUAL_HEIGHT, 10);
        graphics.fill();
        graphics.lineWidth = 1.2;
        graphics.strokeColor = new Color(40, 79, 126, 255);
        graphics.roundRect(-HISTORY_GRAPH_WIDTH / 2, -INSPECTOR_VISUAL_HEIGHT / 2, HISTORY_GRAPH_WIDTH, INSPECTOR_VISUAL_HEIGHT, 10);
        graphics.stroke();
        return graphics;
    }

    private updateInspectorVisualLabels(graphNode: Node, title: string, legend: string): void {
        this.updateInspectorVisualLabel(graphNode, "VisualTitle", -HISTORY_GRAPH_WIDTH / 2 + 16, INSPECTOR_VISUAL_HEIGHT / 2 - 16, 136, 16, this.localizeRuntimeText(title), new Color(255, 219, 140, 255), true);
        this.updateInspectorVisualLabel(graphNode, "VisualLegend", -HISTORY_GRAPH_WIDTH / 2 + 158, INSPECTOR_VISUAL_HEIGHT / 2 - 16, 330, 16, this.localizeRuntimeText(legend), new Color(175, 207, 235, 255), false);
    }

    private updateInspectorVisualLabel(
        graphNode: Node,
        nodeName: string,
        posX: number,
        posY: number,
        width: number,
        height: number,
        text: string,
        color: Color,
        bold: boolean,
        fontSize = 10,
        lineHeight = 12
    ): void {
        const labelNode = this.ensureNode(graphNode, nodeName);
        labelNode.active = text.length > 0;
        labelNode.setPosition(posX, posY, 0);
        const transform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        transform.setAnchorPoint(0, 0.5);
        transform.setContentSize(width, height);
        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = lineHeight;
        label.enableWrapText = false;
        label.overflow = Label.Overflow.CLAMP;
        label.horizontalAlign = HORIZONTAL_ALIGN_LEFT;
        label.verticalAlign = VERTICAL_ALIGN_CENTER;
        label.isBold = bold;
        label.color = color;
    }

    private clearInspectorVisualLabels(): void {
        for (const labelNode of this._inspectorVisualNode?.children ?? []) {
            if (
                labelNode.name === "VisualTitle"
                || labelNode.name === "VisualLegend"
                || labelNode.name.startsWith("GraphColumnLabel")
                || labelNode.name.startsWith("GraphNodeLabel")
            ) {
                labelNode.active = false;
            }
        }
    }

    private resolveVisualLegendText(visual: RuntimeProfilerInspectorVisual, fallbackLabels: readonly string[]): string {
        const legendItems = visual.legend ?? [];
        if (legendItems.length > 0) {
            return legendItems
                .slice(0, 4)
                .map((item) => {
                    const colorLabel = this.resolveLegendColorLabel(item.color);
                    const label = this.localizeRuntimeText(item.label);
                    return colorLabel ? `${colorLabel}=${label}` : label;
                })
                .join("  ");
        }

        const colorNames = ["绿", "黄", "蓝", "紫"];
        return fallbackLabels
            .slice(0, 4)
            .map((label, index) => `${colorNames[index] ?? ""}=${this.localizeRuntimeText(label)}`)
            .join("  ");
    }

    private resolveLegendColorLabel(color: string | undefined): string {
        switch (color?.toLowerCase()) {
            case "#66e793":
                return "绿";
            case "#f4b74d":
            case "#ffc760":
            case "#ffc762":
                return "黄";
            case "#b58cff":
                return "紫";
            case "#70f0d0":
                return "青";
            case "#66d4f5":
            case "#70c4f0":
                return "蓝";
            case "#ff7969":
                return "红";
            default:
                return "";
        }
    }

    private drawControlEditorVisual(graphNode: Node): void {
        const graphics = this.prepareInspectorVisualCanvas(graphNode);
        const group = this.ensureNode(graphNode, "ControlEditor");
        group.active = true;
        this.ensureSelectedControlIsValid();
        const item = this.getSelectedControlItem();
        if (!item) {
            this.setControlEditorVisible(false);
            this.drawInspectorVisualEmpty(graphics, "No control data");
            return;
        }

        this.setControlEditorVisible(true);
        graphics.fillColor = new Color(17, 32, 52, 245);
        graphics.roundRect(-210, -42, 248, 84, 12);
        graphics.fill();
        graphics.strokeColor = new Color(69, 122, 186, 255);
        graphics.roundRect(-210, -42, 248, 84, 12);
        graphics.stroke();

        const items = this._controlSnapshot?.items ?? [];
        const visibleItems = this.getVisibleControlItems();
        const index = Math.max(0, visibleItems.findIndex((candidate) => candidate.key === item.key));
        const writableCount = items.filter((candidate) => candidate.editable).length;
        const stepText = item.type === "number" && item.editable
            ? ` / ${this._controlStepMode === "fine" ? "精细" : "粗调"} ${this.formatControlStep(this.resolveControlStep(item), item.unit)}`
            : "";
        this.updateControlEditorLabel(
            group,
            "KeyLabel",
            -172,
            34,
            216,
            14,
            10,
            12,
            `[${index + 1}/${Math.max(1, visibleItems.length)}] ${this.formatControlCategory(this._selectedControlCategory)} / ${this._controlWritableOnly ? "可写" : "全部"} / ${this.getCurrentSearchText() || "无搜索"}`,
            new Color(137, 178, 226, 255),
            false
        );
        this.updateControlEditorLabel(group, "TitleLabel", -172, 12, 216, 20, 16, 18, this.truncateText(this.localizeRuntimeText(item.label), 24), new Color(245, 247, 251, 255), true);
        this.updateControlEditorLabel(group, "ValueLabel", -172, -12, 216, 16, 12, 14, `当前 ${this.formatControlValue(item)}${stepText}`, new Color(255, 214, 132, 255), false);
        this.updateControlEditorLabel(
            group,
            "HintLabel",
            -172,
            -34,
            220,
            28,
            10,
            12,
            `总数 ${items.length} / 可写 ${writableCount} / ${item.editable ? "可编辑" : "只读"} / ${this.formatControlCategory(item.category ?? "未分类")}`,
            new Color(176, 199, 226, 255),
            false,
            true
        );

        this.syncControlEditorButtons(group, item);
    }

    private setControlEditorVisible(visible: boolean): void {
        const group = this._inspectorVisualNode?.getChildByName("ControlEditor") ?? null;
        if (group) {
            group.active = visible;
        }
    }

    private updateControlEditorLabel(
        group: Node,
        nodeName: string,
        posX: number,
        posY: number,
        width: number,
        height: number,
        fontSize: number,
        lineHeight: number,
        text: string,
        color: Color,
        bold: boolean,
        wrap = false
    ): void {
        const labelNode = this.ensureNode(group, nodeName);
        labelNode.setPosition(posX, posY, 0);
        const transform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        transform.setAnchorPoint(0, 0.5);
        transform.setContentSize(width, height);
        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = lineHeight;
        label.enableWrapText = wrap;
        label.overflow = Label.Overflow.CLAMP;
        label.horizontalAlign = HORIZONTAL_ALIGN_LEFT;
        label.verticalAlign = wrap ? VERTICAL_ALIGN_TOP : VERTICAL_ALIGN_CENTER;
        label.isBold = bold;
        label.color = color;
    }

    private syncControlEditorButtons(group: Node, item: RuntimeProfilerControlItem): void {
        const positions: Readonly<Record<ControlEditorAction, { x: number; y: number; width: number }>> = {
            categoryPrev: { x: 80, y: 34, width: CONTROL_EDITOR_BUTTON_WIDTH },
            categoryNext: { x: 80 + CONTROL_EDITOR_BUTTON_WIDTH + CONTROL_EDITOR_BUTTON_SPACING_X, y: 34, width: CONTROL_EDITOR_BUTTON_WIDTH },
            filterToggle: { x: 80 + (CONTROL_EDITOR_BUTTON_WIDTH + CONTROL_EDITOR_BUTTON_SPACING_X) * 2, y: 34, width: CONTROL_EDITOR_BUTTON_WIDTH },
            selectPrev: { x: 80, y: 34 - CONTROL_EDITOR_BUTTON_HEIGHT - CONTROL_EDITOR_BUTTON_SPACING_Y, width: CONTROL_EDITOR_BUTTON_WIDTH },
            selectNext: { x: 80 + CONTROL_EDITOR_BUTTON_WIDTH + CONTROL_EDITOR_BUTTON_SPACING_X, y: 34 - CONTROL_EDITOR_BUTTON_HEIGHT - CONTROL_EDITOR_BUTTON_SPACING_Y, width: CONTROL_EDITOR_BUTTON_WIDTH },
            stepToggle: { x: 80 + (CONTROL_EDITOR_BUTTON_WIDTH + CONTROL_EDITOR_BUTTON_SPACING_X) * 2, y: 34 - CONTROL_EDITOR_BUTTON_HEIGHT - CONTROL_EDITOR_BUTTON_SPACING_Y, width: CONTROL_EDITOR_BUTTON_WIDTH },
            valuePrev: { x: 80, y: 34 - (CONTROL_EDITOR_BUTTON_HEIGHT + CONTROL_EDITOR_BUTTON_SPACING_Y) * 2, width: CONTROL_EDITOR_BUTTON_WIDTH },
            valueNext: { x: 80 + CONTROL_EDITOR_BUTTON_WIDTH + CONTROL_EDITOR_BUTTON_SPACING_X, y: 34 - (CONTROL_EDITOR_BUTTON_HEIGHT + CONTROL_EDITOR_BUTTON_SPACING_Y) * 2, width: CONTROL_EDITOR_BUTTON_WIDTH },
            reset: { x: 80 + (CONTROL_EDITOR_BUTTON_WIDTH + CONTROL_EDITOR_BUTTON_SPACING_X) * 2, y: 34 - (CONTROL_EDITOR_BUTTON_HEIGHT + CONTROL_EDITOR_BUTTON_SPACING_Y) * 2, width: CONTROL_EDITOR_BUTTON_WIDTH }
        };

        for (const action of CONTROL_EDITOR_ACTIONS) {
            const position = positions[action];
            const buttonNode = this.ensureNode(group, `Button_${action}`);
            buttonNode.setPosition(position.x, position.y, 0);
            buttonNode.getComponent(BlockInputEvents) ?? buttonNode.addComponent(BlockInputEvents);
            const transform = buttonNode.getComponent(UITransform) ?? buttonNode.addComponent(UITransform);
            transform.setContentSize(position.width, CONTROL_EDITOR_BUTTON_HEIGHT);
            const labelNode = this.ensureNode(buttonNode, "Label");
            labelNode.setPosition(0, 0, 0);
            const labelTransform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
            labelTransform.setContentSize(position.width - 8, CONTROL_EDITOR_BUTTON_HEIGHT - 4);
            const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
            label.fontSize = 10;
            label.lineHeight = 12;
            label.enableWrapText = false;
            label.overflow = Label.Overflow.CLAMP;
            label.horizontalAlign = HORIZONTAL_ALIGN_CENTER;
            label.verticalAlign = VERTICAL_ALIGN_CENTER;

            buttonNode.off(Node.EventType.TOUCH_END, this._controlEditorTapHandler, this);
            buttonNode.on(Node.EventType.TOUCH_END, this._controlEditorTapHandler, this);
            (buttonNode as unknown as { __controlEditorAction?: ControlEditorAction }).__controlEditorAction = action;
            this._controlEditorButtonNodes.set(action, buttonNode);

            const state = this.resolveControlEditorButtonState(action, item);
            buttonNode.active = state.visible;

            const graphics = buttonNode.getComponent(Graphics) ?? buttonNode.addComponent(Graphics);
            graphics.clear();
            graphics.fillColor = state.enabled ? new Color(14, 31, 54, 250) : new Color(12, 21, 36, 235);
            graphics.roundRect(-position.width / 2, -CONTROL_EDITOR_BUTTON_HEIGHT / 2, position.width, CONTROL_EDITOR_BUTTON_HEIGHT, 9);
            graphics.fill();
            graphics.lineWidth = 1.1;
            graphics.strokeColor = state.accent
                ? new Color(255, 199, 98, 255)
                : state.enabled
                    ? new Color(72, 129, 194, 255)
                    : new Color(54, 74, 104, 255);
            graphics.roundRect(-position.width / 2, -CONTROL_EDITOR_BUTTON_HEIGHT / 2, position.width, CONTROL_EDITOR_BUTTON_HEIGHT, 9);
            graphics.stroke();

            label.string = state.label;
            label.color = state.accent
                ? new Color(255, 238, 196, 255)
                : state.enabled
                    ? new Color(221, 236, 250, 255)
                    : new Color(140, 160, 188, 255);
            label.isBold = state.accent;
        }
    }

    private resolveControlEditorButtonState(
        action: ControlEditorAction,
        item: RuntimeProfilerControlItem
    ): { label: string; enabled: boolean; visible: boolean; accent: boolean } {
        const categories = this.getControlCategories();
        const items = this.getVisibleControlItems();
        const canSelect = items.length > 1;
        switch (action) {
            case "categoryPrev":
                return { label: "类<", enabled: categories.length > 1, visible: true, accent: this._selectedControlCategory !== "all" };
            case "categoryNext":
                return { label: "类>", enabled: categories.length > 1, visible: true, accent: this._selectedControlCategory !== "all" };
            case "filterToggle":
                return { label: this._controlWritableOnly ? "可写" : "全部", enabled: true, visible: true, accent: this._controlWritableOnly };
            case "stepToggle":
                return { label: this._controlStepMode === "fine" ? "精细" : "粗调", enabled: item.type === "number" && item.editable, visible: true, accent: this._controlStepMode === "coarse" };
            case "selectPrev":
                return { label: "上项", enabled: canSelect, visible: true, accent: false };
            case "selectNext":
                return { label: "下项", enabled: canSelect, visible: true, accent: false };
            case "valuePrev":
                if (!item.editable) {
                    return { label: "", enabled: false, visible: false, accent: false };
                }
                if (item.type === "boolean") {
                    return { label: "关", enabled: item.value !== false, visible: true, accent: false };
                }
                if (item.type === "number") {
                    return { label: `- ${this.formatControlStep(this.resolveControlStep(item), item.unit)}`, enabled: true, visible: true, accent: false };
                }
                return { label: "", enabled: false, visible: false, accent: false };
            case "valueNext":
                if (!item.editable) {
                    return { label: "", enabled: false, visible: false, accent: false };
                }
                if (item.type === "boolean") {
                    return { label: "开", enabled: item.value !== true, visible: true, accent: true };
                }
                if (item.type === "number") {
                    return { label: `+ ${this.formatControlStep(this.resolveControlStep(item), item.unit)}`, enabled: true, visible: true, accent: true };
                }
                return { label: "", enabled: false, visible: false, accent: false };
            case "reset":
                return {
                    label: "重置",
                    enabled: item.editable && item.defaultValue !== undefined,
                    visible: item.editable && item.defaultValue !== undefined,
                    accent: false
                };
        }
    }

    private ensureSelectedControlIsValid(): void {
        const items = this._controlSnapshot?.items ?? [];
        if (items.length === 0) {
            this._selectedControlKey = "";
            return;
        }

        const categories = this.getControlCategories();
        if (!categories.includes(this._selectedControlCategory)) {
            this._selectedControlCategory = "all";
        }

        let visibleItems = this.getVisibleControlItems();
        if (visibleItems.length === 0 && this._controlWritableOnly) {
            this._controlWritableOnly = false;
            visibleItems = this.getVisibleControlItems();
        }
        if (visibleItems.length === 0 && this._selectedControlCategory !== "all") {
            this._selectedControlCategory = "all";
            visibleItems = this.getVisibleControlItems();
        }
        if (visibleItems.length === 0 && this._detailSearchIndex > 0) {
            this._detailSearchIndex = 0;
            visibleItems = this.getVisibleControlItems();
        }
        if (visibleItems.length === 0) {
            this._selectedControlKey = "";
            return;
        }

        if (visibleItems.some((item) => item.key === this._selectedControlKey)) {
            return;
        }

        this._selectedControlKey = visibleItems.find((item) => item.editable)?.key ?? visibleItems[0].key;
    }

    private getSelectedControlItem(): RuntimeProfilerControlItem | null {
        this.ensureSelectedControlIsValid();
        return this.getVisibleControlItems().find((item) => item.key === this._selectedControlKey) ?? null;
    }

    private getControlCategories(): string[] {
        const categories = ["all"];
        for (const item of this._controlSnapshot?.items ?? []) {
            const category = item.category?.trim();
            if (category && !categories.includes(category)) {
                categories.push(category);
            }
        }
        return categories;
    }

    private getVisibleControlItems(): RuntimeProfilerControlItem[] {
        const items = this._controlSnapshot?.items ?? [];
        const searchText = this._selectedTopicId === "controls" ? this.getCurrentSearchText().toLowerCase() : "";
        return items.filter((item) => {
            if (this._selectedControlCategory !== "all" && item.category !== this._selectedControlCategory) {
                return false;
            }
            if (this._controlWritableOnly && !item.editable) {
                return false;
            }
            if (searchText) {
                const searchable = `${item.key} ${item.label} ${item.category ?? ""} ${item.description ?? ""}`.toLowerCase();
                if (!searchable.includes(searchText)) {
                    return false;
                }
            }
            return true;
        });
    }

    private selectControlCategoryByOffset(delta: number): void {
        const categories = this.getControlCategories();
        if (categories.length === 0 || delta === 0) {
            return;
        }

        const currentIndex = Math.max(0, categories.indexOf(this._selectedControlCategory));
        const nextIndex = (currentIndex + delta + categories.length) % categories.length;
        this._selectedControlCategory = categories[nextIndex] ?? "all";
        this._detailScrollOffset = 0;
        this.ensureSelectedControlIsValid();
        this.applySnapshotToLabels();
    }

    private toggleControlWritableFilter(): void {
        this._controlWritableOnly = !this._controlWritableOnly;
        this._detailScrollOffset = 0;
        this.ensureSelectedControlIsValid();
        this.applySnapshotToLabels();
    }

    private toggleControlStepMode(): void {
        const item = this.getSelectedControlItem();
        if (item?.type !== "number" || !item.editable) {
            return;
        }

        this._controlStepMode = this._controlStepMode === "fine" ? "coarse" : "fine";
        this._detailScrollOffset = 0;
        this.applySnapshotToLabels();
    }

    private selectControlByOffset(delta: number): void {
        const items = this.getVisibleControlItems();
        if (items.length === 0 || delta === 0) {
            return;
        }

        const currentIndex = Math.max(0, items.findIndex((item) => item.key === this._selectedControlKey));
        const nextIndex = (currentIndex + delta + items.length) % items.length;
        this._selectedControlKey = items[nextIndex]?.key ?? items[0].key;
        this._detailScrollOffset = 0;
        this.applySnapshotToLabels();
    }

    private applySelectedControlValueDelta(direction: -1 | 1): void {
        const item = this.getSelectedControlItem();
        if (!item?.editable) {
            return;
        }

        if (item.type === "boolean") {
            this.applySelectedControlValue(direction > 0);
            return;
        }

        if (item.type !== "number" || typeof item.value !== "number") {
            this._detailScrollHint = `Control is not directly editable: ${item.label}`;
            this.updateIssueLabelScrollHint();
            return;
        }

        const step = this.resolveControlStep(item);
        const minValue = item.unit === "bytes" ? 1024 * 1024 : 1;
        const nextValue = Math.max(minValue, item.value + direction * step);
        this.applySelectedControlValue(nextValue);
    }

    private resetSelectedControlValue(): void {
        const item = this.getSelectedControlItem();
        if (!item?.editable || item.defaultValue === undefined) {
            return;
        }

        this.applySelectedControlValue(item.defaultValue);
    }

    private applySelectedControlValue(value: RuntimeProfilerControlItem["value"]): void {
        const item = this.getSelectedControlItem();
        if (!item) {
            return;
        }

        try {
            const profilerModule =
                FLFrameworkLaunch.tryGetModule(RuntimeProfilerModule)
                ?? FLFrameworkLaunch.getModule(RuntimeProfilerModule);
            const result = profilerModule.updateControlValue(item.key, value);
            this._detailScrollHint = result.message ? this.localizeRuntimeText(result.message) : (result.success
                ? `${this.localizeRuntimeText(item.label)} => ${this.formatControlValue(item, result.value ?? value)}`
                : `${this.localizeRuntimeText(item.label)} 更新失败`);
            this._detailScrollOffset = 0;
            this.refreshSnapshot(true);
            this.updateIssueLabelScrollHint();
        } catch (error) {
            console.error(`[fl-profiler-control] ${item.key} update failed`, error);
            this._detailScrollHint = `${this.localizeRuntimeText(item.label)} 更新失败`;
            this.updateIssueLabelScrollHint();
        }
    }

    private resolveControlStep(item: RuntimeProfilerControlItem): number {
        let step: number;
        if (item.unit === "bytes") {
            step = 8 * 1024 * 1024;
        } else if (item.unit === "ms") {
            step = item.key.includes("panelRefresh") ? 50 : 100;
        } else if (typeof item.defaultValue === "number" && item.defaultValue >= 100) {
            step = Math.max(10, Math.round(item.defaultValue / 10));
        } else {
            step = 1;
        }

        return this._controlStepMode === "coarse"
            ? step * (item.unit === "bytes" ? 8 : 5)
            : step;
    }

    private formatControlValue(item: RuntimeProfilerControlItem, value = item.value): string {
        if (typeof value === "number" && item.unit === "bytes") {
            return this.formatBytes(value);
        }
        return this.formatPanelValue(value, item.unit);
    }

    private formatControlStep(value: number, unit?: string): string {
        if (unit === "bytes") {
            return this.formatBytes(value);
        }
        return this.formatCounterValue(value, unit);
    }

    private drawInspectorVisualEmpty(graphics: Graphics, _message: string): void {
        graphics.fillColor = new Color(61, 104, 158, 150);
        graphics.roundRect(-80, -8, 160, 16, 8);
        graphics.fill();
    }

    private layoutGraphColumn(
        nodes: readonly RuntimeProfilerInspectorGraphNode[],
        positions: Map<string, { x: number; y: number }>,
        x: number
    ): void {
        const count = Math.max(1, nodes.length);
        const top = INSPECTOR_VISUAL_HEIGHT / 2 - 54;
        const availableHeight = INSPECTOR_VISUAL_HEIGHT - 70;
        const step = count > 1 ? Math.min(22, availableHeight / (count - 1)) : 0;
        nodes.forEach((node, index) => {
            positions.set(node.id, {
                x,
                y: top - index * step
            });
        });
    }

    private resolveInspectorPointColor(severity: RuntimeProfilerInspectorGraphNode["severity"], seriesIndex: number): Color {
        if (severity === "error") {
            return new Color(255, 121, 105, 255);
        }
        if (severity === "warning") {
            return new Color(255, 198, 96, 255);
        }
        switch (seriesIndex) {
            case 0:
                return new Color(106, 231, 147, 255);
            case 1:
                return new Color(244, 183, 77, 255);
            case 2:
                return new Color(102, 212, 245, 255);
            default:
                return new Color(181, 140, 255, 255);
        }
    }

    private resolveGraphNodeColor(node: RuntimeProfilerInspectorGraphNode): Color {
        if (node.severity === "error") {
            return new Color(255, 121, 105, 255);
        }
        if (node.severity === "warning") {
            return new Color(119, 82, 30, 252);
        }
        return new Color(20, 101, 68, 252);
    }

    private resolveGraphNodeWidth(node: RuntimeProfilerInspectorGraphNode | undefined): number {
        if (node?.kind === "owner") {
            return 158;
        }
        if (node?.kind === "dependency") {
            return 144;
        }
        return 178;
    }

    private drawHistoryGraph(
        graphNode: Node | null,
        values: readonly number[],
        minValue: number,
        maxValue: number,
        mode: "fps" | "frame" | "memory",
        slowFrameThresholdMs: number
    ): void {
        if (!graphNode) {
            return;
        }

        const graphics = graphNode.getComponent(Graphics) ?? graphNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(4, 10, 20, 235);
        graphics.roundRect(-HISTORY_GRAPH_WIDTH / 2, -HISTORY_GRAPH_HEIGHT / 2, HISTORY_GRAPH_WIDTH, HISTORY_GRAPH_HEIGHT, 8);
        graphics.fill();
        graphics.lineWidth = 1;
        graphics.strokeColor = new Color(40, 79, 126, 255);
        graphics.roundRect(-HISTORY_GRAPH_WIDTH / 2, -HISTORY_GRAPH_HEIGHT / 2, HISTORY_GRAPH_WIDTH, HISTORY_GRAPH_HEIGHT, 8);
        graphics.stroke();

        if (values.length === 0) {
            return;
        }

        const labelColumnWidth = 64;
        const paddingX = 10;
        const paddingY = 6;
        const availableWidth = HISTORY_GRAPH_WIDTH - labelColumnWidth - paddingX * 2;
        const availableHeight = HISTORY_GRAPH_HEIGHT - paddingY * 2;
        const sampleCount = Math.max(1, values.length);
        const barWidth = Math.max(2, availableWidth / HISTORY_SAMPLE_COUNT - 1);
        const firstX = -HISTORY_GRAPH_WIDTH / 2 + labelColumnWidth + paddingX;
        const baseY = -HISTORY_GRAPH_HEIGHT / 2 + paddingY;
        const range = Math.max(1, maxValue - minValue);

        if (mode === "frame" && slowFrameThresholdMs > minValue && slowFrameThresholdMs < maxValue) {
            const thresholdY = baseY + availableHeight * this.clampNumber((slowFrameThresholdMs - minValue) / range, 0, 1);
            graphics.lineWidth = 1;
            graphics.strokeColor = new Color(255, 121, 105, 150);
            graphics.moveTo(firstX, thresholdY);
            graphics.lineTo(HISTORY_GRAPH_WIDTH / 2 - paddingX, thresholdY);
            graphics.stroke();
        }

        values.forEach((value, index) => {
            const normalized = this.clampNumber((value - minValue) / range, 0.04, 1);
            const barHeight = Math.max(2, availableHeight * normalized);
            graphics.fillColor = this.resolveHistoryBarColor(value, mode, slowFrameThresholdMs);
            graphics.roundRect(firstX + index * (availableWidth / sampleCount), baseY, barWidth, barHeight, 1.5);
            graphics.fill();
        });
    }

    private resolveHistoryBarColor(value: number, mode: "fps" | "frame" | "memory", slowFrameThresholdMs: number): Color {
        if (mode === "fps") {
            if (value >= 50) {
                return new Color(106, 231, 147, 255);
            }
            if (value >= 30) {
                return new Color(255, 198, 96, 255);
            }
            return new Color(255, 121, 105, 255);
        }

        if (mode === "memory") {
            return new Color(102, 212, 245, 255);
        }

        if (value >= slowFrameThresholdMs) {
            return new Color(255, 121, 105, 255);
        }
        if (value >= 24) {
            return new Color(255, 198, 96, 255);
        }
        return new Color(106, 231, 147, 255);
    }

    private setHistoryGraphsVisible(visible: boolean): void {
        if (this._historyFpsGraphNode) {
            this._historyFpsGraphNode.active = visible;
        }
        if (this._historyFrameGraphNode) {
            this._historyFrameGraphNode.active = visible;
        }
        if (this._historyMemoryGraphNode) {
            this._historyMemoryGraphNode.active = visible;
        }
    }

    private clearHistoryGraph(graphNode: Node | null): void {
        graphNode?.getComponent(Graphics)?.clear();
    }

    private applyDetailText(rawText: string, resetScroll: boolean): void {
        if (!this._detailLabel) {
            return;
        }

        this.configureDetailLabelForTopic();
        const localizedText = this.localizeRuntimeText(rawText);
        this._detailRawText = localizedText;
        if (resetScroll) {
            this._detailScrollOffset = 0;
        }

        const lines = this.buildRenderableDetailLines(localizedText);
        const visibleLineCount = this.resolveDetailVisibleLineCount();
        const maxOffset = Math.max(0, lines.length - visibleLineCount);
        this._detailScrollOffset = this.clampNumber(this._detailScrollOffset, 0, maxOffset);
        this._detailLabel.string = this.renderDetailLines(lines, this._detailScrollOffset, visibleLineCount);
        this._detailScrollHint = this.buildDetailScrollHint(lines, this._detailScrollOffset, visibleLineCount);
    }

    private configureDetailLabelForTopic(): void {
        if (!this._detailLabel) {
            return;
        }

        const labelNode = this._detailLabel.node;
        const transform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        if (this._selectedTopicId === HISTORY_TOPIC_ID) {
            labelNode.setPosition(DETAIL_CENTER_X, 5, 0);
            transform.setContentSize(DETAIL_TEXT_WIDTH, 16);
            this._detailLabel.fontSize = 10;
            this._detailLabel.lineHeight = 12;
            this._detailLabel.enableWrapText = false;
            return;
        }

        if (this.selectedTopicUsesVisualArea()) {
            labelNode.setPosition(DETAIL_CENTER_X, VISUAL_DETAIL_LABEL_Y, 0);
            transform.setContentSize(DETAIL_TEXT_WIDTH, VISUAL_DETAIL_LABEL_HEIGHT);
            this._detailLabel.fontSize = 11;
            this._detailLabel.lineHeight = 13;
            this._detailLabel.enableWrapText = false;
            return;
        }

        labelNode.setPosition(DETAIL_CENTER_X, -72, 0);
        transform.setContentSize(DETAIL_TEXT_WIDTH, 166);
        this._detailLabel.fontSize = 11;
        this._detailLabel.lineHeight = 14;
        this._detailLabel.enableWrapText = false;
    }

    private scrollDetailByLines(deltaLines: number): void {
        if (!deltaLines || !this._detailLabel) {
            return;
        }

        const lines = this.buildRenderableDetailLines(this._detailRawText);
        const visibleLineCount = this.resolveDetailVisibleLineCount();
        const maxOffset = Math.max(0, lines.length - visibleLineCount);
        const nextOffset = this.clampNumber(this._detailScrollOffset + deltaLines, 0, maxOffset);
        if (nextOffset === this._detailScrollOffset) {
            return;
        }

        this._detailScrollOffset = nextOffset;
        this._detailLabel.string = this.renderDetailLines(lines, nextOffset, visibleLineCount);
        this._detailScrollHint = this.buildDetailScrollHint(lines, nextOffset, visibleLineCount);
        this.updateIssueLabelScrollHint();
    }

    private buildRenderableDetailLines(rawText: string): string[] {
        const rawLines = rawText.split(/\r?\n/);
        const filteredLines = this.applyDetailFilterAndSearch(rawLines);
        const lines: string[] = [];
        const maxUnits = this.resolveDetailWrapUnits();
        for (const rawLine of filteredLines) {
            lines.push(...this.wrapDetailLine(rawLine, maxUnits));
        }

        return lines.length > 0 ? lines : ["没有匹配内容。"];
    }

    private applyDetailFilterAndSearch(lines: readonly string[]): string[] {
        const searchText = this.getCurrentSearchText().toLowerCase();
        return lines.filter((line) => {
            const normalized = line.toLowerCase();
            if (this._detailFilterMode === "warn" && !this.lineMatchesWarningOrError(normalized)) {
                return false;
            }
            if (this._detailFilterMode === "error" && !normalized.includes("error") && !normalized.includes("[error]")) {
                return false;
            }
            if (searchText && !normalized.includes(searchText)) {
                return false;
            }
            return true;
        });
    }

    private lineMatchesWarningOrError(normalizedLine: string): boolean {
        return normalizedLine.includes("warn")
            || normalizedLine.includes("warning")
            || normalizedLine.includes("error")
            || normalizedLine.includes("[warning]")
            || normalizedLine.includes("[error]")
            || normalizedLine.includes("告警")
            || normalizedLine.includes("错误");
    }

    private getCurrentSearchHints(): readonly string[] {
        if (this._selectedTopicId === "controls") {
            const hints: string[] = [];
            for (const item of this._controlSnapshot?.items ?? []) {
                for (const value of [item.category, item.label, item.key.split(".").pop()]) {
                    const hint = value?.trim();
                    if (hint && !hints.includes(hint)) {
                        hints.push(hint);
                    }
                }
            }
            if (hints.length > 0) {
                return hints.slice(0, 20);
            }
        }
        const panel = this.findInspectorPanel(this._selectedTopicId);
        const hints = panel?.searchHints?.filter((hint) => hint.trim().length > 0) ?? [];
        if (hints.length > 0) {
            return hints;
        }
        return ["error", "warn", this._selectedTopicId];
    }

    private getCurrentSearchText(): string {
        if (this._detailSearchIndex <= 0) {
            return "";
        }
        return this.getCurrentSearchHints()[this._detailSearchIndex - 1] ?? "";
    }

    private renderDetailLines(lines: string[], offset: number, visibleLineCount: number): string {
        if (lines.length <= visibleLineCount) {
            return lines.join("\n");
        }

        return lines.slice(offset, Math.min(lines.length, offset + visibleLineCount)).join("\n");
    }

    private buildDetailScrollHint(lines: string[], offset: number, visibleLineCount: number): string {
        if (lines.length <= visibleLineCount) {
            return "";
        }

        const hiddenTop = offset;
        const hiddenBottom = Math.max(0, lines.length - offset - visibleLineCount);
        if (hiddenTop > 0 && hiddenBottom > 0) {
            return `上方 ${hiddenTop} 行 / 下方 ${hiddenBottom} 行`;
        }
        if (hiddenTop > 0) {
            return `上方 ${hiddenTop} 行`;
        }
        return `下方 ${hiddenBottom} 行`;
    }

    private resolveDetailVisibleLineCount(): number {
        const height = this._detailLabel?.node.getComponent(UITransform)?.contentSize.height ?? 0;
        const lineHeight = this._detailLabel?.lineHeight ?? 0;
        if (height <= 0 || lineHeight <= 0) {
            return DETAIL_VISIBLE_LINE_COUNT;
        }

        return Math.max(1, Math.floor((height - DETAIL_TEXT_PADDING_Y) / lineHeight));
    }

    private resolveDetailWrapUnits(): number {
        const transform = this._detailLabel?.node.getComponent(UITransform);
        const width = transform?.contentSize.width ?? DETAIL_TEXT_WIDTH;
        const fontSize = this._detailLabel?.fontSize ?? 13;
        return this.clampNumber(Math.floor(width / Math.max(6, fontSize * 0.54)), 52, 92);
    }

    private wrapDetailLine(line: string, maxUnits: number): string[] {
        if (line.length === 0) {
            return [""];
        }

        const result: string[] = [];
        let current = "";
        let currentUnits = 0;
        for (const char of Array.from(line)) {
            const charUnits = this.measureDetailCharUnits(char);
            if (current.length > 0 && currentUnits + charUnits > maxUnits) {
                result.push(current.trimEnd());
                current = char.trimStart();
                currentUnits = this.measureDetailTextUnits(current);
                continue;
            }

            current += char;
            currentUnits += charUnits;
        }

        result.push(current);
        return result;
    }

    private measureDetailTextUnits(value: string): number {
        let total = 0;
        for (const char of Array.from(value)) {
            total += this.measureDetailCharUnits(char);
        }
        return total;
    }

    private measureDetailCharUnits(char: string): number {
        return char.charCodeAt(0) > 255 ? 2 : 1;
    }

    private updateIssueLabelScrollHint(): void {
        if (!this._issueLabel || !this._snapshot) {
            return;
        }

        const issueDigest = this.buildIssueDigest(this._snapshot);
        this._issueLabel.string = this._detailScrollHint ? `${issueDigest}  |  ${this._detailScrollHint}` : issueDigest;
    }

    private bindDetailScrollNode(node: Node | null): void {
        if (!node) {
            return;
        }

        node.off(Node.EventType.TOUCH_MOVE, this._detailTouchMoveHandler, this);
        node.on(Node.EventType.TOUCH_MOVE, this._detailTouchMoveHandler, this);
        node.off(Node.EventType.MOUSE_WHEEL, this._detailWheelHandler, this);
        node.on(Node.EventType.MOUSE_WHEEL, this._detailWheelHandler, this);
    }

    private unbindDetailScrollNode(node: Node | null): void {
        if (!node) {
            return;
        }

        node.off(Node.EventType.TOUCH_MOVE, this._detailTouchMoveHandler, this);
        node.off(Node.EventType.MOUSE_WHEEL, this._detailWheelHandler, this);
    }

    private readEventNumber(event: unknown, methodName: "getDeltaY" | "getScrollY"): number {
        const method = (event as Record<string, unknown> | null)?.[methodName];
        if (typeof method !== "function") {
            return 0;
        }

        const value = method.call(event);
        return typeof value === "number" && Number.isFinite(value) ? value : 0;
    }

    private clampNumber(value: number, min: number, max: number): number {
        return Math.min(max, Math.max(min, value));
    }

    private closeSelf(closeReason: "button" | "mask"): void {
        if (this.createContext?.closePolicy?.allowUserClose === false) {
            return;
        }

        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (!uiModule.hasUICtrl(this.UIID)) {
            return;
        }

        uiModule.closeUICtrl(this.UIID, {
            source: "TemplateDebugUICtrl",
            closeReason
        });
    }

    private ensureLabel(
        nodeName: string,
        posX: number,
        posY: number,
        width: number,
        height: number,
        fontSize: number,
        lineHeight: number,
        horizontalAlign: number,
        verticalAlign: number,
        bold: boolean
    ): void {
        if (!this._contentNode) {
            return;
        }

        const labelNode = this.ensureNode(this._contentNode, nodeName);
        labelNode.setPosition(posX, posY, 0);
        const transform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        transform.setContentSize(width, height);

        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.fontSize = fontSize;
        label.lineHeight = lineHeight;
        label.enableWrapText = true;
        label.overflow = Label.Overflow.CLAMP;
        label.horizontalAlign = horizontalAlign;
        label.verticalAlign = verticalAlign;
        label.isBold = bold;
    }

    private updateLabel(nodeName: string, content: string, color: Color): void {
        const label = this.findLabel(nodeName);
        if (!label) {
            return;
        }

        label.string = content;
        label.color = color;
    }

    private findLabel(nodeName: string): Label | null {
        return this._contentNode?.getChildByName(nodeName)?.getComponent(Label) ?? null;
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

    private stringifyCompact(value: unknown, maxLength = 720): string {
        let text = "";
        try {
            text = JSON.stringify(value, null, 2) ?? String(value);
        } catch {
            text = String(value);
        }

        return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
    }

    private truncateText(value: string, maxLength: number): string {
        if (value.length <= maxLength) {
            return value;
        }

        return `${value.slice(0, Math.max(0, maxLength - 3))}...`;
    }

    private asRecord(value: unknown): Record<string, unknown> | null {
        return typeof value === "object" && value != null ? value as Record<string, unknown> : null;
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
