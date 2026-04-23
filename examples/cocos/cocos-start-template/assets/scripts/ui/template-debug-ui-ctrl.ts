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
    RuntimeProfilerModule,
    ui
} from "fl-framework";
import { TEMPLATE_GUIDE_UI_ID, TEMPLATE_PROFILER_UI_ID } from "../template-config";

const { ccclass } = _decorator;

type RuntimeProfilerInspectorSnapshot = ReturnType<RuntimeProfilerModule["captureInspectorSnapshot"]>;
type RuntimeProfilerInspectorPanel = RuntimeProfilerInspectorSnapshot["panels"][number];
type RuntimeProfilerInspectorVisual = NonNullable<RuntimeProfilerInspectorPanel["visuals"]>[number];
type RuntimeProfilerInspectorGraphNode = NonNullable<RuntimeProfilerInspectorVisual["nodes"]>[number];
type RuntimeProfilerSnapshot = RuntimeProfilerInspectorSnapshot["snapshot"];
type RuntimeSnapshot = NonNullable<RuntimeProfilerSnapshot["diagnostics"]>;
type RuntimeProfilerLogEntry = RuntimeProfilerSnapshot["logs"][number];
type RuntimeDiagnosticIssue = RuntimeSnapshot["issues"][number];
type RuntimeSection = RuntimeSnapshot["sections"][number];

const REFRESH_INTERVAL_SECONDS = 0.5;
const PANEL_WIDTH = 780;
const PANEL_HEIGHT = 500;
const CONTENT_WIDTH = 704;
const CONTENT_HEIGHT = 400;
const NAV_WIDTH = 142;
const DETAIL_WIDTH = 514;
const DETAIL_HEIGHT = 330;
const DETAIL_CENTER_Y = -46;
const NAV_BUTTON_WIDTH = 118;
const NAV_BUTTON_HEIGHT = 22;
const NAV_BUTTON_GAP = 2;
const DETAIL_VISIBLE_LINE_COUNT = 10;
const DETAIL_TEXT_PADDING_Y = 6;
const DETAIL_TOUCH_PIXELS_PER_LINE = 18;
const DETAIL_WHEEL_LINES = 3;
const HISTORY_SAMPLE_COUNT = 40;
const HISTORY_GRAPH_WIDTH = 462;
const HISTORY_GRAPH_HEIGHT = 34;
const INSPECTOR_VISUAL_HEIGHT = 118;
const TOOLBAR_BUTTON_WIDTH = 66;
const TOOLBAR_BUTTON_HEIGHT = 22;
const TOOLBAR_BUTTON_GAP = 6;
const DEFAULT_STAGE_WIDTH = 960;
const DEFAULT_STAGE_HEIGHT = 640;
const HORIZONTAL_ALIGN_LEFT = 0;
const HORIZONTAL_ALIGN_CENTER = 1;
const VERTICAL_ALIGN_TOP = 0;
const VERTICAL_ALIGN_CENTER = 1;

const DEBUG_TOPICS = [
    { id: "overview", label: "总览", sectionId: null },
    { id: "rules", label: "规则", sectionId: null },
    { id: "performance", label: "性能", sectionId: null },
    { id: "history", label: "曲线", sectionId: null },
    { id: "memory", label: "内存", sectionId: null },
    { id: "resources", label: "资源", sectionId: null },
    { id: "timeline", label: "事件", sectionId: null },
    { id: "logs", label: "日志", sectionId: null },
    { id: "framework", label: "框架", sectionId: "framework" },
    { id: "asset", label: "资产", sectionId: "asset" },
    { id: "ui", label: "UI", sectionId: "ui" },
    { id: "procedure", label: "流程", sectionId: "procedure" },
    { id: "entity", label: "实体", sectionId: "entity" },
    { id: "network", label: "网络", sectionId: "network" },
    { id: "objectPool", label: "对象池", sectionId: "objectPool" },
    { id: "issues", label: "问题", sectionId: null }
] as const;

type DebugTopicId = typeof DEBUG_TOPICS[number]["id"];
type LogPanelMode = "latest" | "warn" | "error";
type DetailFilterMode = "all" | "warn" | "error";
type ToolbarAction = "filter" | "search" | "pagePrev" | "pageNext" | "export";

