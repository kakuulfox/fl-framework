import {
    RuntimeProfilerHealthSeverity,
    RuntimeProfilerInspectorAction,
    RuntimeProfilerInspectorEntry,
    RuntimeProfilerInspectorOptions,
    RuntimeProfilerInspectorPanel,
    RuntimeProfilerInspectorSnapshot,
    RuntimeProfilerInspectorVisual
} from "./runtime-profiler-types";

const DEFAULT_PAGE_SIZE = 24;
const DEFAULT_WRAP_COLUMN = 96;
const MIN_PAGE_SIZE = 1;
const MAX_PAGE_SIZE = 240;
const MIN_WRAP_COLUMN = 24;
const MAX_WRAP_COLUMN = 240;

/** Runtime Profiler Inspector 详情过滤模式。 */
export type RuntimeProfilerInspectorViewFilter = "all" | "warning" | "error";

/** Runtime Profiler Inspector 视图模型构建选项。 */
export interface RuntimeProfilerInspectorViewOptions {
    /** 选中的 inspector panel id；不存在时回退到第一个 panel。 */
    readonly panelId?: string;
    /** 当前详情页索引，从 0 开始。 */
    readonly pageIndex?: number;
    /** 每页详情行数，作用于过滤和换行后的可渲染行。 */
    readonly pageSize?: number;
    /** 大小写不敏感的详情文本搜索条件。 */
    readonly searchText?: string;
    /** 按 warning/error 语义过滤详情行。 */
    readonly filter?: RuntimeProfilerInspectorViewFilter;
    /** 内置文本换行使用的显示列宽。 */
    readonly wrapColumn?: number;
    /** 是否在详情行前包含 panel 标题、摘要和指标。 */
    readonly includePanelHeader?: boolean;
}

/** RuntimeProfilerModule.captureInspectorView() 的采集与视图模型合并选项。 */
export interface RuntimeProfilerInspectorViewCaptureOptions extends RuntimeProfilerInspectorOptions, RuntimeProfilerInspectorViewOptions {}

/** Runtime Profiler Inspector panel 导航项。 */
export interface RuntimeProfilerInspectorViewTab {
    /** Panel 稳定 id。 */
    readonly id: string;
    /** Panel 标题。 */
    readonly title: string;
    /** UI 导航显示文本。 */
    readonly label: string;
    /** 是否为当前选中 panel。 */
    readonly selected: boolean;
    /** Panel 当前健康状态。 */
    readonly severity: RuntimeProfilerHealthSeverity;
    /** Panel 关联告警数量。 */
    readonly alertCount: number;
    /** Panel 关联诊断问题数量。 */
    readonly issueCount: number;
    /** Panel 指标条目数量。 */
    readonly entryCount: number;
    /** Panel 原始详情行数量。 */
    readonly lineCount: number;
    /** Panel 可视化对象数量。 */
    readonly visualCount: number;
    /** Panel 可执行动作数量。 */
    readonly actionCount: number;
}

/** 当前选中 Inspector panel 的分页详情内容。 */
export interface RuntimeProfilerInspectorViewPage {
    /** 当前页索引，从 0 开始。 */
    readonly pageIndex: number;
    /** 每页可渲染行数。 */
    readonly pageSize: number;
    /** 总页数，至少为 1。 */
    readonly pageCount: number;
    /** 过滤前原始详情行数量。 */
    readonly totalLineCount: number;
    /** 搜索和过滤后命中的原始行数量。 */
    readonly matchedLineCount: number;
    /** 命中行经过换行后的可渲染行数量。 */
    readonly renderedLineCount: number;
    /** 当前页实际显示行数量。 */
    readonly visibleLineCount: number;
    /** 当前页起始行号，从 1 开始；无行时为 0。 */
    readonly startLine: number;
    /** 当前页结束行号。 */
    readonly endLine: number;
    /** 当前页之前隐藏的可渲染行数量。 */
    readonly hiddenBefore: number;
    /** 当前页之后隐藏的可渲染行数量。 */
    readonly hiddenAfter: number;
    /** 是否存在上一页。 */
    readonly hasPreviousPage: boolean;
    /** 是否存在下一页。 */
    readonly hasNextPage: boolean;
    /** 当前页可直接渲染的文本行。 */
    readonly lines: readonly string[];
    /** 给 UI 展示的分页提示文本。 */
    readonly hint: string;
}

