import {
    _decorator,
    BlockInputEvents,
    Color,
    Graphics,
    Label,
    Node,
    UIRenderer,
    UITransform
} from "cc";
import {
    applyMaskVisual,
    bindMaskClose,
    CocosUICtrl,
    ensureMaskNode,
    FLFrameworkLaunch,
    RuntimeDiagnosticsModule,
    ui
} from "fl-framework";

const { ccclass } = _decorator;

type RuntimeSnapshot = ReturnType<RuntimeDiagnosticsModule["captureSnapshot"]>;
type RuntimeSection = RuntimeSnapshot["sections"][number];

const REFRESH_INTERVAL_SECONDS = 0.5;
const PANEL_WIDTH = 780;
const PANEL_HEIGHT = 500;
const CONTENT_WIDTH = 704;
const CONTENT_HEIGHT = 400;
const NAV_WIDTH = 142;
const DETAIL_WIDTH = 514;
const DETAIL_HEIGHT = 280;
const NAV_BUTTON_WIDTH = 118;
const NAV_BUTTON_HEIGHT = 30;
const NAV_BUTTON_GAP = 8;
const HORIZONTAL_ALIGN_LEFT = 0;
const HORIZONTAL_ALIGN_CENTER = 1;
const VERTICAL_ALIGN_TOP = 0;
const VERTICAL_ALIGN_CENTER = 1;

const DEBUG_TOPICS = [
    { id: "overview", label: "总览", sectionId: null },
    { id: "framework", label: "框架", sectionId: "framework" },
    { id: "asset", label: "资源", sectionId: "asset" },
    { id: "ui", label: "UI", sectionId: "ui" },
    { id: "entity", label: "实体", sectionId: "entity" },
    { id: "network", label: "网络", sectionId: "network" },
    { id: "objectPool", label: "对象池", sectionId: "objectPool" },
    { id: "memory", label: "内存", sectionId: null },
    { id: "issues", label: "问题", sectionId: null }
] as const;

type DebugTopicId = typeof DEBUG_TOPICS[number]["id"];