const LOG_PANEL_MODES: readonly LogPanelMode[] = ["latest", "warn", "error"];
const DETAIL_FILTER_MODES: readonly DetailFilterMode[] = ["all", "warn", "error"];
const TOOLBAR_ACTIONS: readonly ToolbarAction[] = ["filter", "search", "pagePrev", "pageNext", "export"];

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
    private _inspectorSnapshot: RuntimeProfilerInspectorSnapshot | null = null;
    private _snapshot: RuntimeSnapshot | null = null;
    private _profilerSnapshot: RuntimeProfilerSnapshot | null = null;
    private _selectedTopicId: DebugTopicId = "overview";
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
        this._panelNode.setPosition(0, 0, 0);

        const contentTransform = this._contentNode.getComponent(UITransform) ?? this._contentNode.addComponent(UITransform);
        contentTransform.setContentSize(CONTENT_WIDTH, CONTENT_HEIGHT);
        this._contentNode.setPosition(0, -14, 0);

        const navTransform = this._navNode.getComponent(UITransform) ?? this._navNode.addComponent(UITransform);
        navTransform.setContentSize(NAV_WIDTH, DETAIL_HEIGHT);
        this._navNode.setPosition(-280, DETAIL_CENTER_Y, 0);
    }

    private syncPanelChrome(): void {
        if (!this._panelNode || !this._contentNode || !this._navNode) {
            return;
        }

        const graphics = this._panelNode.getComponent(Graphics) ?? this._panelNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(8, 17, 30, 255);
        graphics.roundRect(-PANEL_WIDTH / 2, -PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT, 30);
        graphics.fill();
        graphics.lineWidth = 2.4;
        graphics.strokeColor = new Color(88, 154, 236, 255);
        graphics.roundRect(-PANEL_WIDTH / 2, -PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT, 30);
        graphics.stroke();

        const accentNode = this.ensureNode(this._panelNode, "AccentBar");
        const accentTransform = accentNode.getComponent(UITransform) ?? accentNode.addComponent(UITransform);
        accentTransform.setContentSize(620, 6);
        accentNode.setPosition(0, PANEL_HEIGHT / 2 - 46, 0);
        const accentGraphics = accentNode.getComponent(Graphics) ?? accentNode.addComponent(Graphics);
        accentGraphics.clear();
        accentGraphics.fillColor = new Color(255, 197, 96, 255);
        accentGraphics.roundRect(-310, -3, 620, 6, 3);
        accentGraphics.fill();

        const navGraphics = this._navNode.getComponent(Graphics) ?? this._navNode.addComponent(Graphics);
        navGraphics.clear();
        navGraphics.fillColor = new Color(11, 23, 40, 250);
        navGraphics.roundRect(-NAV_WIDTH / 2, -DETAIL_HEIGHT / 2, NAV_WIDTH, DETAIL_HEIGHT, 20);
        navGraphics.fill();
        navGraphics.lineWidth = 1.6;
        navGraphics.strokeColor = new Color(53, 95, 151, 255);
        navGraphics.roundRect(-NAV_WIDTH / 2, -DETAIL_HEIGHT / 2, NAV_WIDTH, DETAIL_HEIGHT, 20);
        navGraphics.stroke();

        const detailFrame = this.ensureNode(this._contentNode, "DetailFrame");
        this._detailFrameNode = detailFrame;
        detailFrame.setPosition(82, DETAIL_CENTER_Y, 0);
        detailFrame.getComponent(BlockInputEvents) ?? detailFrame.addComponent(BlockInputEvents);
        const detailTransform = detailFrame.getComponent(UITransform) ?? detailFrame.addComponent(UITransform);
        detailTransform.setContentSize(DETAIL_WIDTH, DETAIL_HEIGHT);
        const detailGraphics = detailFrame.getComponent(Graphics) ?? detailFrame.addComponent(Graphics);
        detailGraphics.clear();
        detailGraphics.fillColor = new Color(11, 23, 41, 250);
        detailGraphics.roundRect(-DETAIL_WIDTH / 2, -DETAIL_HEIGHT / 2, DETAIL_WIDTH, DETAIL_HEIGHT, 22);
        detailGraphics.fill();
        detailGraphics.lineWidth = 1.6;
        detailGraphics.strokeColor = new Color(58, 101, 160, 255);
        detailGraphics.roundRect(-DETAIL_WIDTH / 2, -DETAIL_HEIGHT / 2, DETAIL_WIDTH, DETAIL_HEIGHT, 22);
        detailGraphics.stroke();

        this._toolbarNode = this.ensureNode(detailFrame, "Toolbar");
        this._toolbarNode.setPosition(0, DETAIL_HEIGHT / 2 - 30, 0);
        const toolbarTransform = this._toolbarNode.getComponent(UITransform) ?? this._toolbarNode.addComponent(UITransform);
        toolbarTransform.setContentSize(DETAIL_WIDTH - 36, TOOLBAR_BUTTON_HEIGHT);
        this.syncToolbar();

        this._inspectorVisualNode = this.ensureNode(this._contentNode, "InspectorVisualGraph");
        this._inspectorVisualNode.setPosition(82, -82, 0);
        const visualTransform = this._inspectorVisualNode.getComponent(UITransform) ?? this._inspectorVisualNode.addComponent(UITransform);
        visualTransform.setContentSize(HISTORY_GRAPH_WIDTH, INSPECTOR_VISUAL_HEIGHT);
        this._inspectorVisualNode.active = false;

        this._historyFpsGraphNode = this.ensureHistoryGraphNode("HistoryFpsGraph", -4, "FPS");
        this._historyFrameGraphNode = this.ensureHistoryGraphNode("HistoryFrameGraph", -60, "Frame ms");
        this._historyMemoryGraphNode = this.ensureHistoryGraphNode("HistoryMemoryGraph", -116, "Memory MB");
        this.setHistoryGraphsVisible(false);
    }

    private ensureHistoryGraphNode(nodeName: string, posY: number, title: string): Node {
        const graphNode = this.ensureNode(this._contentNode!, nodeName);
        graphNode.setPosition(82, posY, 0);
        const transform = graphNode.getComponent(UITransform) ?? graphNode.addComponent(UITransform);
        transform.setContentSize(HISTORY_GRAPH_WIDTH, HISTORY_GRAPH_HEIGHT);
        this.ensureGraphTitle(graphNode, title);
        return graphNode;
    }

    private ensureGraphTitle(graphNode: Node, title: string): void {
        const labelNode = this.ensureNode(graphNode, "Title");
        labelNode.setPosition(-HISTORY_GRAPH_WIDTH / 2 + 12, HISTORY_GRAPH_HEIGHT / 2 - 11, 0);
        const transform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        transform.setAnchorPoint(0, 0.5);
        transform.setContentSize(88, 14);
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
        this.ensureLabel("TitleLabel", 0, 170, 620, 38, 28, 36, HORIZONTAL_ALIGN_CENTER, VERTICAL_ALIGN_CENTER, true);
        this.ensureLabel("SubtitleLabel", 0, 138, 620, 26, 15, 22, HORIZONTAL_ALIGN_CENTER, VERTICAL_ALIGN_CENTER, false);
        this.ensureLabel("SummaryLabel", 82, 92, 480, 40, 13, 18, HORIZONTAL_ALIGN_LEFT, VERTICAL_ALIGN_TOP, false);
        this.ensureLabel("DetailLabel", 82, -24, 480, 184, 13, 18, HORIZONTAL_ALIGN_LEFT, VERTICAL_ALIGN_TOP, false);
        this.ensureLabel("IssueLabel", 82, -154, 480, 30, 12, 16, HORIZONTAL_ALIGN_LEFT, VERTICAL_ALIGN_TOP, false);
        this.updateLabel("TitleLabel", "运行诊断面板", new Color(244, 247, 252, 255));
        this.updateLabel("SubtitleLabel", "Runtime Inspector Panel：性能、规则、日志、框架、资源、UI、网络、内存与问题", new Color(175, 197, 226, 255));
        this._summaryLabel = this.findLabel("SummaryLabel");
        this._detailLabel = this.findLabel("DetailLabel");
        this._issueLabel = this.findLabel("IssueLabel");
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

    private syncNavigation(): void {
        if (!this._navNode) {
            return;
        }

        const startY = (DEBUG_TOPICS.length - 1) * (NAV_BUTTON_HEIGHT + NAV_BUTTON_GAP) / 2;
        DEBUG_TOPICS.forEach((topic, index) => {
            const buttonNode = this.ensureNode(this._navNode!, `Nav_${topic.id}`);
            buttonNode.setPosition(0, startY - index * (NAV_BUTTON_HEIGHT + NAV_BUTTON_GAP), 0);
            buttonNode.getComponent(BlockInputEvents) ?? buttonNode.addComponent(BlockInputEvents);

            const transform = buttonNode.getComponent(UITransform) ?? buttonNode.addComponent(UITransform);
            transform.setContentSize(NAV_BUTTON_WIDTH, NAV_BUTTON_HEIGHT);

            const labelNode = this.ensureNode(buttonNode, "Label");
            const labelTransform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
            labelTransform.setContentSize(NAV_BUTTON_WIDTH - 18, NAV_BUTTON_HEIGHT - 4);
            labelNode.setPosition(0, 0, 0);

            const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
            label.string = topic.label;
            label.fontSize = 12;
            label.lineHeight = 15;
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

    private syncCloseButton(): void {
        if (!this._panelNode) {
            return;
        }

        const closeButtonNode = this.ensureNode(this._panelNode, "CloseButton");
        closeButtonNode.setPosition(316, 204, 0);
        closeButtonNode.getComponent(BlockInputEvents) ?? closeButtonNode.addComponent(BlockInputEvents);

        const transform = closeButtonNode.getComponent(UITransform) ?? closeButtonNode.addComponent(UITransform);
        transform.setContentSize(82, 32);

        const graphics = closeButtonNode.getComponent(Graphics) ?? closeButtonNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(27, 45, 72, 255);
        graphics.roundRect(-41, -16, 82, 32, 10);
        graphics.fill();
        graphics.lineWidth = 1.6;
        graphics.strokeColor = new Color(119, 174, 240, 255);
        graphics.roundRect(-41, -16, 82, 32, 10);
        graphics.stroke();

        const labelNode = this.ensureNode(closeButtonNode, "Label");
        const labelTransform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        labelTransform.setContentSize(64, 22);
        labelNode.setPosition(0, 0, 0);

        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.string = "关闭";
        label.fontSize = 15;
        label.lineHeight = 19;
        label.enableWrapText = false;
        label.overflow = Label.Overflow.CLAMP;
        label.horizontalAlign = HORIZONTAL_ALIGN_CENTER;
        label.verticalAlign = VERTICAL_ALIGN_CENTER;
        label.color = new Color(239, 245, 253, 255);

        closeButtonNode.active = this.createContext?.closePolicy?.allowManualClose !== false;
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
            case "export":
                this.exportInspectorReport();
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
            this._detailScrollHint = "已导出到控制台";
            this.updateIssueLabelScrollHint();
        } catch (error) {
            console.error("[fl-profiler-report] export failed", error);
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
            this.applySnapshotToLabels();
        } catch (error) {
            this._inspectorSnapshot = null;
            this._snapshot = null;
            this._profilerSnapshot = null;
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
        this._summaryLabel.string = this._selectedTopicId === "history"
            ? `采样 #${snapshot.sequence}  ${this.formatDuration(snapshot.uptimeMs)}  FPS ${profiler?.frame.currentFps.toFixed(0) ?? "-"}  ${profiler?.frame.currentFrameMs.toFixed(1) ?? "-"}ms  Log E${logSummary?.errorCount ?? 0}/W${logSummary?.warnCount ?? 0}`
            : this._selectedTopicId === "logs"
                ? [
                    `Log Console  ${this.formatLogPanelMode(this._logPanelMode)}  |  tap Logs tab to cycle`,
                    `Total ${logSummary?.totalCount ?? 0}  Visible ${logSummary?.visibleCount ?? 0}  E${logSummary?.errorCount ?? 0}/W${logSummary?.warnCount ?? 0}`
                ].join("\n")
            : [
                `采样 #${snapshot.sequence}  运行 ${this.formatDuration(snapshot.uptimeMs)}  FPS ${profiler?.frame.currentFps.toFixed(0) ?? "-"}  ${profiler?.frame.currentFrameMs.toFixed(1) ?? "-"}ms`,
                `${profiler ? this.formatRenderSummary(profiler) : "Render -"}  Log E${logSummary?.errorCount ?? 0}/W${logSummary?.warnCount ?? 0}`
            ].join("\n");
        this._summaryLabel.color = new Color(226, 238, 249, 255);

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

    private applyErrorToLabels(error: unknown): void {
        if (this._summaryLabel) {
            this._summaryLabel.string = "诊断模块采集失败。";
            this._summaryLabel.color = new Color(255, 150, 136, 255);
        }
        if (this._detailLabel) {
            this.applyDetailText(error instanceof Error ? error.message : String(error), true);
            this._detailLabel.color = new Color(255, 202, 194, 255);
        }
        if (this._issueLabel) {
            this._issueLabel.string = "请查看控制台错误堆栈。";
            this._issueLabel.color = new Color(255, 199, 116, 255);
        }
        this.syncHistoryGraphs(null);
        this.clearInspectorVisual();
    }

    private buildSelectedTopicDetail(snapshot: RuntimeSnapshot): string {
        void snapshot;
        if (this._selectedTopicId === "history") {
            return this.buildHistoryDetail();
        }

        const panel = this.findInspectorPanel(this._selectedTopicId);
        if (!panel) {
            return "当前 Inspector panel 没有采集结果。";
        }

        if (panel.id === "logs") {
            return `${this.buildInspectorPanelDetail(panel)}\n\n${this.buildLogsDetail()}`;
        }

        return this.buildInspectorPanelDetail(panel);
    }

    private findInspectorPanel(panelId: string): RuntimeProfilerInspectorPanel | null {
        return this._inspectorSnapshot?.panels.find((panel) => panel.id === panelId) ?? null;
    }

    private buildInspectorPanelDetail(panel: RuntimeProfilerInspectorPanel): string {
        const lines: string[] = [
            `${panel.title} / ${panel.source}`,
            `Severity ${panel.severity}  Alerts ${panel.alertCount}  Issues ${panel.issueCount}`,
            panel.summary,
            ""
        ];

        if (panel.entries.length > 0) {
            lines.push("Metrics");
            lines.push(...panel.entries.map((entry) => {
                const severity = entry.severity && entry.severity !== "ok" ? ` [${entry.severity}]` : "";
                const detail = entry.detail ? `  ${entry.detail}` : "";
                return `- ${entry.label}: ${this.formatPanelValue(entry.value, entry.unit)}${severity}${detail}`;
            }));
            lines.push("");
        }

        if (panel.lines.length > 0) {
            lines.push("Details");
            lines.push(...panel.lines);
        } else {
            lines.push("Details", "- No detail lines.");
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
            "框架模块链",
            moduleLines.length > 0 ? moduleLines.join("\n") : "暂无模块。",
            "",
            "性能概览",
            this._profilerSnapshot
                ? [
                    `FPS ${this._profilerSnapshot.frame.currentFps.toFixed(0)} / AVG ${this._profilerSnapshot.frame.averageFps.toFixed(0)} / ${this._profilerSnapshot.frame.currentFrameMs.toFixed(1)}ms`,
                    this.formatRenderSummary(this._profilerSnapshot),
                    `Logs ${this._profilerSnapshot.logSummary.totalCount} / W${this._profilerSnapshot.logSummary.warnCount} / E${this._profilerSnapshot.logSummary.errorCount}`,
                    `Timeline ${this._profilerSnapshot.timelineSummary.totalCount} / W${this._profilerSnapshot.timelineSummary.warningCount} / E${this._profilerSnapshot.timelineSummary.errorCount}`,
                    `Resources ${this._profilerSnapshot.resourceSummary.totalCount} / CPU ${this.formatBytes(this._profilerSnapshot.resourceSummary.totalSizeBytes)} / GPU ${this.formatBytes(this._profilerSnapshot.resourceSummary.totalGpuMemoryBytes)}`
                ].join("\n")
                : "RuntimeProfilerModule 尚未采集。",
            "",
            "诊断区块",
            sectionLines.length > 0 ? sectionLines.join("\n") : "暂无区块。"
        ].join("\n");
    }

    private buildRenderDetail(): string {
        const snapshot = this._profilerSnapshot;
        if (!snapshot) {
            return "RuntimeProfilerModule 尚未采集渲染数据。";
        }

        const render = snapshot.render;
        const lines = [
            "Frame",
            `FPS 当前 ${snapshot.frame.currentFps.toFixed(0)} / 平均 ${snapshot.frame.averageFps.toFixed(0)} / 最低 ${snapshot.frame.minFps.toFixed(0)} / 最高 ${snapshot.frame.maxFps.toFixed(0)}`,
            `Frame 当前 ${snapshot.frame.currentFrameMs.toFixed(1)}ms / 平均 ${snapshot.frame.averageFrameMs.toFixed(1)}ms / 最大 ${snapshot.frame.maxFrameMs.toFixed(1)}ms`,
            `慢帧 ${snapshot.frame.slowFrameCount} / ${(snapshot.frame.slowFrameRatio * 100).toFixed(1)}% / 阈值 ${snapshot.settings.slowFrameThresholdMs}ms`,
            "",
            "Render"
        ];

        if (!render.supported) {
            lines.push("当前引擎适配层未提供渲染采样器。");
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
            return "RuntimeProfilerModule 尚未采集历史帧数据。";
        }

        const samples = snapshot.frame.samples.slice(-HISTORY_SAMPLE_COUNT);
        const slowSamples = samples.filter((sample) => sample.deltaMs >= snapshot.settings.slowFrameThresholdMs);
        const latestTrend = snapshot.trends[snapshot.trends.length - 1];
        const gpuMemory = latestTrend?.gpuMemoryBytes;
        const jsMemory = latestTrend?.jsMemoryBytes;

        return [
            `最近 ${samples.length} 帧  FPS ${snapshot.frame.currentFps.toFixed(0)} / 均 ${snapshot.frame.averageFps.toFixed(0)} / 低 ${snapshot.frame.minFps.toFixed(0)} / 高 ${snapshot.frame.maxFps.toFixed(0)}`,
            `Frame ${snapshot.frame.currentFrameMs.toFixed(1)}ms / 均 ${snapshot.frame.averageFrameMs.toFixed(1)}ms / 最大 ${snapshot.frame.maxFrameMs.toFixed(1)}ms  慢帧 ${slowSamples.length}/${samples.length}`,
            `Memory JS ${this.formatBytes(jsMemory)} / GPU ${this.formatBytes(gpuMemory)}  趋势 ${snapshot.trends.length} 次`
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
            lines.push("- 暂无指标。");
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
                return "Warn+Error";
            case "error":
                return "Error";
            default:
                return "Latest";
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
            return "当前没有 RuntimeDiagnosticsIssue 或 RuntimeHealth 告警。";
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
            return "问题摘要：暂无 issue。";
        }

        const digestItems = [
            ...runtimeAlerts.slice(0, 2).map((alert) => `[${alert.severity}] ${alert.source}`),
            ...snapshot.issues.slice(0, 2).map((issue) => `[${issue.severity}] ${issue.source}`)
        ].slice(0, 3);
        return `问题摘要：${digestItems.join("  /  ")}`;
    }

    private summarizeSectionData(sectionId: string, data: unknown): string[] {
        const record = this.asRecord(data);
        if (record && record.initialized === false) {
            return [`模块未初始化: ${String(record.moduleName ?? sectionId)}`];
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
            return ["暂无框架模块。"];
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
            `资源: 总${String(summary?.assetCount ?? 0)} 活跃${String(summary?.activeAssetCount ?? 0)} 保留${String(summary?.retainedAssetCount ?? 0)} 空闲${String(summary?.idleAssetCount ?? 0)}`,
            `Bundle: 总${String(summary?.bundleCount ?? 0)} 已加载${String(summary?.loadedBundleCount ?? 0)} 可卸载${String(summary?.unloadableBundleCount ?? 0)} 阻塞${blockedBundles.length}`,
            `Scope: ${scopeInfos.length}  backend idle: ${String(summary?.backendRetainedIdleAssetCount ?? 0)}`
        ];
        if (blockedBundles.length > 0) {
            lines.push(`阻塞 Bundle: ${blockedBundles.slice(0, 4).map(String).join(" / ")}`);
        }
        lines.push("", "Top Assets");
        lines.push(...assetGraph.slice(0, 6).map((item, index) => {
            const asset = this.asRecord(item);
            return `${index + 1}. ${String(asset?.assetName ?? asset?.assetKey ?? "unknown")}  ${String(asset?.state ?? "-")}  ref=${String(asset?.refCount ?? 0)}  scope=${this.arrayLength(asset?.ownerScopeIds)}`;
        }));
        if (assetGraph.length === 0) {
            lines.push("- 暂无资源记录");
        }
        lines.push("", "Bundles");
        lines.push(...bundleGraph.slice(0, 4).map((item, index) => {
            const bundle = this.asRecord(item);
            return `${index + 1}. ${String(bundle?.bundleName ?? "unknown")}  ref=${String(bundle?.refCount ?? 0)}  active=${this.arrayLength(bundle?.activeAssetKeys)}  unloadable=${String(bundle?.isUnloadable ?? false)}`;
        }));
        if (bundleGraph.length === 0) {
            lines.push("- 暂无 Bundle 记录");
        }
        lines.push("", "Scopes");
        lines.push(...scopeInfos.slice(0, 4).map((item, index) => {
            const scope = this.asRecord(item);
            return `${index + 1}. ${String(scope?.name ?? scope?.id ?? "scope")}  disposed=${String(scope?.isDisposed ?? false)}  assets=${this.arrayLength(scope?.assetKeys)}`;
        }));
        if (scopeInfos.length === 0) {
            lines.push("- 暂无资源作用域");
        }
        return lines;
    }

    private summarizeUIData(record: Record<string, unknown> | null): string[] {
        const groups = Array.isArray(record?.groups) ? record.groups : [];
        const ctrls = Array.isArray(record?.loadedUICtrls) ? record.loadedUICtrls : [];
        const loadingIds = Array.isArray(record?.loadingUIIds) ? record.loadingUIIds : [];
        const releaseOnLoadIds = Array.isArray(record?.releaseOnLoadUIIds) ? record.releaseOnLoadUIIds : [];
        const lines = [
            `UI: 分组${String(record?.uiGroupCount ?? groups.length)} 已加载${String(record?.loadedUICtrlCount ?? ctrls.length)} 加载中${loadingIds.length} 待关${releaseOnLoadIds.length}`,
            `Freeze backend: ${String(record?.freezeBackendReady ?? false)}`,
            "",
            "Groups"
        ];
        lines.push(...groups.slice(0, 8).map((item, index) => {
            const group = this.asRecord(item);
            return `${index + 1}. ${String(group?.name ?? "Group")} depth=${String(group?.depth ?? "?")} count=${String(group?.uiCtrlCount ?? "?")} top=${String(group?.currentAssetName ?? "-")}`;
        }));
        if (groups.length === 0) {
            lines.push("- 暂无 UI 分组");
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
            lines.push("- 暂无已打开 UI");
        }
        if (loadingIds.length > 0) {
            lines.push("", `Loading: ${loadingIds.slice(0, 8).map(String).join(" / ")}`);
        }
        return lines;
    }

    private summarizeProcedureData(record: Record<string, unknown> | null): string[] {
        const procedures = Array.isArray(record?.procedures) ? record.procedures : [];
        const lines = [
            `流程: initialized=${String(record?.initialized ?? false)} running=${String(record?.running ?? false)} count=${String(record?.procedureCount ?? procedures.length)}`,
            `当前: ${String(record?.currentProcedureName ?? "-")}  stay=${this.formatSeconds(Number(record?.currentProcedureStayTime ?? 0))}`,
            "",
            "Registered"
        ];
        lines.push(...procedures.slice(0, 12).map((item, index) => {
            const procedure = this.asRecord(item);
            const prefix = this.truthy(procedure?.current) ? "*" : " ";
            return `${prefix} ${index + 1}. ${String(procedure?.name ?? "unknown")}`;
        }));
        if (procedures.length === 0) {
            lines.push("- 暂无流程，可能尚未 initialize()");
        }
        return lines;
    }

    private summarizeEntityData(record: Record<string, unknown> | null): string[] {
        const groups = Array.isArray(record?.groups) ? record.groups : [];
        const entities = Array.isArray(record?.entities) ? record.entities : [];
        const loadingIds = Array.isArray(record?.loadingEntityIds) ? record.loadingEntityIds : [];
        const lines = [
            `实体: 分组${String(record?.entityGroupCount ?? groups.length)} 已加载${String(record?.entityCount ?? entities.length)} 加载中${loadingIds.length}`,
            "",
            "Groups"
        ];
        lines.push(...groups.slice(0, 6).map((item, index) => {
            const group = this.asRecord(item);
            return `${index + 1}. ${String(group?.name ?? "Group")} count=${String(group?.entityCount ?? 0)} cap=${String(group?.instanceCapacity ?? "-")} expire=${String(group?.instanceExpireTime ?? "-")}s`;
        }));
        if (groups.length === 0) {
            lines.push("- 暂无实体分组");
        }
        lines.push("", "Entities");
        lines.push(...entities.slice(0, 10).map((item, index) => {
            const entity = this.asRecord(item);
            return `${index + 1}. #${String(entity?.entityId ?? "?")} ${String(entity?.assetName ?? "unknown")} @${String(entity?.groupName ?? "?")} status=${String(entity?.status ?? "-")} child=${this.arrayLength(entity?.childEntityIds)}`;
        }));
        if (entities.length === 0) {
            lines.push("- 暂无实体");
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
            `网络: 通道${String(record?.channelCount ?? channels.length)} 待重连${String(record?.pendingReconnectCount ?? pendingReconnects.length)} reconnect=${String(record?.reconnectPolicyEnabled ?? false)}`,
            "",
            "Channels"
        ];
        lines.push(...channels.slice(0, 8).map((item, index) => {
            const channel = this.asRecord(item);
            return `${index + 1}. #${String(channel?.channelId ?? "?")} ${String(channel?.state ?? "-")} active=${String(channel?.active ?? false)} connected=${String(channel?.isConnected ?? false)} send=${String(channel?.sendMsgCount ?? 0)} recv=${String(channel?.receiveMsgCount ?? 0)} pending=${String(channel?.pendingSendMsgCount ?? 0)}`;
        }));
        if (channels.length === 0) {
            lines.push("- 暂无网络通道");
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
            `对象池: 池${String(record?.poolCount ?? pools.length)} 对象${String(record?.objectCount ?? 0)} 可释放${String(record?.canReleaseObjectCount ?? 0)}`,
            "",
            "Pools"
        ];
        lines.push(...pools.slice(0, 12).map((item, index) => {
            const pool = this.asRecord(item);
            return `${index + 1}. ${String(pool?.name ?? pool?.fullName ?? "pool")} type=${String(pool?.objectTypeName ?? "-")} count=${String(pool?.count ?? 0)} free=${String(pool?.canReleaseCount ?? 0)} cap=${String(pool?.capacity ?? "-")} prio=${String(pool?.priority ?? "-")}`;
        }));
        if (pools.length === 0) {
            lines.push("- 暂无对象池");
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
            return "unsupported";
        }

        return `DC ${this.formatCount(render.drawCalls)} / Tri ${this.formatCount(render.triangles)} / Vtx ${this.formatCount(render.vertices)} / GPU ${this.formatBytes(this.resolveGpuMemoryTotal(render.textureMemoryBytes, render.bufferMemoryBytes))}`;
    }

    private resolveGpuMemoryTotal(textureMemoryBytes?: number, bufferMemoryBytes?: number): number | undefined {
        if (typeof textureMemoryBytes !== "number" && typeof bufferMemoryBytes !== "number") {
            return undefined;
        }

        return (textureMemoryBytes ?? 0) + (bufferMemoryBytes ?? 0);
    }

    private formatProfilerMemorySummary(snapshot: RuntimeProfilerSnapshot): string {
        if (!snapshot.memory.supported) {
            return "unsupported";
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
            return value ? "true" : "false";
        }

        return value == null ? "-" : value;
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
                message: `RuntimeDiagnosticsIssue ${snapshot.issues.length} 条，查看下方诊断列表。`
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
            const graphics = buttonNode.getComponent(Graphics) ?? buttonNode.addComponent(Graphics);
            graphics.clear();
            graphics.fillColor = selected ? new Color(36, 69, 112, 255) : new Color(13, 28, 49, 255);
            graphics.roundRect(-NAV_BUTTON_WIDTH / 2, -NAV_BUTTON_HEIGHT / 2, NAV_BUTTON_WIDTH, NAV_BUTTON_HEIGHT, 12);
            graphics.fill();
            graphics.lineWidth = selected ? 2 : 1.2;
            graphics.strokeColor = selected ? new Color(255, 199, 98, 255) : new Color(55, 101, 164, 255);
            graphics.roundRect(-NAV_BUTTON_WIDTH / 2, -NAV_BUTTON_HEIGHT / 2, NAV_BUTTON_WIDTH, NAV_BUTTON_HEIGHT, 12);
            graphics.stroke();

            const label = buttonNode.getChildByName("Label")?.getComponent(Label) ?? null;
            if (label) {
                label.color = selected ? new Color(255, 238, 196, 255) : new Color(225, 235, 248, 255);
                label.isBold = selected;
            }
        }
    }

    private refreshToolbarVisuals(): void {
        for (const [action, buttonNode] of this._toolbarButtonNodes) {
            const graphics = buttonNode.getComponent(Graphics) ?? buttonNode.addComponent(Graphics);
            graphics.clear();
            graphics.fillColor = new Color(14, 31, 54, 245);
            graphics.roundRect(-TOOLBAR_BUTTON_WIDTH / 2, -TOOLBAR_BUTTON_HEIGHT / 2, TOOLBAR_BUTTON_WIDTH, TOOLBAR_BUTTON_HEIGHT, 10);
            graphics.fill();
            graphics.lineWidth = 1.2;
            graphics.strokeColor = action === "export" ? new Color(255, 199, 98, 255) : new Color(64, 116, 178, 255);
            graphics.roundRect(-TOOLBAR_BUTTON_WIDTH / 2, -TOOLBAR_BUTTON_HEIGHT / 2, TOOLBAR_BUTTON_WIDTH, TOOLBAR_BUTTON_HEIGHT, 10);
            graphics.stroke();

            const label = buttonNode.getChildByName("Label")?.getComponent(Label) ?? null;
            if (label) {
                label.string = this.resolveToolbarLabel(action);
                label.color = action === "export" ? new Color(255, 238, 196, 255) : new Color(222, 235, 250, 255);
                label.isBold = action === "export";
            }
        }
    }

    private resolveToolbarLabel(action: ToolbarAction): string {
        switch (action) {
            case "filter":
                return this._detailFilterMode === "all" ? "全部" : this._detailFilterMode === "warn" ? "警告" : "错误";
            case "search": {
                const text = this.getCurrentSearchText();
                return text ? `搜:${this.truncateText(text, 4)}` : "搜索";
            }
            case "pagePrev":
                return "上页";
            case "pageNext":
                return "下页";
            case "export":
                return "导出";
        }
    }

    private syncHistoryGraphs(snapshot: RuntimeProfilerSnapshot | null): void {
        const visible = this._selectedTopicId === "history" && snapshot != null;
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
        const visual = this.getSelectedInspectorVisual();
        if (!visual || this._selectedTopicId === "history") {
            this.clearInspectorVisual();
            return;
        }

        if (!this._inspectorVisualNode) {
            return;
        }

        this._inspectorVisualNode.active = true;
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
                this.drawInspectorTableHint(this._inspectorVisualNode, visual);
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
    }

    private getSelectedInspectorVisual(): RuntimeProfilerInspectorVisual | null {
        if (this._selectedTopicId === "history") {
            return null;
        }
        const panel = this.findInspectorPanel(this._selectedTopicId);
        const visuals = panel?.visuals ?? [];
        return visuals.find((visual) => visual.kind === "resourceGraph")
            ?? visuals.find((visual) => visual.kind === "sparkline" || visual.kind === "barChart")
            ?? visuals[0]
            ?? null;
    }

    private drawInspectorChartVisual(graphNode: Node, visual: RuntimeProfilerInspectorVisual): void {
        const graphics = this.prepareInspectorVisualCanvas(graphNode);
        const series = visual.series?.filter((item) => item.points.length > 0).slice(0, 2) ?? [];
        if (series.length === 0) {
            this.drawInspectorVisualEmpty(graphics, "No chart data");
            return;
        }

        const graphWidth = HISTORY_GRAPH_WIDTH - 26;
        const graphHeight = INSPECTOR_VISUAL_HEIGHT - 30;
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
        const nodes = visual.nodes?.slice(0, 18) ?? [];
        const edges = visual.edges?.slice(0, 28) ?? [];
        if (nodes.length === 0) {
            this.drawInspectorVisualEmpty(graphics, "No resource graph");
            return;
        }

        const positions = new Map<string, { x: number; y: number }>();
        const ownerNodes = nodes.filter((node) => node.kind === "owner");
        const dependencyNodes = nodes.filter((node) => node.kind === "dependency");
        const resourceNodes = nodes.filter((node) => node.kind !== "owner" && node.kind !== "dependency");
        this.layoutGraphColumn(ownerNodes, positions, -172);
        this.layoutGraphColumn(resourceNodes, positions, 0);
        this.layoutGraphColumn(dependencyNodes, positions, 172);

        graphics.lineWidth = 1.2;
        graphics.strokeColor = new Color(76, 131, 196, 150);
        for (const edge of edges) {
            const from = positions.get(edge.from);
            const to = positions.get(edge.to);
            if (!from || !to) {
                continue;
            }
            graphics.moveTo(from.x, from.y);
            graphics.lineTo(to.x, to.y);
            graphics.stroke();
        }

        for (const node of nodes) {
            const position = positions.get(node.id);
            if (!position) {
                continue;
            }
            graphics.fillColor = node.kind === "owner"
                ? new Color(255, 199, 96, 240)
                : node.kind === "dependency"
                    ? new Color(112, 196, 240, 230)
                    : this.resolveGraphNodeColor(node);
            graphics.circle(position.x, position.y, node.kind === "owner" ? 8 : 6);
            graphics.fill();
        }
    }

    private drawInspectorTableHint(graphNode: Node, visual: RuntimeProfilerInspectorVisual): void {
        const graphics = this.prepareInspectorVisualCanvas(graphNode);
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
        graphics.fillColor = new Color(4, 10, 20, 235);
        graphics.roundRect(-HISTORY_GRAPH_WIDTH / 2, -INSPECTOR_VISUAL_HEIGHT / 2, HISTORY_GRAPH_WIDTH, INSPECTOR_VISUAL_HEIGHT, 10);
        graphics.fill();
        graphics.lineWidth = 1.2;
        graphics.strokeColor = new Color(40, 79, 126, 255);
        graphics.roundRect(-HISTORY_GRAPH_WIDTH / 2, -INSPECTOR_VISUAL_HEIGHT / 2, HISTORY_GRAPH_WIDTH, INSPECTOR_VISUAL_HEIGHT, 10);
        graphics.stroke();
        return graphics;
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
        const top = INSPECTOR_VISUAL_HEIGHT / 2 - 24;
        const step = Math.min(26, (INSPECTOR_VISUAL_HEIGHT - 44) / count);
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
        return seriesIndex === 0 ? new Color(106, 231, 147, 255) : new Color(102, 212, 245, 255);
    }

    private resolveGraphNodeColor(node: RuntimeProfilerInspectorGraphNode): Color {
        if (node.severity === "error") {
            return new Color(255, 121, 105, 255);
        }
        if (node.severity === "warning") {
            return new Color(255, 198, 96, 255);
        }
        return new Color(106, 231, 147, 240);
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

        const paddingX = 10;
        const paddingY = 6;
        const availableWidth = HISTORY_GRAPH_WIDTH - paddingX * 2;
        const availableHeight = HISTORY_GRAPH_HEIGHT - paddingY * 2;
        const sampleCount = Math.max(1, values.length);
        const barWidth = Math.max(2, availableWidth / HISTORY_SAMPLE_COUNT - 1);
        const firstX = -HISTORY_GRAPH_WIDTH / 2 + paddingX;
        const baseY = -HISTORY_GRAPH_HEIGHT / 2 + paddingY;
        const range = Math.max(1, maxValue - minValue);

        if (mode === "frame" && slowFrameThresholdMs > minValue && slowFrameThresholdMs < maxValue) {
            const thresholdY = baseY + availableHeight * this.clampNumber((slowFrameThresholdMs - minValue) / range, 0, 1);
            graphics.lineWidth = 1;
            graphics.strokeColor = new Color(255, 121, 105, 150);
            graphics.moveTo(-HISTORY_GRAPH_WIDTH / 2 + paddingX, thresholdY);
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
        this._detailRawText = rawText;
        if (resetScroll) {
            this._detailScrollOffset = 0;
        }

        const lines = this.buildRenderableDetailLines(rawText);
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
        if (this._selectedTopicId === "history") {
            labelNode.setPosition(82, 50, 0);
            transform.setContentSize(480, 48);
            this._detailLabel.fontSize = 11;
            this._detailLabel.lineHeight = 14;
            this._detailLabel.enableWrapText = false;
            return;
        }

        if (this.getSelectedInspectorVisual() != null) {
            labelNode.setPosition(82, 42, 0);
            transform.setContentSize(480, 80);
            this._detailLabel.fontSize = 11;
            this._detailLabel.lineHeight = 14;
            this._detailLabel.enableWrapText = false;
            return;
        }

        labelNode.setPosition(82, -24, 0);
        transform.setContentSize(480, 184);
        this._detailLabel.fontSize = 13;
        this._detailLabel.lineHeight = 18;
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

        return lines.length > 0 ? lines : ["无匹配内容。"];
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
            || normalizedLine.includes("[error]");
    }

    private getCurrentSearchHints(): readonly string[] {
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
            return `正文 上${hiddenTop}行 / 下${hiddenBottom}行`;
        }
        if (hiddenTop > 0) {
            return `正文 上${hiddenTop}行`;
        }
        return `正文 下${hiddenBottom}行`;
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
        const width = transform?.contentSize.width ?? 480;
        const fontSize = this._detailLabel?.fontSize ?? 13;
        return this.clampNumber(Math.floor(width / Math.max(6, fontSize * 0.54)), 44, 76);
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
        if (this.createContext?.closePolicy?.allowManualClose === false) {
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