/** 面向 Cocos/Godot/Unity 运行时 UI 的跨引擎 Inspector 视图模型。 */
export interface RuntimeProfilerInspectorViewSnapshot {
    /** Inspector 标题。 */
    readonly title: string;
    /** Inspector 快照序号。 */
    readonly sequence: number;
    /** 视图模型对应的采集时间戳，单位毫秒。 */
    readonly capturedAt: number;
    /** Inspector 总体健康状态。 */
    readonly severity: RuntimeProfilerHealthSeverity;
    /** Inspector panel 总数。 */
    readonly panelCount: number;
    /** 当前选中 panel id；没有 panel 时为 null。 */
    readonly selectedPanelId: string | null;
    /** 当前选中 panel 的结构化快照；没有 panel 时为 null。 */
    readonly selectedPanel: RuntimeProfilerInspectorPanel | null;
    /** 导航项列表。 */
    readonly tabs: readonly RuntimeProfilerInspectorViewTab[];
    /** 当前 panel 指标条目。 */
    readonly entries: readonly RuntimeProfilerInspectorEntry[];
    /** 当前 panel 可视化数据。 */
    readonly visuals: readonly RuntimeProfilerInspectorVisual[];
    /** 当前 panel 可执行动作。 */
    readonly actions: readonly RuntimeProfilerInspectorAction[];
    /** 当前 panel 推荐过滤提示。 */
    readonly filterHints: readonly string[];
    /** 当前 panel 推荐搜索提示。 */
    readonly searchHints: readonly string[];
    /** 当前 panel 分页详情。 */
    readonly page: RuntimeProfilerInspectorViewPage;
    /** 当前 panel 可复制文本。 */
    readonly copyText: string;
    /** 没有命中内容或没有 panel 时的空状态提示。 */
    readonly emptyMessage: string;
}

/** 按 id 查找 Inspector panel；不存在时回退到第一个可用 panel。 */
export function findRuntimeProfilerInspectorPanel(
    inspector: RuntimeProfilerInspectorSnapshot,
    panelId?: string
): RuntimeProfilerInspectorPanel | null {
    const id = panelId?.trim();
    if (id) {
        const matched = inspector.panels.find((panel) => panel.id === id);
        if (matched) {
            return matched;
        }
    }

    return inspector.panels[0] ?? null;
}

/** 从 Inspector 快照构建跨引擎可用的分页视图模型。 */
export function createRuntimeProfilerInspectorView(
    inspector: RuntimeProfilerInspectorSnapshot,
    options: RuntimeProfilerInspectorViewOptions = {}
): RuntimeProfilerInspectorViewSnapshot {
    const selectedPanel = findRuntimeProfilerInspectorPanel(inspector, options.panelId);
    const selectedPanelId = selectedPanel?.id ?? null;
    const tabs = inspector.panels.map((panel) => createTab(panel, panel.id === selectedPanelId));
    const rawLines = selectedPanel ? buildPanelLines(selectedPanel, options.includePanelHeader !== false) : [];
    const filter = options.filter ?? "all";
    const searchText = options.searchText?.trim() ?? "";
    const matchedLines = filterLines(rawLines, filter, searchText);
    const wrapColumn = resolveInteger(options.wrapColumn, DEFAULT_WRAP_COLUMN, MIN_WRAP_COLUMN, MAX_WRAP_COLUMN);
    const renderedLines = wrapLines(matchedLines, wrapColumn);
    const page = createPage(renderedLines, rawLines.length, matchedLines.length, options);
    const copyText = buildCopyText(inspector, selectedPanel, matchedLines, filter, searchText);
    const emptyMessage = selectedPanel
        ? "No matching inspector lines."
        : "No inspector panels are available.";

    return {
        actions: selectedPanel?.actions?.map((action) => ({ ...action })) ?? [],
        capturedAt: inspector.capturedAt,
        copyText,
        emptyMessage,
        entries: selectedPanel?.entries.map((entry) => ({ ...entry })) ?? [],
        filterHints: normalizeHints(["all", "warning", "error", ...(selectedPanel?.filterHints ?? [])]),
        page,
        panelCount: inspector.panelCount,
        searchHints: normalizeHints(selectedPanel?.searchHints ?? []),
        selectedPanel: selectedPanel ? clonePanel(selectedPanel) : null,
        selectedPanelId,
        sequence: inspector.sequence,
        severity: inspector.severity,
        tabs,
        title: inspector.title,
        visuals: selectedPanel?.visuals?.map((visual) => cloneVisual(visual)) ?? []
    };
}

function createTab(panel: RuntimeProfilerInspectorPanel, selected: boolean): RuntimeProfilerInspectorViewTab {
    return {
        actionCount: panel.actions?.length ?? 0,
        alertCount: panel.alertCount,
        entryCount: panel.entries.length,
        id: panel.id,
        issueCount: panel.issueCount,
        label: panel.title,
        lineCount: panel.lines.length,
        selected,
        severity: panel.severity,
        title: panel.title,
        visualCount: panel.visuals?.length ?? 0
    };
}

