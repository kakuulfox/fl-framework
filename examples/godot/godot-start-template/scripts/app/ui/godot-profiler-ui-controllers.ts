import {
    FLFrameworkLaunch,
    GodotUICtrl,
    type GodotUIHandle,
    ui
} from "fl-framework";
import { RuntimeProfilerModule } from "fl-framework/profiler";
import {
    GODOT_PROFILER_PANEL_UI_ID,
    GODOT_PROFILER_UI_ID
} from "../template-config.js";

type RuntimeProfilerSnapshot = ReturnType<RuntimeProfilerModule["captureSnapshot"]>;
type RuntimeProfilerInspectorView = ReturnType<RuntimeProfilerModule["captureInspectorView"]>;
type RuntimeProfilerInspectorTab = RuntimeProfilerInspectorView["tabs"][number];
type RuntimeProfilerInspectorVisual = RuntimeProfilerInspectorView["visuals"][number];

interface ProfilerGodotHandle extends GodotUIHandle {
    setText?(text: string): void;
    setTextByName?(nodeName: string, text: string): boolean;
    setVisibleByName?(nodeName: string, visible: boolean): boolean;
    bindPressByName?(nodeName: string, callback: () => void): boolean;
    setItemListByName?(nodeName: string, items: readonly string[], selectedIndex: number): boolean;
    bindItemSelectedByName?(nodeName: string, callback: (index: number) => void): boolean;
    setVirtualListByName?(nodeName: string, items: readonly string[], options?: { itemHeight?: number; viewportHeight?: number }): boolean;
    metadata?: Record<string, unknown>;
}

const HUD_REFRESH_SECONDS = 0.5;
const PANEL_REFRESH_SECONDS = 0.5;
const VIRTUAL_LIST_REFRESH_SECONDS = 0.05;
const DEFAULT_PAGE_SIZE = 120;
const DEFAULT_WRAP_COLUMN = 76;
const HISTORY_BAR_COUNT = 34;

type InspectorFilter = "all" | "warning" | "error";

const FILTER_SEQUENCE: readonly InspectorFilter[] = ["all", "warning", "error"];
const SEARCH_HINTS = ["", "memory", "asset", "ui", "procedure", "error", "warning"];