@ccclass("TemplateDebugUICtrl")
export class TemplateDebugUICtrl extends CocosUICtrl {
    private _maskNode: Node | null = null;
    private _panelNode: Node | null = null;
    private _contentNode: Node | null = null;
    private _navNode: Node | null = null;
    private _closeButtonNode: Node | null = null;
    private _summaryLabel: Label | null = null;
    private _detailLabel: Label | null = null;
    private _issueLabel: Label | null = null;
    private _snapshot: RuntimeSnapshot | null = null;
    private _selectedTopicId: DebugTopicId = "overview";
    private _refreshElapsedSeconds = REFRESH_INTERVAL_SECONDS;
    private readonly _topicButtonNodes = new Map<DebugTopicId, Node>();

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
        void userData;
        this.normalizeRendererMaterials();
        this.syncDebugStructure();
        this.bindInteractions();
        this.refreshSnapshot(true);
    }

    override onShow(userData?: Object): void {
        super.onShow(userData);
        this.normalizeRendererMaterials();
        this.syncDebugStructure();
        this.bindInteractions();
        this.refreshSnapshot(true);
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

        this._maskNode = ensureMaskNode(this.node, "Mask");
        this._panelNode = this.ensureNode(this.node, "Panel");
        this._contentNode = this.ensureNode(this._panelNode, "Content");
        this._navNode = this.ensureNode(this._contentNode, "Nav");

        this._maskNode.setSiblingIndex(0);
        this._panelNode.setSiblingIndex(1);
        this._panelNode.getComponent(BlockInputEvents) ?? this._panelNode.addComponent(BlockInputEvents);

        applyMaskVisual(this._maskNode, this.createContext?.maskPolicy, this.node);
        this.configureLayout();
        this.syncPanelChrome();
        this.syncLabels();
        this.syncNavigation();
        this.syncCloseButton();
        this.refreshNavigationVisuals();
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
        this._navNode.setPosition(-280, -4, 0);
    }

    private syncPanelChrome(): void {
        if (!this._panelNode || !this._contentNode || !this._navNode) {
            return;
        }

        const graphics = this._panelNode.getComponent(Graphics) ?? this._panelNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(8, 17, 30, 248);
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
        navGraphics.fillColor = new Color(11, 23, 40, 232);
        navGraphics.roundRect(-NAV_WIDTH / 2, -DETAIL_HEIGHT / 2, NAV_WIDTH, DETAIL_HEIGHT, 20);
        navGraphics.fill();
        navGraphics.lineWidth = 1.6;
        navGraphics.strokeColor = new Color(53, 95, 151, 255);
        navGraphics.roundRect(-NAV_WIDTH / 2, -DETAIL_HEIGHT / 2, NAV_WIDTH, DETAIL_HEIGHT, 20);
        navGraphics.stroke();

        const detailFrame = this.ensureNode(this._contentNode, "DetailFrame");
        detailFrame.setPosition(82, -4, 0);
        const detailTransform = detailFrame.getComponent(UITransform) ?? detailFrame.addComponent(UITransform);
        detailTransform.setContentSize(DETAIL_WIDTH, DETAIL_HEIGHT);
        const detailGraphics = detailFrame.getComponent(Graphics) ?? detailFrame.addComponent(Graphics);
        detailGraphics.clear();
        detailGraphics.fillColor = new Color(11, 23, 41, 232);
        detailGraphics.roundRect(-DETAIL_WIDTH / 2, -DETAIL_HEIGHT / 2, DETAIL_WIDTH, DETAIL_HEIGHT, 22);
        detailGraphics.fill();
        detailGraphics.lineWidth = 1.6;
        detailGraphics.strokeColor = new Color(58, 101, 160, 255);
        detailGraphics.roundRect(-DETAIL_WIDTH / 2, -DETAIL_HEIGHT / 2, DETAIL_WIDTH, DETAIL_HEIGHT, 22);
        detailGraphics.stroke();
    }

    private syncLabels(): void {
        if (!this._contentNode) {
            return;
        }

        this.ensureLabel("TitleLabel", 0, 170, 620, 38, 28, 36, HORIZONTAL_ALIGN_CENTER, VERTICAL_ALIGN_CENTER, true);
        this.ensureLabel("SubtitleLabel", 0, 138, 620, 26, 15, 22, HORIZONTAL_ALIGN_CENTER, VERTICAL_ALIGN_CENTER, false);
        this.ensureLabel("SummaryLabel", 82, 96, 514, 56, 14, 20, HORIZONTAL_ALIGN_LEFT, VERTICAL_ALIGN_TOP, false);
        this.ensureLabel("DetailLabel", 82, 58, 480, 214, 14, 20, HORIZONTAL_ALIGN_LEFT, VERTICAL_ALIGN_TOP, false);
        this.ensureLabel("IssueLabel", 82, -114, 480, 54, 13, 18, HORIZONTAL_ALIGN_LEFT, VERTICAL_ALIGN_TOP, false);
        this.updateLabel("TitleLabel", "运行诊断面板", new Color(244, 247, 252, 255));
        this.updateLabel("SubtitleLabel", "RuntimeDiagnosticsModule 聚合快照：框架、资源、UI、实体、网络、对象池、内存与问题", new Color(175, 197, 226, 255));
        this._summaryLabel = this.findLabel("SummaryLabel");
        this._detailLabel = this.findLabel("DetailLabel");
        this._issueLabel = this.findLabel("IssueLabel");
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
            label.fontSize = 14;
            label.lineHeight = 18;
            label.enableWrapText = false;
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
        label.horizontalAlign = HORIZONTAL_ALIGN_CENTER;
        label.verticalAlign = VERTICAL_ALIGN_CENTER;
        label.color = new Color(239, 245, 253, 255);

        closeButtonNode.active = this.createContext?.closePolicy?.allowManualClose !== false;
        this._closeButtonNode = closeButtonNode;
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

        for (const buttonNode of this._topicButtonNodes.values()) {
            buttonNode.off(Node.EventType.TOUCH_END, this.onTopicButtonTap, this);
        }
    }

    private readonly onTopicButtonTap = (event?: unknown): void => {
        const currentTarget = (event as { currentTarget?: Node } | undefined)?.currentTarget;
        const topicId = (currentTarget as unknown as { __debugTopicId?: DebugTopicId } | undefined)?.__debugTopicId;
        if (!topicId || topicId === this._selectedTopicId) {
            return;
        }

        this._selectedTopicId = topicId;
        this.refreshNavigationVisuals();
        this.applySnapshotToLabels();
    };

    private refreshSnapshot(force: boolean): void {
        if (!force && !this._snapshot) {
            return;
        }

        try {
            const diagnosticsModule =
                FLFrameworkLaunch.tryGetModule(RuntimeDiagnosticsModule)
                ?? FLFrameworkLaunch.getModule(RuntimeDiagnosticsModule);
            this._snapshot = diagnosticsModule.captureSnapshot({
                activeAssetsOnly: true,
                includeAssetHistory: false
            });
            this.applySnapshotToLabels();
        } catch (error) {
            this._snapshot = null;
            this.applyErrorToLabels(error);
        }
    }

    private applySnapshotToLabels(): void {
        if (!this._snapshot || !this._summaryLabel || !this._detailLabel || !this._issueLabel) {
            return;
        }

        const snapshot = this._snapshot;
        this._summaryLabel.string = [
            `采样 #${snapshot.sequence}  |  运行 ${this.formatDuration(snapshot.uptimeMs)}  |  模块 ${snapshot.framework.moduleCount}`,
            `区块 ${snapshot.sections.length}  |  问题 ${snapshot.issues.length}  |  内存 ${this.formatMemorySummary(snapshot)}`
        ].join("\n");
        this._summaryLabel.color = new Color(226, 238, 249, 255);

        this._detailLabel.string = this.buildSelectedTopicDetail(snapshot);
        this._detailLabel.color = new Color(236, 242, 248, 255);

        this._issueLabel.string = this.buildIssueDigest(snapshot);
        this._issueLabel.color = snapshot.issues.length > 0
            ? new Color(255, 199, 116, 255)
            : new Color(154, 177, 207, 255);
    }

    private applyErrorToLabels(error: unknown): void {
        if (this._summaryLabel) {
            this._summaryLabel.string = "诊断模块采集失败。";
            this._summaryLabel.color = new Color(255, 150, 136, 255);
        }
        if (this._detailLabel) {
            this._detailLabel.string = error instanceof Error ? error.message : String(error);
            this._detailLabel.color = new Color(255, 202, 194, 255);
        }
        if (this._issueLabel) {
            this._issueLabel.string = "请查看控制台错误堆栈。";
            this._issueLabel.color = new Color(255, 199, 116, 255);
        }
    }

    private buildSelectedTopicDetail(snapshot: RuntimeSnapshot): string {
        switch (this._selectedTopicId) {
            case "overview":
                return this.buildOverviewDetail(snapshot);
            case "memory":
                return this.buildMemoryDetail(snapshot);
            case "issues":
                return this.buildIssuesDetail(snapshot);
            default: {
                const topic = DEBUG_TOPICS.find((item) => item.id === this._selectedTopicId);
                const section = topic?.sectionId ? snapshot.sections.find((item) => item.id === topic.sectionId) : null;
                return section ? this.buildSectionDetail(section) : "当前区块没有采集结果。";
            }
        }
    }

    private buildOverviewDetail(snapshot: RuntimeSnapshot): string {
        const sectionLines = snapshot.sections
            .map((section) => `${section.title}: ${this.formatMetricsInline(section)}`)
            .slice(0, 6);
        const moduleLines = snapshot.framework.modules
            .map((item) => `${item.order}. ${item.name}(p${item.priority})`)
            .slice(0, 8);

        return [
            "框架模块链",
            moduleLines.length > 0 ? moduleLines.join("  /  ") : "暂无模块。",
            "",
            "诊断区块",
            sectionLines.length > 0 ? sectionLines.join("\n") : "暂无区块。",
            "",
            "说明",
            "此面板通过框架 UI 配置打开，诊断数据来自 RuntimeDiagnosticsModule 聚合快照；业务项目可按同一入口扩展 FPS、设备、Lua/脚本 VM 或线上上报。"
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

    private buildMemoryDetail(snapshot: RuntimeSnapshot): string {
        const memory = snapshot.memory;
        if (!memory.supported) {
            return [
                "当前运行环境未暴露可用内存采样 API。",
                "",
                "浏览器小游戏或 WebView 常见表现：performance.memory 不可用。",
                "面板会继续展示框架、资源、UI、网络等结构化诊断。"
            ].join("\n");
        }

        const lines = [`来源：${memory.source}`];
        if (typeof memory.usedJSHeapSize === "number") {
            lines.push(`JS Heap：${this.formatBytes(memory.usedJSHeapSize)} / ${this.formatBytes(memory.totalJSHeapSize)} / limit ${this.formatBytes(memory.jsHeapSizeLimit)}`);
        }
        if (typeof memory.heapUsed === "number") {
            lines.push(`Node Heap：${this.formatBytes(memory.heapUsed)} / ${this.formatBytes(memory.heapTotal)}`);
        }
        if (typeof memory.rss === "number") {
            lines.push(`RSS：${this.formatBytes(memory.rss)}`);
        }
        if (typeof memory.external === "number") {
            lines.push(`External：${this.formatBytes(memory.external)}`);
        }
        if (typeof memory.arrayBuffers === "number") {
            lines.push(`ArrayBuffers：${this.formatBytes(memory.arrayBuffers)}`);
        }
        return lines.join("\n");
    }

    private buildIssuesDetail(snapshot: RuntimeSnapshot): string {
        if (snapshot.issues.length === 0) {
            return "当前没有 RuntimeDiagnosticsIssue。";
        }

        return snapshot.issues
            .slice(0, 8)
            .map((issue, index) => `${index + 1}. [${issue.severity}] ${issue.source}: ${issue.message}`)
            .join("\n");
    }

    private buildIssueDigest(snapshot: RuntimeSnapshot): string {
        if (snapshot.issues.length === 0) {
            return "问题摘要：暂无 issue。";
        }

        return `问题摘要：${snapshot.issues.slice(0, 2).map((issue) => `[${issue.severity}] ${issue.source}`).join("  /  ")}`;
    }

    private summarizeSectionData(sectionId: string, data: unknown): string[] {
        const record = this.asRecord(data);
        if (record && record.initialized === false) {
            return [`模块未初始化：${String(record.moduleName ?? sectionId)}`];
        }

        switch (sectionId) {
            case "framework":
                return this.summarizeFrameworkData(record);
            case "asset":
                return this.summarizeAssetData(record);
            case "ui":
                return this.summarizeUIData(record);
            case "entity":
                return this.summarizeListData(record, "entities", "实体");
            case "network":
                return this.summarizeListData(record, "channels", "网络通道");
            case "objectPool":
                return this.summarizeListData(record, "pools", "对象池");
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
                return `- ${String(moduleInfo?.order ?? "?")}. ${String(moduleInfo?.name ?? "unknown")} / priority ${String(moduleInfo?.priority ?? "?")}`;
            });
    }

    private summarizeAssetData(record: Record<string, unknown> | null): string[] {
        const summary = this.asRecord(record?.summary);
        const blockedBundles = Array.isArray(record?.unloadBlockedBundleNames) ? record.unloadBlockedBundleNames : [];
        const assetGraph = Array.isArray(record?.assetGraph) ? record.assetGraph : [];
        const scopeInfos = Array.isArray(record?.scopeInfos) ? record.scopeInfos : [];
        return [
            `资源：总 ${String(summary?.assetCount ?? 0)} / 活跃 ${String(summary?.activeAssetCount ?? summary?.currentRecordCount ?? 0)} / 保留 ${String(summary?.retainedAssetCount ?? 0)} / 空闲 ${String(summary?.idleAssetCount ?? 0)}`,
            `Bundle：${String(summary?.bundleCount ?? 0)} / 阻塞卸载 ${blockedBundles.length}`,
            `Scope：${scopeInfos.length}`,
            `Top assets：${assetGraph.slice(0, 4).map((item) => String(this.asRecord(item)?.assetKey ?? this.asRecord(item)?.assetName ?? "unknown")).join(" | ") || "暂无"}`
        ];
    }

    private summarizeUIData(record: Record<string, unknown> | null): string[] {
        const groups = Array.isArray(record?.groups) ? record.groups : [];
        const ctrls = Array.isArray(record?.loadedUICtrls) ? record.loadedUICtrls : [];
        const groupLines = groups.slice(0, 5).map((item) => {
            const group = this.asRecord(item);
            return `${String(group?.name ?? "Group")} depth=${String(group?.depth ?? "?")} count=${String(group?.uiCtrlCount ?? "?")} top=${String(group?.currentAssetName ?? "-")}`;
        });
        const ctrlLines = ctrls.slice(0, 6).map((item) => {
            const ctrl = this.asRecord(item);
            return `${String(ctrl?.uiId ?? "?")} ${String(ctrl?.assetName ?? "unknown")} @ ${String(ctrl?.groupName ?? "?")}`;
        });

        return [
            `分组：${groupLines.length > 0 ? groupLines.join(" / ") : "暂无"}`,
            `已加载 UI：${ctrlLines.length > 0 ? ctrlLines.join(" / ") : "暂无"}`,
            `Freeze backend：${String(record?.freezeBackendReady ?? false)}`
        ];
    }

    private summarizeListData(record: Record<string, unknown> | null, key: string, title: string): string[] {
        const items = Array.isArray(record?.[key]) ? record[key] as unknown[] : [];
        if (items.length === 0) {
            return [`${title}：暂无明细。`, this.stringifyCompact(record)];
        }

        return [
            `${title}：${items.length}`,
            ...items.slice(0, 6).map((item, index) => `${index + 1}. ${this.stringifyCompact(item, 180)}`)
        ];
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