function buildPanelLines(panel: RuntimeProfilerInspectorPanel, includeHeader: boolean): string[] {
    const lines: string[] = [];
    if (includeHeader) {
        lines.push(`${panel.title} / ${panel.source}`);
        lines.push(`Severity ${panel.severity}  Alerts ${panel.alertCount}  Issues ${panel.issueCount}`);
        if (panel.summary.trim().length > 0) {
            lines.push(panel.summary);
        }
        if (panel.entries.length > 0) {
            lines.push("");
            lines.push("Metrics");
            lines.push(...panel.entries.map((entry) => {
                const severity = entry.severity && entry.severity !== "ok" ? ` [${entry.severity}]` : "";
                const detail = entry.detail ? `  ${entry.detail}` : "";
                return `- ${entry.label}: ${formatEntryValue(entry)}${severity}${detail}`;
            }));
        }
        const visualLines = buildVisualLegendLines(panel.visuals ?? []);
        if (visualLines.length > 0) {
            lines.push("");
            lines.push("Visuals");
            lines.push(...visualLines);
        }
        lines.push("");
    }

    if (panel.lines.length > 0) {
        lines.push("Details");
        lines.push(...panel.lines);
    } else {
        lines.push("Details", "- No detail lines.");
    }

    return lines;
}

function filterLines(
    lines: readonly string[],
    filter: RuntimeProfilerInspectorViewFilter,
    searchText: string
): string[] {
    const normalizedSearch = searchText.toLowerCase();
    return lines.filter((line) => {
        const normalized = line.toLowerCase();
        if (filter === "warning" && !lineMatchesWarningOrError(normalized)) {
            return false;
        }
        if (filter === "error" && !lineMatchesError(normalized)) {
            return false;
        }
        return normalizedSearch.length === 0 || normalized.includes(normalizedSearch);
    });
}

function lineMatchesWarningOrError(normalizedLine: string): boolean {
    return normalizedLine.includes("warn")
        || normalizedLine.includes("warning")
        || normalizedLine.includes("error")
        || normalizedLine.includes("[warning]")
        || normalizedLine.includes("[error]");
}

function lineMatchesError(normalizedLine: string): boolean {
    return normalizedLine.includes("error") || normalizedLine.includes("[error]");
}

function wrapLines(lines: readonly string[], wrapColumn: number): string[] {
    const wrapped: string[] = [];
    for (const line of lines) {
        wrapped.push(...wrapLine(line, wrapColumn));
    }
    return wrapped.length > 0 ? wrapped : ["No matching content."];
}

function wrapLine(line: string, maxUnits: number): string[] {
    if (line.length === 0) {
        return [""];
    }

    const result: string[] = [];
    let current = "";
    let currentUnits = 0;
    for (const char of Array.from(line)) {
        const charUnits = measureTextUnits(char);
        if (current.length > 0 && currentUnits + charUnits > maxUnits) {
            result.push(current.trimEnd());
            current = char.trimStart();
            currentUnits = measureLineUnits(current);
            continue;
        }

        current += char;
        currentUnits += charUnits;
    }

    result.push(current);
    return result;
}

function createPage(
    renderedLines: readonly string[],
    totalLineCount: number,
    matchedLineCount: number,
    options: RuntimeProfilerInspectorViewOptions
): RuntimeProfilerInspectorViewPage {
    const pageSize = resolveInteger(options.pageSize, DEFAULT_PAGE_SIZE, MIN_PAGE_SIZE, MAX_PAGE_SIZE);
    const renderedLineCount = renderedLines.length;
    const pageCount = Math.max(1, Math.ceil(renderedLineCount / pageSize));
    const pageIndex = resolveInteger(options.pageIndex, 0, 0, pageCount - 1);
    const start = pageIndex * pageSize;
    const endExclusive = Math.min(renderedLineCount, start + pageSize);
    const visible = renderedLines.slice(start, endExclusive);
    const startLine = renderedLineCount === 0 ? 0 : start + 1;
    const endLine = endExclusive;
    const hiddenBefore = start;
    const hiddenAfter = Math.max(0, renderedLineCount - endExclusive);

    return {
        endLine,
        hasNextPage: pageIndex < pageCount - 1,
        hasPreviousPage: pageIndex > 0,
        hiddenAfter,
        hiddenBefore,
        hint: buildPageHint(startLine, endLine, renderedLineCount, hiddenBefore, hiddenAfter),
        lines: visible,
        matchedLineCount,
        pageCount,
        pageIndex,
        pageSize,
        renderedLineCount,
        startLine,
        totalLineCount,
        visibleLineCount: visible.length
    };
}