const PANEL_LABELS: Readonly<Record<string, string>> = {
    overview: "总览",
    incidents: "归因",
    controls: "控制",
    rules: "规则",
    performance: "渲染",
    history: "曲线",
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

export class GodotProfilerHudUICtrl extends GodotUICtrl {
    private readonly _profilerHandle: ProfilerGodotHandle;
    private _elapsedSeconds = HUD_REFRESH_SECONDS;
    private _bound = false;

    constructor(handle: GodotUIHandle) {
        super(handle);
        this._profilerHandle = handle as ProfilerGodotHandle;
    }

    override onInit(UIID: number, uiCtrlAssetName: string, uiGroup: Parameters<GodotUICtrl["onInit"]>[2], pauseCoverdUiCtrl: boolean, isNewInstance: boolean, userData: Object): void {
        super.onInit(UIID, uiCtrlAssetName, uiGroup, pauseCoverdUiCtrl, isNewInstance, userData);
        this.bindButtons();
        this.refreshHud();
    }

    override onShow(userData?: Object): void {
        super.onShow(userData);
        this.bindButtons();
        this.refreshHud();
    }

    override onUpdate(elapseSeconds: number, realElapseSec: number): void {
        super.onUpdate(elapseSeconds, realElapseSec);
        this._elapsedSeconds += realElapseSec || elapseSeconds;
        if (this._elapsedSeconds < HUD_REFRESH_SECONDS) {
            return;
        }

        this._elapsedSeconds = 0;
        this.refreshHud();
    }

    private bindButtons(): void {
        if (this._bound) {
            return;
        }

        this._bound = this._profilerHandle.bindPressByName?.("DetailButton", () => this.openDetails()) ?? false;
    }

    private refreshHud(): void {
        const profiler = this.tryGetProfiler();
        if (!profiler) {
            this.setText("Profiler\nRuntimeProfilerModule 未启动");
            return;
        }

        const snapshot = profiler.captureSnapshot({
            includeDiagnostics: true,
            logOptions: {
                limit: 3
            }
        });
        const severity = snapshot.health.severity;
        const title = severity === "ok" ? "Profiler" : severity === "warning" ? "Profiler WARN" : "Profiler ERROR";
        const renderLine = snapshot.render.supported
            ? `DC ${this.formatCount(snapshot.render.drawCalls)}  Tri ${this.formatCount(snapshot.render.triangles)}  Vtx ${this.formatCount(snapshot.render.vertices)}`
            : "Render counters warming";
        const memoryLine = `Mem ${this.formatBytes(snapshot.memory.usedMemoryBytes ?? snapshot.memory.usedJSHeapSize ?? snapshot.memory.heapUsed)}  GPU ${this.formatBytes(snapshot.memory.gpuMemoryBytes ?? this.sum(snapshot.render.textureMemoryBytes, snapshot.render.bufferMemoryBytes))}`;
        const logLine = `Log E${snapshot.logSummary.errorCount}/W${snapshot.logSummary.warnCount}  Issue ${snapshot.health.alerts.length}`;
        const graph = this.renderMiniFpsGraph(snapshot);

        this.setText([
            title,
            `FPS ${snapshot.frame.currentFps.toFixed(0)}  AVG ${snapshot.frame.averageFps.toFixed(0)}  ${snapshot.frame.currentFrameMs.toFixed(1)}ms`,
            renderLine,
            memoryLine,
            logLine,
            graph
        ].join("\n"));
    }

    private openDetails(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        const existingPanel = uiModule.getUICtrl(GODOT_PROFILER_PANEL_UI_ID);
        if (existingPanel) {
            uiModule.activeUICtrl(existingPanel, {
                source: "GodotProfilerHudUICtrl"
            });
            return;
        }

        if (uiModule.isLoadingUICtrl(GODOT_PROFILER_PANEL_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(GODOT_PROFILER_PANEL_UI_ID, {
            userData: {
                source: "GodotProfilerHudUICtrl"
            }
        });
    }

    private renderMiniFpsGraph(snapshot: RuntimeProfilerSnapshot): string {
        const samples = snapshot.frame.samples.slice(-28);
        if (samples.length === 0) {
            return "FPS graph warming";
        }

        return samples
            .map((sample) => sample.deltaMs >= snapshot.settings.slowFrameThresholdMs ? "!" : sample.fps >= 50 ? "|" : ":")
            .join("");
    }

    private setText(text: string): void {
        if (!this._profilerHandle.setTextByName?.("HudTextLabel", text)) {
            this._profilerHandle.setText?.(text);
        }
    }

    private tryGetProfiler(): RuntimeProfilerModule | null {
        return FLFrameworkLaunch.tryGetModule(RuntimeProfilerModule) ?? null;
    }

    private formatBytes(value?: number): string {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            return "-";
        }
        if (value >= 1024 * 1024 * 1024) {
            return `${(value / 1024 / 1024 / 1024).toFixed(1)}G`;
        }
        if (value >= 1024 * 1024) {
            return `${(value / 1024 / 1024).toFixed(1)}M`;
        }
        if (value >= 1024) {
            return `${(value / 1024).toFixed(1)}K`;
        }
        return `${Math.round(value)}B`;
    }

    private formatCount(value?: number): string {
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

    private sum(...values: readonly (number | undefined)[]): number | undefined {
        let total = 0;
        let hasValue = false;
        for (const value of values) {
            if (typeof value !== "number" || !Number.isFinite(value)) {
                continue;
            }
            total += value;
            hasValue = true;
        }
        return hasValue ? total : undefined;
    }
}

export class GodotProfilerPanelUICtrl extends GodotUICtrl {
    private readonly _profilerHandle: ProfilerGodotHandle;
    private _selectedPanelId = "overview";
    private _filter: InspectorFilter = "all";
    private _searchIndex = 0;
    private _pageIndex = 0;
    private _elapsedSeconds = PANEL_REFRESH_SECONDS;
    private _statusText = "面板已打开";
    private _bound = false;
    private _lastTabs: readonly RuntimeProfilerInspectorTab[] = [];
    private _lastDetailLines: readonly string[] = [];
    private _virtualListElapsedSeconds = VIRTUAL_LIST_REFRESH_SECONDS;
    private _suppressNavEvent = false;
    private _hudSuspended = false;

    constructor(handle: GodotUIHandle) {
        super(handle);
        this._profilerHandle = handle as ProfilerGodotHandle;
    }

    override onInit(UIID: number, uiCtrlAssetName: string, uiGroup: Parameters<GodotUICtrl["onInit"]>[2], pauseCoverdUiCtrl: boolean, isNewInstance: boolean, userData: Object): void {
        super.onInit(UIID, uiCtrlAssetName, uiGroup, pauseCoverdUiCtrl, isNewInstance, userData);
        this.bindButtons();
        this.suspendProfilerHud();
        this.refreshPanel(true);
    }

    override onShow(userData?: Object): void {
        super.onShow(userData);
        this.bindButtons();
        this.suspendProfilerHud();
        this.refreshPanel(true);
    }

    override onClose(isShutdown: boolean, userData?: Object): void {
        super.onClose(isShutdown, userData);
        if (!isShutdown) {
            this.restoreProfilerHud();
        }
    }

    override onUpdate(elapseSeconds: number, realElapseSec: number): void {
        super.onUpdate(elapseSeconds, realElapseSec);
        const deltaSeconds = realElapseSec || elapseSeconds;
        this._elapsedSeconds += deltaSeconds;
        this._virtualListElapsedSeconds += deltaSeconds;
        if (this._virtualListElapsedSeconds >= VIRTUAL_LIST_REFRESH_SECONDS) {
            this._virtualListElapsedSeconds = 0;
            this.refreshVirtualList();
        }
        if (this._elapsedSeconds < PANEL_REFRESH_SECONDS) {
            return;
        }

        this._elapsedSeconds = 0;
        this.refreshPanel(false);
    }

    private bindButtons(): void {
        if (this._bound) {
            return;
        }

        let bound = false;
        bound = this.bind("CloseButton", () => this.closeSelf()) || bound;
        bound = this.bind("PrevPanelButton", () => this.movePanel(-1)) || bound;
        bound = this.bind("NextPanelButton", () => this.movePanel(1)) || bound;
        bound = this.bind("FilterButton", () => this.nextFilter()) || bound;
        bound = this.bind("SearchButton", () => this.nextSearchHint()) || bound;
        bound = this.bind("PagePrevButton", () => this.movePage(-1)) || bound;
        bound = this.bind("PageNextButton", () => this.movePage(1)) || bound;
        bound = this.bind("ClearLogsButton", () => this.executeAction("clearLogs")) || bound;
        bound = this.bind("CopyReportButton", () => this.executeAction("controls.copyReport")) || bound;
        bound = this.bind("CopyBundleButton", () => this.executeAction("controls.copyBundle")) || bound;
        bound = this.bind("ToggleMonitorButton", () => this.executeAction("controls.toggleMonitor")) || bound;
        bound = this.bindItemList("NavList", (index) => this.selectPanelAt(index)) || bound;
        this._bound = bound;
    }

    private refreshPanel(resetPage: boolean): void {
        const profiler = FLFrameworkLaunch.tryGetModule(RuntimeProfilerModule);
        if (!profiler) {
            this.renderUnavailable();
            return;
        }

        const view = profiler.captureInspectorView({
            filter: this._filter,
            includeDiagnostics: true,
            includePanelHeader: true,
            logOptions: {
                limit: 80
            },
            maxLogLines: 120,
            maxPanelLines: 120,
            pageIndex: resetPage ? 0 : this._pageIndex,
            pageSize: DEFAULT_PAGE_SIZE,
            panelId: this._selectedPanelId,
            searchText: this.getSearchText(),
            wrapColumn: DEFAULT_WRAP_COLUMN
        });
        const snapshot = profiler.captureSnapshot({
            includeDiagnostics: true,
            logOptions: {
                limit: 8
            }
        });

        this._selectedPanelId = view.selectedPanelId ?? this._selectedPanelId;
        this._pageIndex = view.page.pageIndex;
        this.renderView(view, snapshot);
    }

    private renderView(view: RuntimeProfilerInspectorView, snapshot: RuntimeProfilerSnapshot): void {
        const panel = view.selectedPanel;
        this._lastTabs = view.tabs;
        const head = [
            panel ? `${panel.title} / ${panel.source}` : view.emptyMessage,
            panel?.summary ? this.truncateLine(panel.summary, 110) : ""
        ].filter(Boolean).join("\n");
        const detail = view.page.lines.length > 0 ? view.page.lines.join("\n") : "没有匹配内容。";
        const visual = this.renderVisual(view.visuals[0]);
        const alertCount = panel?.alertCount ?? 0;
        const issueCount = panel?.issueCount ?? 0;
        const issue = [
            `问题摘要：${this.localizeSeverity(view.severity)}  告警 ${alertCount}  问题 ${issueCount}`,
            view.page.hint,
            this.truncateLine(this._statusText, 64)
        ].filter(Boolean).join("  |  ");

        this.setText("TitleLabel", "运行诊断面板");
        this.setText("SubtitleLabel", "RuntimeProfiler + RuntimeDiagnostics：渲染、日志、框架、资源、UI、网络、内存与问题");
        this.renderMetricCards(view, snapshot);
        this.setText("SummaryLabel", head);
        this.renderNavigationList(view.tabs);
        this.setText("ToolbarLabel", this.renderToolbar(view));
        this._lastDetailLines = view.page.lines;
        if (!this.refreshVirtualList()) {
            this.setText("DetailLabel", detail);
        } else {
            this.setText("DetailLabel", "");
        }
        this.setText("VisualLabel", visual);
        this.setText("IssueLabel", issue);
    }

    private refreshVirtualList(): boolean {
        if (this._lastDetailLines.length === 0) {
            return this._profilerHandle.setVirtualListByName?.("DetailVirtualList", [], { itemHeight: 18 }) ?? false;
        }

        return this._profilerHandle.setVirtualListByName?.("DetailVirtualList", this._lastDetailLines, { itemHeight: 18 }) ?? false;
    }

    private renderMetricCards(view: RuntimeProfilerInspectorView, snapshot: RuntimeProfilerSnapshot): void {
        const health = snapshot.health;
        const frame = snapshot.frame;
        const render = snapshot.render;
        const memory = snapshot.memory;
        const gpuBytes = memory.gpuMemoryBytes ?? this.sum(render.textureMemoryBytes, render.bufferMemoryBytes);
        const usedBytes = memory.usedMemoryBytes ?? memory.usedJSHeapSize ?? memory.heapUsed;

        this.setText("HealthTitleLabel", "健康状态");
        this.setText("FrameTitleLabel", "帧率 / 帧耗时");
        this.setText("RenderTitleLabel", "渲染负载");
        this.setText("MemoryTitleLabel", "内存");
        this.setText("HealthValueLabel", [
            this.localizeSeverity(health.severity),
            `W${health.warningCount} / E${health.errorCount} / P${view.panelCount}`
        ].join("\n"));
        this.setText("FrameValueLabel", [
            `${frame.currentFps.toFixed(0)} FPS / ${frame.currentFrameMs.toFixed(1)}ms`,
            `AVG ${frame.averageFps.toFixed(0)} / slow ${frame.slowFrameCount}`
        ].join("\n"));
        this.setText("RenderValueLabel", render.supported
            ? [
                `DC ${this.formatCount(render.drawCalls)} / Tri ${this.formatCount(render.triangles)}`,
                `Vtx ${this.formatCount(render.vertices)} / Node ${this.formatCount(render.nodeCount)}`
            ].join("\n")
            : "Render\nwarming");
        this.setText("MemoryValueLabel", [
            `Used ${this.formatBytes(usedBytes)}`,
            `GPU ${this.formatBytes(gpuBytes)}`
        ].join("\n"));
    }

    private renderUnavailable(): void {
        this.setText("TitleLabel", "运行诊断面板");
        this.setText("SubtitleLabel", "RuntimeProfilerModule 未启动");
        this.setText("HealthTitleLabel", "健康状态");
        this.setText("FrameTitleLabel", "帧率 / 帧耗时");
        this.setText("RenderTitleLabel", "渲染负载");
        this.setText("MemoryTitleLabel", "内存");
        this.setText("HealthValueLabel", "-");
        this.setText("FrameValueLabel", "-");
        this.setText("RenderValueLabel", "-");
        this.setText("MemoryValueLabel", "-");
        this.setText("SummaryLabel", "请确认 GodotStartTemplateEntry.start() 已完成。");
        this._profilerHandle.setItemListByName?.("NavList", [], 0);
        this.setText("ToolbarLabel", "");
        this._lastDetailLines = [];
        this.setText("DetailLabel", "");
        this.setText("VisualLabel", "");
        this.setText("IssueLabel", "");
    }

    private renderNavigation(tabs: readonly RuntimeProfilerInspectorTab[]): string {
        if (tabs.length === 0) {
            return "暂无 panel";
        }

        return tabs.map((tab, index) => {
            const marker = tab.selected ? ">" : " ";
            const label = PANEL_LABELS[tab.id] ?? tab.label;
            const issue = tab.alertCount > 0 || tab.issueCount > 0 ? ` !${tab.alertCount}/${tab.issueCount}` : "";
            return `${marker} ${index + 1}. ${label}${issue}`;
        }).join("\n");
    }

    private renderNavigationList(tabs: readonly RuntimeProfilerInspectorTab[]): void {
        const selectedIndex = Math.max(0, tabs.findIndex((tab) => tab.selected));
        const items = tabs.map((tab, index) => {
            const label = PANEL_LABELS[tab.id] ?? tab.label;
            const issue = tab.alertCount > 0 || tab.issueCount > 0 ? ` !${tab.alertCount}/${tab.issueCount}` : "";
            return `${index + 1}. ${label}${issue}`;
        });

        this._suppressNavEvent = true;
        const usedList = this._profilerHandle.setItemListByName?.("NavList", items, selectedIndex) ?? false;
        this._suppressNavEvent = false;
        if (!usedList) {
            this.setText("NavLabel", this.renderNavigation(tabs));
        }
    }
    private renderToolbar(view: RuntimeProfilerInspectorView): string {
        return [
            `样本 #${view.sequence}`,
            `${this.formatTime(view.capturedAt)}`,
            `过滤 ${this.localizeFilter(this._filter)}`,
            `搜索 ${this.getSearchText() || "-"}`,
            `页 ${view.page.pageIndex + 1}/${view.page.pageCount}`,
            `行 ${view.page.lines.length}/${view.page.totalLineCount}`
        ].filter(Boolean).join("  |  ");
    }

    private renderVisual(visual: RuntimeProfilerInspectorVisual | undefined): string {
        if (!visual) {
            return "可视化：当前 panel 没有图形数据。";
        }

        const title = `${visual.title ?? visual.id}  |  ${this.localizeVisualKind(visual.kind)}`;
        const summary = visual.summary ? `说明：${visual.summary}` : "";
        const legend = this.renderLegend(visual);
        if (visual.kind === "sparkline" || visual.kind === "barChart") {
            return [title, summary, legend, this.renderChartVisual(visual)].filter(Boolean).join("\n");
        }
        if (visual.kind === "resourceGraph") {
            return [title, summary, legend, this.renderResourceGraphVisual(visual)].filter(Boolean).join("\n");
        }
        if (visual.kind === "logList" || visual.kind === "table") {
            return [title, summary, this.renderTableVisual(visual)].filter(Boolean).join("\n");
        }
        return [title, summary, legend].filter(Boolean).join("\n");
    }

    private renderLegend(visual: RuntimeProfilerInspectorVisual): string {
        if (!visual.legend || visual.legend.length === 0) {
            return visual.description ? `图例：${visual.description}` : "";
        }

        return `图例：${visual.legend.map((item) => `${item.label}${item.description ? `=${item.description}` : ""}`).join(" / ")}`;
    }

    private renderChartVisual(visual: RuntimeProfilerInspectorVisual): string {
        const series = visual.series ?? [];
        if (series.length === 0) {
            return "图表无采样。";
        }

        return series.slice(0, 2).map((item, index) => {
            const points = item.points.slice(-HISTORY_BAR_COUNT);
            const max = Math.max(1, item.maxValue ?? Math.max(...points.map((point) => point.value), 1));
            const bars = points.map((point) => this.renderBarChar(point.value, max, point.severity, index)).join("");
            const latest = points[points.length - 1]?.value;
            return `${item.label}: ${bars} ${this.formatMetric(latest, item.unit)}`;
        }).join("\n");
    }

    private renderResourceGraphVisual(visual: RuntimeProfilerInspectorVisual): string {
        const nodes = visual.nodes ?? [];
        const edges = visual.edges ?? [];
        const nodeLines = nodes.slice(0, 4).map((node) => {
            const size = this.formatBytes((node.sizeBytes ?? 0) + (node.gpuMemoryBytes ?? 0));
            return `- ${node.label} [${node.kind ?? "node"}] ${size}`;
        });
        const edgeLines = edges.slice(0, 2).map((edge) => `  ${edge.from} -> ${edge.to}${edge.kind ? ` (${edge.kind})` : ""}`);
        return [
            `依赖图：黄点=入口资源，绿点=依赖资源；节点 ${nodes.length} / 边 ${edges.length}`,
            ...nodeLines,
            ...edgeLines
        ].join("\n");
    }

    private renderTableVisual(visual: RuntimeProfilerInspectorVisual): string {
        const columns = visual.columns?.join(" | ");
        const rows = visual.rows?.slice(0, 2).map((row) => row.map((cell) => this.truncateLine(String(cell ?? "-"), 28)).join(" | ")) ?? [];
        return [
            "表格预览：完整内容在上方明细列表，可用上翻/下翻或滚轮浏览。",
            columns,
            ...rows
        ].filter(Boolean).join("\n") || "表格无数据。";
    }

    private renderBarChar(value: number, max: number, severity: "ok" | "warning" | "error" | undefined, seriesIndex: number): string {
        if (severity === "error") {
            return "!";
        }
        if (severity === "warning") {
            return "*";
        }
        const normalized = max > 0 ? value / max : 0;
        if (seriesIndex === 1) {
            return normalized > 0.66 ? "=" : normalized > 0.33 ? "-" : ".";
        }
        return normalized > 0.66 ? "|" : normalized > 0.33 ? ":" : ".";
    }

    private movePanel(delta: number): void {
        const profiler = FLFrameworkLaunch.tryGetModule(RuntimeProfilerModule);
        const view = profiler?.captureInspectorView({
            panelId: this._selectedPanelId,
            pageSize: DEFAULT_PAGE_SIZE
        });
        const tabs = view?.tabs ?? [];
        if (tabs.length === 0) {
            return;
        }

        const currentIndex = Math.max(0, tabs.findIndex((tab) => tab.id === this._selectedPanelId));
        const nextIndex = (currentIndex + delta + tabs.length) % tabs.length;
        this._selectedPanelId = tabs[nextIndex].id;
        this._pageIndex = 0;
        this.refreshPanel(true);
    }

    private selectPanelAt(index: number): void {
        if (this._suppressNavEvent) {
            return;
        }

        const tab = this._lastTabs[index];
        if (!tab || tab.id === this._selectedPanelId) {
            return;
        }

        this._selectedPanelId = tab.id;
        this._pageIndex = 0;
        this.refreshPanel(true);
    }

    private movePage(delta: number): void {
        this._pageIndex = Math.max(0, this._pageIndex + delta);
        this.refreshPanel(false);
    }

    private nextFilter(): void {
        const currentIndex = FILTER_SEQUENCE.indexOf(this._filter);
        this._filter = FILTER_SEQUENCE[(currentIndex + 1) % FILTER_SEQUENCE.length];
        this._pageIndex = 0;
        this.refreshPanel(true);
    }

    private nextSearchHint(): void {
        this._searchIndex = (this._searchIndex + 1) % SEARCH_HINTS.length;
        this._pageIndex = 0;
        this.refreshPanel(true);
    }

    private executeAction(actionId: string): void {
        const profiler = FLFrameworkLaunch.tryGetModule(RuntimeProfilerModule);
        if (!profiler) {
            return;
        }

        const result = profiler.executeInspectorAction({
            actionId,
            inspectorOptions: {
                includeDiagnostics: true,
                maxLogLines: 120,
                maxPanelLines: 120
            }
        });
        const textSize = result.text ? ` / ${result.text.length} chars` : "";
        this._statusText = `${result.success ? "已执行" : "失败"} ${actionId}: ${result.message ?? "-"}${textSize}`;
        this.refreshPanel(false);
    }

    private closeSelf(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(this.UIID)) {
            uiModule.closeUICtrl(this.UIID, {
                source: "GodotProfilerPanelUICtrl"
            });
        }
    }

    private suspendProfilerHud(): void {
        if (this._hudSuspended) {
            return;
        }

        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (!uiModule.hasUICtrl(GODOT_PROFILER_UI_ID)) {
            return;
        }

        uiModule.closeUICtrl(GODOT_PROFILER_UI_ID, {
            source: "GodotProfilerPanelUICtrl.suspendProfilerHud"
        });
        this._hudSuspended = true;
    }

    private restoreProfilerHud(): void {
        if (!this._hudSuspended) {
            return;
        }

        this._hudSuspended = false;
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(GODOT_PROFILER_UI_ID) || uiModule.isLoadingUICtrl(GODOT_PROFILER_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(GODOT_PROFILER_UI_ID, {
            userData: {
                source: "GodotProfilerPanelUICtrl.restoreProfilerHud"
            }
        });
    }

    private getSearchText(): string {
        return SEARCH_HINTS[this._searchIndex] ?? "";
    }

    private bind(nodeName: string, callback: () => void): boolean {
        return this._profilerHandle.bindPressByName?.(nodeName, callback) ?? false;
    }

    private bindItemList(nodeName: string, callback: (index: number) => void): boolean {
        return this._profilerHandle.bindItemSelectedByName?.(nodeName, callback) ?? false;
    }

    private setText(nodeName: string, text: string): void {
        this._profilerHandle.setTextByName?.(nodeName, text);
    }

    private localizeFilter(filter: InspectorFilter): string {
        return filter === "all" ? "全部" : filter === "warning" ? "警告" : "错误";
    }

    private localizeSeverity(severity: string): string {
        return severity === "ok" ? "正常" : severity === "warning" ? "警告" : severity === "error" ? "错误" : severity;
    }

    private localizeVisualKind(kind: string): string {
        switch (kind) {
            case "sparkline":
                return "趋势曲线";
            case "barChart":
                return "柱状图";
            case "resourceGraph":
                return "资源依赖图";
            case "logList":
                return "日志列表";
            case "table":
                return "表格";
            default:
                return kind;
        }
    }

    private formatMetric(value: number | undefined, unit?: string): string {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            return "-";
        }
        if (unit === "bytes") {
            return this.formatBytes(value);
        }
        if (unit === "ms") {
            return `${value.toFixed(1)}ms`;
        }
        return `${value.toFixed(value >= 100 ? 0 : 1)}${unit ?? ""}`;
    }

    private formatBytes(value?: number): string {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            return "-";
        }
        if (value >= 1024 * 1024 * 1024) {
            return `${(value / 1024 / 1024 / 1024).toFixed(1)} GB`;
        }
        if (value >= 1024 * 1024) {
            return `${(value / 1024 / 1024).toFixed(1)} MB`;
        }
        if (value >= 1024) {
            return `${(value / 1024).toFixed(1)} KB`;
        }
        return `${Math.round(value)} B`;
    }

    private formatCount(value?: number): string {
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

    private formatTime(timestamp: number): string {
        const date = new Date(timestamp);
        const h = String(date.getHours()).padStart(2, "0");
        const m = String(date.getMinutes()).padStart(2, "0");
        const s = String(date.getSeconds()).padStart(2, "0");
        return `${h}:${m}:${s}`;
    }

    private sum(...values: readonly (number | undefined)[]): number | undefined {
        let total = 0;
        let hasValue = false;
        for (const value of values) {
            if (typeof value !== "number" || !Number.isFinite(value)) {
                continue;
            }
            total += value;
            hasValue = true;
        }
        return hasValue ? total : undefined;
    }

    private truncateLine(text: string, maxLength: number): string {
        if (text.length <= maxLength) {
            return text;
        }
        return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
    }
}