function buildPageHint(
    startLine: number,
    endLine: number,
    renderedLineCount: number,
    hiddenBefore: number,
    hiddenAfter: number
): string {
    if (renderedLineCount <= 0) {
        return "No lines";
    }
    const range = `Lines ${startLine}-${endLine}/${renderedLineCount}`;
    if (hiddenBefore > 0 && hiddenAfter > 0) {
        return `${range}  |  up ${hiddenBefore} / down ${hiddenAfter}`;
    }
    if (hiddenBefore > 0) {
        return `${range}  |  up ${hiddenBefore}`;
    }
    if (hiddenAfter > 0) {
        return `${range}  |  down ${hiddenAfter}`;
    }
    return range;
}

function buildCopyText(
    inspector: RuntimeProfilerInspectorSnapshot,
    panel: RuntimeProfilerInspectorPanel | null,
    lines: readonly string[],
    filter: RuntimeProfilerInspectorViewFilter,
    searchText: string
): string {
    const header = [
        inspector.title,
        `Generated: ${new Date(inspector.capturedAt).toISOString()}`,
        `Panel: ${panel ? `${panel.title} (${panel.id})` : "none"}`,
        `Filter: ${filter}${searchText ? ` / search=${searchText}` : ""}`,
        ""
    ];
    return [...header, ...lines].join("\n").trimEnd();
}

function formatEntryValue(entry: RuntimeProfilerInspectorEntry): string {
    if (entry.value == null) {
        return "-";
    }
    if (typeof entry.value === "number") {
        const value = Number.isInteger(entry.value) ? String(entry.value) : entry.value.toFixed(2);
        return entry.unit ? `${value}${entry.unit}` : value;
    }
    return entry.unit ? `${String(entry.value)}${entry.unit}` : String(entry.value);
}

function buildVisualLegendLines(visuals: readonly RuntimeProfilerInspectorVisual[]): string[] {
    return visuals.flatMap((visual) => {
        const legend = visual.legend ?? [];
        if (legend.length === 0) {
            return visual.summary ? [`- ${visual.title ?? visual.id}: ${visual.summary}`] : [];
        }

        return [
            `- ${visual.title ?? visual.id}: ${visual.summary ?? visual.kind}`,
            ...(visual.description ? [`  * 说明: ${visual.description}`] : []),
            ...legend.map((item) => `  * ${item.label}${item.color ? ` ${item.color}` : ""}: ${item.description ?? "-"}`)
        ];
    });
}

function clonePanel(panel: RuntimeProfilerInspectorPanel): RuntimeProfilerInspectorPanel {
    return {
        ...panel,
        actions: panel.actions?.map((action) => ({ ...action })),
        entries: panel.entries.map((entry) => ({ ...entry })),
        filterHints: panel.filterHints ? [...panel.filterHints] : undefined,
        lines: [...panel.lines],
        searchHints: panel.searchHints ? [...panel.searchHints] : undefined,
        visuals: panel.visuals?.map((visual) => cloneVisual(visual))
    };
}

function cloneVisual(visual: RuntimeProfilerInspectorVisual): RuntimeProfilerInspectorVisual {
    return {
        ...visual,
        columns: visual.columns ? [...visual.columns] : undefined,
        edges: visual.edges?.map((edge) => ({ ...edge })),
        legend: visual.legend?.map((item) => ({ ...item })),
        nodes: visual.nodes?.map((node) => ({ ...node })),
        rows: visual.rows?.map((row) => [...row]),
        series: visual.series?.map((series) => ({
            ...series,
            points: series.points.map((point) => ({ ...point }))
        }))
    };
}

function normalizeHints(hints: readonly string[]): string[] {
    const result: string[] = [];
    for (const hint of hints) {
        const normalized = hint.trim();
        if (normalized.length > 0 && !result.includes(normalized)) {
            result.push(normalized);
        }
    }
    return result;
}

function resolveInteger(value: number | undefined, fallback: number, min: number, max: number): number {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return clampInteger(fallback, min, max);
    }
    return clampInteger(Math.floor(value), min, max);
}

function clampInteger(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

function measureLineUnits(value: string): number {
    let total = 0;
    for (const char of Array.from(value)) {
        total += measureTextUnits(char);
    }
    return total;
}

function measureTextUnits(char: string): number {
    return char.charCodeAt(0) > 255 ? 2 : 1;
}
