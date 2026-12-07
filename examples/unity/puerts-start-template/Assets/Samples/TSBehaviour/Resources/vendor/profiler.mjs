import './text-encoding-shim';
import { diagnostics, FlFrameworkException, FLFrameworkLaunch, FLFrameworkModule, FLLogger, addRuntimeProfilerTraceSink, removeRuntimeProfilerTraceSink, RuntimeDiagnosticsModule, utf8ByteLength, setDefaultRuntimeProfilerBootstrapResolver } from './fl-framework.mjs';

const captureRuntimeMemorySnapshot = diagnostics.captureRuntimeMemorySnapshot;

/**
 * 解析命令行字符串为词元数组（支持双引号 `"..."`、单引号 `'...'` 与反斜杠 `\` 转义）。
 * @param input 原始命令行文本。
 * @returns 词元数组。
 */
function parseRuntimeCommandLine(input) {
    const tokens = [];
    if (!input) {
        return tokens;
    }
    let current = "";
    let quoteChar = null;
    let tokenStarted = false;
    for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "\\" && i + 1 < input.length) {
            current += input[++i];
            tokenStarted = true;
            continue;
        }
        if (quoteChar !== null) {
            if (ch === quoteChar) {
                quoteChar = null;
            }
            else {
                current += ch;
            }
            continue;
        }
        if (ch === "\"" || ch === "'") {
            quoteChar = ch;
            tokenStarted = true;
            continue;
        }
        if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
            if (tokenStarted) {
                tokens.push(current);
                current = "";
                tokenStarted = false;
            }
            continue;
        }
        current += ch;
        tokenStarted = true;
    }
    if (tokenStarted) {
        tokens.push(current);
    }
    return tokens;
}
/**
 * 面向开发/测试期的纯客户端调试命令注册与执行容器（位于 `fl-framework/profiler` 子包，正式生产包不引入时零体积开销）。
 * 框架仅提供命令行解析、补全建议、输出缓冲与基础框架级自检指令，不包含任何具体业务命令。
 */
class RuntimeCommandRegistry {
    _commands = new Map();
    _aliasToPrimary = new Map();
    _history = [];
    _outputLines = [];
    _outputListeners = new Set();
    _maxHistory;
    _maxOutputLines;
    _enableBuiltIns;
    /**
     * 创建调试命令注册表。
     * @param options 容量与内置命令开关配置。
     */
    constructor(options = {}) {
        this._maxHistory = Math.max(5, Math.floor(options.maxHistory ?? 50));
        this._maxOutputLines = Math.max(20, Math.floor(options.maxOutputLines ?? 200));
        this._enableBuiltIns = options.registerBuiltIns !== false;
        if (this._enableBuiltIns) {
            this.installBuiltInCommands();
        }
    }
    /**
     * 当前已注册的主命令数量。
     */
    get commandCount() {
        return this._commands.size;
    }
    /**
     * 获取已执行的命令输入历史（只读拷贝）。
     */
    get history() {
        return [...this._history];
    }
    /**
     * 获取当前命令台输出缓冲区行列表（只读拷贝）。
     */
    get outputLines() {
        return [...this._outputLines];
    }
    /**
     * 获取全部已注册命令定义列表（按名称升序排列）。
     */
    listCommands() {
        return Array.from(this._commands.values()).sort((a, b) => a.name.localeCompare(b.name));
    }
    /**
     * 判断指定命令名或别名是否已注册。
     * @param nameOrAlias 命令名或别名。
     */
    hasCommand(nameOrAlias) {
        const key = this.normalizeName(nameOrAlias);
        return this._commands.has(key) || this._aliasToPrimary.has(key);
    }
    /**
     * 注册或覆盖一条调试命令，返回幂等取消注册函数。
     * @param definition 命令定义。
     * @returns 取消注册函数。
     */
    register(definition) {
        const primaryKey = this.normalizeName(definition?.name);
        if (!primaryKey || /\s/.test(primaryKey)) {
            throw new FlFrameworkException(`[RuntimeCommandRegistry] Invalid command name "${definition?.name ?? ""}".`);
        }
        if (typeof definition.handler !== "function") {
            throw new FlFrameworkException(`[RuntimeCommandRegistry] Command "${definition.name}" requires a handler function.`);
        }
        // 若覆盖同名旧命令，先清理旧别名
        if (this._commands.has(primaryKey)) {
            this.unregister(primaryKey);
        }
        const normalizedDef = {
            name: definition.name.trim(),
            aliases: definition.aliases ? [...definition.aliases] : undefined,
            description: definition.description,
            usage: definition.usage ?? definition.name.trim(),
            presets: definition.presets ? [...definition.presets] : undefined,
            handler: definition.handler
        };
        this._commands.set(primaryKey, normalizedDef);
        if (normalizedDef.aliases) {
            for (const alias of normalizedDef.aliases) {
                const aliasKey = this.normalizeName(alias);
                if (aliasKey && aliasKey !== primaryKey && !/\s/.test(aliasKey)) {
                    this._aliasToPrimary.set(aliasKey, primaryKey);
                }
            }
        }
        let disposed = false;
        return () => {
            if (disposed) {
                return;
            }
            disposed = true;
            if (this._commands.get(primaryKey) === normalizedDef) {
                this.unregister(primaryKey);
            }
        };
    }
    /**
     * 按命令名取消注册。
     * @param name 命令名称。
     * @returns 存在并成功移除时返回 `true`。
     */
    unregister(name) {
        const key = this.resolvePrimaryKey(name);
        if (!key) {
            return false;
        }
        const existing = this._commands.get(key);
        if (!existing) {
            return false;
        }
        this._commands.delete(key);
        for (const [aliasKey, targetKey] of Array.from(this._aliasToPrimary.entries())) {
            if (targetKey === key) {
                this._aliasToPrimary.delete(aliasKey);
            }
        }
        return true;
    }
    /**
     * 按前缀获取命令自动补全候选列表（含命令名与别名）。
     * @param prefix 输入前缀。
     * @returns 匹配的命令名列表。
     */
    getSuggestions(prefix = "") {
        const normalizedPrefix = prefix.trim().toLowerCase();
        const candidates = new Set();
        for (const def of this._commands.values()) {
            if (!normalizedPrefix || def.name.toLowerCase().startsWith(normalizedPrefix)) {
                candidates.add(def.name);
            }
            if (def.aliases) {
                for (const alias of def.aliases) {
                    if (!normalizedPrefix || alias.toLowerCase().startsWith(normalizedPrefix)) {
                        candidates.add(alias);
                    }
                }
            }
        }
        return Array.from(candidates).sort((a, b) => a.localeCompare(b));
    }
    /**
     * 监听命令输出新增行。
     * @param listener 监听回调。
     * @returns 取消监听函数。
     */
    onOutput(listener) {
        this._outputListeners.add(listener);
        return () => {
            this._outputListeners.delete(listener);
        };
    }
    /**
     * 同步执行命令行字符串（若命中异步命令，将在后台完成追加输出并在当前返回执行中提示）。
     * @param input 命令行字符串。
     * @returns 命令执行结果。
     */
    execute(input) {
        const rawInput = (input ?? "").trim();
        if (!rawInput) {
            return {
                handled: false,
                success: false,
                commandName: "",
                rawInput: "",
                outputLines: [],
                message: "Empty command."
            };
        }
        this.recordHistory(rawInput);
        const tokens = parseRuntimeCommandLine(rawInput);
        if (tokens.length === 0) {
            return {
                handled: false,
                success: false,
                commandName: "",
                rawInput,
                outputLines: [],
                message: "Empty command."
            };
        }
        const inputName = tokens[0];
        const args = tokens.slice(1);
        const primaryKey = this.resolvePrimaryKey(inputName);
        const def = primaryKey ? this._commands.get(primaryKey) : undefined;
        this.appendOutput(`> ${rawInput}`);
        if (!def) {
            const msg = `Unknown command "${inputName}". Type "help" to list available commands.`;
            this.appendOutput(msg);
            return {
                handled: false,
                success: false,
                commandName: inputName,
                rawInput,
                outputLines: [msg],
                message: msg
            };
        }
        const capturedLines = [];
        const ctx = {
            rawInput,
            commandName: def.name,
            args,
            print: (line) => {
                const text = String(line);
                capturedLines.push(text);
                this.appendOutput(text);
            }
        };
        try {
            const ret = def.handler(args, ctx);
            if (ret && typeof ret.then === "function") {
                void ret.then((asyncMsg) => {
                    if (typeof asyncMsg === "string" && asyncMsg.length > 0) {
                        this.appendOutput(asyncMsg);
                    }
                }, (err) => {
                    this.appendOutput(`[error] ${def.name}: ${err instanceof Error ? err.message : String(err)}`);
                });
                const pendingMsg = capturedLines[capturedLines.length - 1] ?? `Command "${def.name}" started asynchronously.`;
                return {
                    handled: true,
                    success: true,
                    commandName: def.name,
                    rawInput,
                    outputLines: capturedLines,
                    message: pendingMsg
                };
            }
            if (typeof ret === "string" && ret.length > 0) {
                ctx.print(ret);
            }
            const summaryMsg = capturedLines[capturedLines.length - 1] ?? `Executed "${def.name}".`;
            return {
                handled: true,
                success: true,
                commandName: def.name,
                rawInput,
                outputLines: capturedLines,
                message: summaryMsg
            };
        }
        catch (error) {
            const errMsg = `[error] ${def.name}: ${error instanceof Error ? error.message : String(error)}`;
            capturedLines.push(errMsg);
            this.appendOutput(errMsg);
            return {
                handled: true,
                success: false,
                commandName: def.name,
                rawInput,
                outputLines: capturedLines,
                message: errMsg
            };
        }
    }
    /**
     * 异步执行命令行字符串（支持等待返回 `Promise` 的异步调试命令执行完毕）。
     * @param input 命令行字符串。
     * @returns 完整执行结果。
     */
    async executeAsync(input) {
        const rawInput = (input ?? "").trim();
        if (!rawInput) {
            return {
                handled: false,
                success: false,
                commandName: "",
                rawInput: "",
                outputLines: [],
                message: "Empty command."
            };
        }
        this.recordHistory(rawInput);
        const tokens = parseRuntimeCommandLine(rawInput);
        if (tokens.length === 0) {
            return {
                handled: false,
                success: false,
                commandName: "",
                rawInput,
                outputLines: [],
                message: "Empty command."
            };
        }
        const inputName = tokens[0];
        const args = tokens.slice(1);
        const primaryKey = this.resolvePrimaryKey(inputName);
        const def = primaryKey ? this._commands.get(primaryKey) : undefined;
        this.appendOutput(`> ${rawInput}`);
        if (!def) {
            const msg = `Unknown command "${inputName}". Type "help" to list available commands.`;
            this.appendOutput(msg);
            return {
                handled: false,
                success: false,
                commandName: inputName,
                rawInput,
                outputLines: [msg],
                message: msg
            };
        }
        const capturedLines = [];
        const ctx = {
            rawInput,
            commandName: def.name,
            args,
            print: (line) => {
                const text = String(line);
                capturedLines.push(text);
                this.appendOutput(text);
            }
        };
        try {
            const ret = await def.handler(args, ctx);
            if (typeof ret === "string" && ret.length > 0) {
                ctx.print(ret);
            }
            const summaryMsg = capturedLines[capturedLines.length - 1] ?? `Executed "${def.name}".`;
            return {
                handled: true,
                success: true,
                commandName: def.name,
                rawInput,
                outputLines: capturedLines,
                message: summaryMsg
            };
        }
        catch (error) {
            const errMsg = `[error] ${def.name}: ${error instanceof Error ? error.message : String(error)}`;
            capturedLines.push(errMsg);
            this.appendOutput(errMsg);
            return {
                handled: true,
                success: false,
                commandName: def.name,
                rawInput,
                outputLines: capturedLines,
                message: errMsg
            };
        }
    }
    /**
     * 清空输出缓冲区。
     */
    clearOutput() {
        this._outputLines.length = 0;
    }
    /**
     * 清空命令历史。
     */
    clearHistory() {
        this._history.length = 0;
    }
    /**
     * 重置命令注册表至初始状态（清理业务命令、历史与输出，重新恢复基础内置命令）。
     */
    reset() {
        this._commands.clear();
        this._aliasToPrimary.clear();
        this._history.length = 0;
        this._outputLines.length = 0;
        this._outputListeners.clear();
        if (this._enableBuiltIns) {
            this.installBuiltInCommands();
        }
    }
    normalizeName(name) {
        return (name ?? "").trim().toLowerCase();
    }
    resolvePrimaryKey(nameOrAlias) {
        const key = this.normalizeName(nameOrAlias);
        if (!key) {
            return null;
        }
        if (this._commands.has(key)) {
            return key;
        }
        return this._aliasToPrimary.get(key) ?? null;
    }
    recordHistory(rawInput) {
        if (this._history.length > 0 && this._history[this._history.length - 1] === rawInput) {
            return;
        }
        this._history.push(rawInput);
        while (this._history.length > this._maxHistory) {
            this._history.shift();
        }
    }
    appendOutput(line) {
        const subLines = String(line).split(/\r?\n/);
        for (const sub of subLines) {
            this._outputLines.push(sub);
            while (this._outputLines.length > this._maxOutputLines) {
                this._outputLines.shift();
            }
            for (const listener of this._outputListeners) {
                try {
                    listener(sub);
                }
                catch {
                    // Ignore output listener errors.
                }
            }
        }
    }
    installBuiltInCommands() {
        this.register({
            name: "help",
            aliases: ["?"],
            usage: "help [command]",
            description: "列出全部已注册调试命令或查看指定命令说明",
            handler: (args, ctx) => {
                if (args.length > 0) {
                    const key = this.resolvePrimaryKey(args[0]);
                    const target = key ? this._commands.get(key) : undefined;
                    if (!target) {
                        ctx.print(`Command "${args[0]}" not found.`);
                        return;
                    }
                    ctx.print(`${target.name} - ${target.description ?? "No description"}`);
                    ctx.print(`  Usage: ${target.usage ?? target.name}`);
                    if (target.aliases && target.aliases.length > 0) {
                        ctx.print(`  Aliases: ${target.aliases.join(", ")}`);
                    }
                    return;
                }
                const list = this.listCommands();
                ctx.print(`Registered commands (${list.length}):`);
                for (const item of list) {
                    ctx.print(`  ${(item.usage ?? item.name).padEnd(24)} ${item.description ?? ""}`);
                }
            }
        });
        this.register({
            name: "clear",
            aliases: ["cls"],
            usage: "clear",
            description: "清空调试命令输出缓冲区",
            handler: () => {
                this.clearOutput();
            }
        });
        this.register({
            name: "modules",
            usage: "modules",
            description: "查看当前已创建框架模块、优先级与轮询状态",
            handler: (_args, ctx) => {
                const snap = FLFrameworkLaunch.dumpModuleDiagnosticsSnapshot();
                ctx.print(`Modules: total=${snap.moduleCount}, updatable=${snap.updatableModuleCount}, session=${snap.sessionVersion}`);
                for (const mod of snap.modules) {
                    ctx.print(`  #${mod.order} ${mod.name} (priority=${mod.priority}, updatable=${mod.updatable})`);
                }
            }
        });
        this.register({
            name: "lowmem",
            usage: "lowmem [warning|critical]",
            description: "手动触发框架全局低内存回收广播",
            handler: (args, ctx) => {
                const raw = (args[0] ?? "warning").toLowerCase();
                const level = raw === "critical" ? "critical" : "warning";
                const res = FLFrameworkLaunch.notifyLowMemory(level);
                ctx.print(`LowMemory(${res.level}): handled=[${res.handledModules.join(", ") || "none"}], errors=${res.errorCount}`);
            }
        });
    }
}

const DEFAULT_PAGE_SIZE = 24;
const DEFAULT_WRAP_COLUMN = 96;
const MIN_PAGE_SIZE = 1;
const MAX_PAGE_SIZE = 240;
const MIN_WRAP_COLUMN = 24;
const MAX_WRAP_COLUMN = 240;
/** 按 id 查找 Inspector panel；不存在时回退到第一个可用 panel。 */
function findRuntimeProfilerInspectorPanel(inspector, panelId) {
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
function createRuntimeProfilerInspectorView(inspector, options = {}) {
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
function createTab(panel, selected) {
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
function buildPanelLines(panel, includeHeader) {
    const lines = [];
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
    }
    else {
        lines.push("Details", "- No detail lines.");
    }
    return lines;
}
function filterLines(lines, filter, searchText) {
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
function lineMatchesWarningOrError(normalizedLine) {
    return normalizedLine.includes("warn")
        || normalizedLine.includes("warning")
        || normalizedLine.includes("error")
        || normalizedLine.includes("[warning]")
        || normalizedLine.includes("[error]");
}
function lineMatchesError(normalizedLine) {
    return normalizedLine.includes("error") || normalizedLine.includes("[error]");
}
function wrapLines(lines, wrapColumn) {
    const wrapped = [];
    for (const line of lines) {
        wrapped.push(...wrapLine(line, wrapColumn));
    }
    return wrapped.length > 0 ? wrapped : ["No matching content."];
}
function wrapLine(line, maxUnits) {
    if (line.length === 0) {
        return [""];
    }
    const result = [];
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
function createPage(renderedLines, totalLineCount, matchedLineCount, options) {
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
function buildPageHint(startLine, endLine, renderedLineCount, hiddenBefore, hiddenAfter) {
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
function buildCopyText(inspector, panel, lines, filter, searchText) {
    const header = [
        inspector.title,
        `Generated: ${new Date(inspector.capturedAt).toISOString()}`,
        `Panel: ${panel ? `${panel.title} (${panel.id})` : "none"}`,
        `Filter: ${filter}${searchText ? ` / search=${searchText}` : ""}`,
        ""
    ];
    return [...header, ...lines].join("\n").trimEnd();
}
function formatEntryValue(entry) {
    if (entry.value == null) {
        return "-";
    }
    if (typeof entry.value === "number") {
        const value = Number.isInteger(entry.value) ? String(entry.value) : entry.value.toFixed(2);
        return entry.unit ? `${value}${entry.unit}` : value;
    }
    return entry.unit ? `${String(entry.value)}${entry.unit}` : String(entry.value);
}
function buildVisualLegendLines(visuals) {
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
function clonePanel(panel) {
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
function cloneVisual(visual) {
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
function normalizeHints(hints) {
    const result = [];
    for (const hint of hints) {
        const normalized = hint.trim();
        if (normalized.length > 0 && !result.includes(normalized)) {
            result.push(normalized);
        }
    }
    return result;
}
function resolveInteger(value, fallback, min, max) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return clampInteger(fallback, min, max);
    }
    return clampInteger(Math.floor(value), min, max);
}
function clampInteger(value, min, max) {
    return Math.min(max, Math.max(min, value));
}
function measureLineUnits(value) {
    let total = 0;
    for (const char of Array.from(value)) {
        total += measureTextUnits(char);
    }
    return total;
}
function measureTextUnits(char) {
    return char.charCodeAt(0) > 255 ? 2 : 1;
}

const DEFAULT_MAX_FRAME_SAMPLES = 120;
const DEFAULT_MAX_TREND_SAMPLES = 120;
const DEFAULT_MAX_LOG_ENTRIES = 300;
const DEFAULT_MAX_TIMELINE_EVENTS = 300;
const DEFAULT_MAX_RESOURCE_ATTRIBUTIONS = 500;
const DEFAULT_SLOW_FRAME_THRESHOLD_MS = 50;
const DEFAULT_WARN_AVERAGE_FPS = 50;
const DEFAULT_ERROR_AVERAGE_FPS = 25;
const DEFAULT_WARN_SLOW_FRAME_RATIO = 0.15;
const DEFAULT_ERROR_SLOW_FRAME_RATIO = 0.3;
const DEFAULT_WARN_DRAW_CALLS = 300;
const DEFAULT_WARN_TRIANGLES = 150000;
const DEFAULT_WARN_GPU_MEMORY_BYTES = 256 * 1024 * 1024;
const DEFAULT_ERROR_GPU_MEMORY_BYTES = 512 * 1024 * 1024;
const DEFAULT_WARN_MEMORY_GROWTH_BYTES = 24 * 1024 * 1024;
const DEFAULT_ERROR_MEMORY_GROWTH_BYTES = 96 * 1024 * 1024;
const DEFAULT_WARN_SUSTAINED_MEMORY_GROWTH_BYTES = 32 * 1024 * 1024;
const DEFAULT_ERROR_SUSTAINED_MEMORY_GROWTH_BYTES = 128 * 1024 * 1024;
const DEFAULT_MONITOR_ENABLED = true;
const DEFAULT_ALLOW_IN_RELEASE = false;
const DEFAULT_SAMPLING_INTERVAL_MS = 500;
const DEFAULT_PANEL_REFRESH_INTERVAL_MS = 500;
const DEFAULT_MIN_SUSTAINED_TREND_WINDOW_MS = 30_000;
const DEFAULT_REMOTE_UPLOAD_ENABLED = false;
const DEFAULT_MONITOR_MAX_PANEL_LINES = 64;
const DEFAULT_MONITOR_MAX_LOG_LINES = 120;
const DEFAULT_CAPTURE_LOG_PAYLOADS = false;
const DEFAULT_REDACT_LOG_TEXT = true;
const DEFAULT_WARN_PROFILER_CAPTURE_MS = 8;
const DEFAULT_ERROR_PROFILER_CAPTURE_MS = 16;
const DEFAULT_LOG_REDACTION_PATTERNS = [
    "[\"']?\\b(?:password|passwd|pwd|token|secret|authorization|auth|session|cookie)\\b[\"']?\\s*[:=]\\s*[\"']?[^\"'\\s,;}]+[\"']?",
    "\\bBearer\\s+[A-Za-z0-9._~+/=-]+",
    "\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b"
];
const DEFAULT_DIAGNOSTIC_BUNDLE_EXPORT_MODE = "safe";
const DIAGNOSTIC_BUNDLE_REDACTION_PATTERNS = [
    "\\bhttps?:\\/\\/[^\\s\"'<>]+",
    "\\b[A-Za-z]:\\\\[^\\s\"'<>]+",
    "(?:\\.{1,2}\\/|\\/)[A-Za-z0-9_.-][^\\s\"'<>]*",
    "\\b(?:asset|bundle|texture|prefab|audio|scene|resource|resources|ui):[^\\s\"'<>]+"
];
const RELEASE_BUILD_TYPES = new Set(["production", "prod", "release", "shipping", "minified"]);
const DEFAULT_WARN_LOG_COUNT = 20;
const DEFAULT_ERROR_LOG_COUNT = 1;
const DEFAULT_WARN_RESOURCE_COUNT = 120;
const DEFAULT_ERROR_RESOURCE_COUNT = 260;
const DEFAULT_WARN_RESOURCE_GROWTH_COUNT = 40;
const DEFAULT_ERROR_RESOURCE_GROWTH_COUNT = 120;
const DEFAULT_WARN_SUSTAINED_RESOURCE_GROWTH_COUNT = 24;
const DEFAULT_ERROR_SUSTAINED_RESOURCE_GROWTH_COUNT = 80;
const DEFAULT_WARN_RESOURCE_MEMORY_BYTES = 128 * 1024 * 1024;
const DEFAULT_ERROR_RESOURCE_MEMORY_BYTES = 384 * 1024 * 1024;
const DEFAULT_WARN_RESOURCE_GPU_MEMORY_BYTES = 128 * 1024 * 1024;
const DEFAULT_ERROR_RESOURCE_GPU_MEMORY_BYTES = 384 * 1024 * 1024;
const DEFAULT_WARN_SUSTAINED_RESOURCE_MEMORY_GROWTH_BYTES = 64 * 1024 * 1024;
const DEFAULT_ERROR_SUSTAINED_RESOURCE_MEMORY_GROWTH_BYTES = 192 * 1024 * 1024;
const DEFAULT_WARN_SUSTAINED_RESOURCE_GPU_MEMORY_GROWTH_BYTES = 64 * 1024 * 1024;
const DEFAULT_ERROR_SUSTAINED_RESOURCE_GPU_MEMORY_GROWTH_BYTES = 192 * 1024 * 1024;
const DEFAULT_WARN_ACTIVE_UI_COUNT = 12;
const DEFAULT_WARN_ACTIVE_UI_GROWTH_COUNT = 4;
const DEFAULT_ERROR_ACTIVE_UI_GROWTH_COUNT = 8;
const DEFAULT_WARN_SUSTAINED_ACTIVE_UI_GROWTH_COUNT = 3;
const DEFAULT_ERROR_SUSTAINED_ACTIVE_UI_GROWTH_COUNT = 6;
const DEFAULT_WARN_ACTIVE_ENTITY_COUNT = 250;
const DEFAULT_WARN_ACTIVE_ENTITY_GROWTH_COUNT = 60;
const DEFAULT_ERROR_ACTIVE_ENTITY_GROWTH_COUNT = 160;
const DEFAULT_WARN_SUSTAINED_ACTIVE_ENTITY_GROWTH_COUNT = 40;
const DEFAULT_ERROR_SUSTAINED_ACTIVE_ENTITY_GROWTH_COUNT = 120;
const DEFAULT_WARN_ACTIVE_OBJECT_POOL_COUNT = 500;
const DEFAULT_WARN_ACTIVE_OBJECT_POOL_GROWTH_COUNT = 80;
const DEFAULT_ERROR_ACTIVE_OBJECT_POOL_GROWTH_COUNT = 200;
const DEFAULT_WARN_SUSTAINED_ACTIVE_OBJECT_POOL_GROWTH_COUNT = 60;
const DEFAULT_ERROR_SUSTAINED_ACTIVE_OBJECT_POOL_GROWTH_COUNT = 180;
const DEFAULT_WARN_NETWORK_ISSUE_COUNT = 1;
const DEFAULT_WARN_DIAGNOSTICS_ISSUE_COUNT = 1;
const DEFAULT_ERROR_DIAGNOSTICS_ISSUE_COUNT = 4;
const MIN_TREND_SAMPLES_FOR_SUSTAINED_RULE = 6;
const LOG_LEVEL_WEIGHT = {
    debug: 0,
    info: 1,
    group: 1,
    groupEnd: 1,
    warn: 2,
    error: 3
};
const REDACTION_REGEX_CACHE = new Map();
function getOrCompileRedactionRegExp(pattern) {
    if (REDACTION_REGEX_CACHE.has(pattern)) {
        return REDACTION_REGEX_CACHE.get(pattern) ?? null;
    }
    let compiled = null;
    try {
        compiled = new RegExp(pattern, "gi");
    }
    catch {
        compiled = null;
    }
    if (REDACTION_REGEX_CACHE.size >= 256) {
        REDACTION_REGEX_CACHE.clear();
    }
    REDACTION_REGEX_CACHE.set(pattern, compiled);
    return compiled;
}
/**
 * 运行时 Profiler 模块。
 * 聚合帧时间采样、慢帧统计、内存摘要、诊断快照和移动端日志缓冲。
 */
class RuntimeProfilerModule extends FLFrameworkModule {
    _settings = RuntimeProfilerModule.createDefaultSettings();
    _hostAdapter = null;
    _renderSampler = null;
    _memorySampler = null;
    _frameSamples = [];
    _trendSamples = [];
    _logs = [];
    _timelineEvents = [];
    _resourceAttributions = new Map();
    _diagnosticBundleSinks = new Map();
    _commandRegistry = new RuntimeCommandRegistry();
    _ruleTrendValues = new Map();
    _incidentLifecycleMap = new Map();
    _sequence = 0;
    _timelineSequence = 0;
    _lastUpdateSampleAt = 0;
    _cachedEnvironmentInfo = null;
    _snapshotCaptureCount = 0;
    _snapshotCaptureTotalMs = 0;
    _snapshotCaptureMaxMs = 0;
    _snapshotCaptureLastMs = 0;
    _bundleBuildCount = 0;
    _bundleBuildTotalMs = 0;
    _bundleBuildMaxMs = 0;
    _bundleBuildLastMs = 0;
    _bundleDispatchCount = 0;
    _bundleDispatchTotalMs = 0;
    _bundleDispatchMaxMs = 0;
    _bundleDispatchLastMs = 0;
    _frameSamplesRecorded = 0;
    _frameSamplesSkipped = 0;
    _frameSamplesThrottled = 0;
    _logEntriesSkipped = 0;
    _timelineEventsSkipped = 0;
    _resourceAttributionsSkipped = 0;
    _dispatchesBlocked = 0;
    _lastPolicyReason;
    _startTime = Date.now();
    init() {
        this._settings = RuntimeProfilerModule.createDefaultSettings();
        this._frameSamples.length = 0;
        this._trendSamples.length = 0;
        this._logs.length = 0;
        this._timelineEvents.length = 0;
        this._resourceAttributions.clear();
        this._diagnosticBundleSinks.clear();
        this._commandRegistry.reset();
        this._ruleTrendValues.clear();
        this._incidentLifecycleMap.clear();
        this._sequence = 0;
        this._timelineSequence = 0;
        this._lastUpdateSampleAt = 0;
        this._cachedEnvironmentInfo = null;
        this.resetSelfMetrics();
        this._startTime = Date.now();
        FLLogger.addLogSink(this);
        addRuntimeProfilerTraceSink(this);
    }
    destroy() {
        FLLogger.removeLogSink(this);
        removeRuntimeProfilerTraceSink(this);
        this._hostAdapter = null;
        this._renderSampler = null;
        this._memorySampler = null;
        this._frameSamples.length = 0;
        this._trendSamples.length = 0;
        this._logs.length = 0;
        this._timelineEvents.length = 0;
        this._resourceAttributions.clear();
        this._diagnosticBundleSinks.clear();
        this._commandRegistry.reset();
        this._ruleTrendValues.clear();
        this._incidentLifecycleMap.clear();
        this._lastUpdateSampleAt = 0;
        this._cachedEnvironmentInfo = null;
        this.resetSelfMetrics();
    }
    update(elapseSeconds, realElapseSec) {
        if (!this.isProfilerCollectionEnabled()) {
            this.recordFramePolicySkip();
            return;
        }
        const timestamp = Date.now();
        if (!this.shouldSampleUpdate(timestamp)) {
            return;
        }
        this.recordFrameSample(realElapseSec || elapseSeconds, timestamp);
    }
    setIncidentStatus(id, status, note) {
        const incidentId = id?.trim();
        if (!incidentId) {
            throw new Error("Incident id is invalid.");
        }
        if (!this.isIncidentStatus(status)) {
            throw new Error(`Incident status ${status} is invalid.`);
        }
        const now = Date.now();
        const previous = this._incidentLifecycleMap.get(incidentId);
        const nextState = {
            exportedAt: previous?.exportedAt,
            exportedBundleIds: previous?.exportedBundleIds ? [...previous.exportedBundleIds] : undefined,
            firstSeenAt: previous?.firstSeenAt ?? now,
            id: incidentId,
            lastSeenAt: previous?.lastSeenAt ?? now,
            note: note ?? previous?.note,
            status,
            updatedAt: now
        };
        this._incidentLifecycleMap.set(incidentId, nextState);
        this.traceIncidentLifecycle(nextState, "profiler.incident.status");
        return this.cloneIncidentLifecycleState(nextState);
    }
    acknowledgeIncident(id, note) {
        return this.setIncidentStatus(id, "acknowledged", note);
    }
    muteIncident(id, note) {
        return this.setIncidentStatus(id, "muted", note);
    }
    resolveIncident(id, note) {
        return this.setIncidentStatus(id, "resolved", note);
    }
    getIncidentLifecycleStates() {
        return Array.from(this._incidentLifecycleMap.values())
            .map((state) => this.cloneIncidentLifecycleState(state))
            .sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id));
    }
    /**
     * 更新 Profiler 配置。
     * @param options 配置项。
     */
    configure(options) {
        this._settings = {
            healthThresholds: this.resolveHealthThresholds(options.healthThresholds, this._settings.healthThresholds),
            maxFrameSamples: this.resolvePositiveInteger(options.maxFrameSamples, this._settings.maxFrameSamples),
            maxLogEntries: this.resolvePositiveInteger(options.maxLogEntries, this._settings.maxLogEntries),
            maxResourceAttributions: this.resolvePositiveInteger(options.maxResourceAttributions, this._settings.maxResourceAttributions),
            maxTimelineEvents: this.resolvePositiveInteger(options.maxTimelineEvents, this._settings.maxTimelineEvents),
            maxTrendSamples: this.resolvePositiveInteger(options.maxTrendSamples, this._settings.maxTrendSamples),
            monitor: this.resolveMonitorSettings(options.monitor, this._settings.monitor),
            slowFrameThresholdMs: this.resolvePositiveNumber(options.slowFrameThresholdMs, this._settings.slowFrameThresholdMs)
        };
        this._lastUpdateSampleAt = 0;
        this.trimFrameSamples();
        this.trimTrendSamples();
        this.trimLogs();
        this.trimTimelineEvents();
        this.trimResourceAttributions();
    }
    /**
     * 更新专业 profiler 监控配置。
     * @param options 监控配置；传空对象会保留当前配置。
     * @returns 当前生效的 profiler 配置。
     */
    configureMonitor(options) {
        this._settings = {
            ...this._settings,
            monitor: this.resolveMonitorSettings(options, this._settings.monitor)
        };
        this._lastUpdateSampleAt = 0;
        return this.createSettingsSnapshot();
    }
    /**
     * 获取当前专业 profiler 监控配置。
     * @returns 当前生效的监控配置。
     */
    getMonitorOptions() {
        return this.cloneMonitorSettings(this._settings.monitor);
    }
    /**
     * 设置跨引擎 profiler 宿主 adapter。
     * @param adapter 宿主 adapter；传入 null 可清除宿主扩展。
     */
    setHostAdapter(adapter) {
        this._hostAdapter = adapter;
        this._cachedEnvironmentInfo = null;
    }
    /**
     * 注册诊断包分发 sink。
     * @param sink 业务、adapter 或测试提供的诊断包接收器。
     */
    addDiagnosticBundleSink(sink) {
        const id = sink?.id?.trim();
        if (!id) {
            throw new Error("Runtime profiler diagnostic bundle sink id is required.");
        }
        if (typeof sink.dispatchDiagnosticBundle !== "function") {
            throw new Error(`Runtime profiler diagnostic bundle sink ${id} is missing dispatchDiagnosticBundle().`);
        }
        this._diagnosticBundleSinks.set(id, sink);
    }
    /**
     * 移除诊断包分发 sink。
     * @param id sink id。
     * @returns 是否移除了已注册 sink。
     */
    removeDiagnosticBundleSink(id) {
        const normalizedId = id.trim();
        return normalizedId.length > 0 ? this._diagnosticBundleSinks.delete(normalizedId) : false;
    }
    /**
     * 清空全部诊断包分发 sink。
     */
    clearDiagnosticBundleSinks() {
        this._diagnosticBundleSinks.clear();
    }
    /**
     * 获取当前注册的诊断包分发 sink id。
     */
    getDiagnosticBundleSinkIds() {
        return [...this._diagnosticBundleSinks.keys()];
    }
    /**
     * 采集当前 profiler 控制面板快照。
     * @returns 可被运行时 UI、远程诊断或引擎示例直接展示的控制项。
     */
    captureControlSnapshot() {
        const settings = this.createSettingsSnapshot();
        const monitor = settings.monitor;
        const ruleThresholds = { ...monitor.rules };
        const collectionEnabled = this.isProfilerCollectionEnabled();
        const buildType = this.resolveCurrentBuildType() ?? "unknown";
        const self = this.captureSelfMetricsSnapshot();
        const items = [
            this.createControlItem("monitor.enabled", "Monitor Enabled", "monitor", monitor.enabled, "boolean", true, "Enable runtime profiler sampling and rules."),
            this.createControlItem("monitor.allowInRelease", "Allow In Release", "monitor", monitor.allowInRelease, "boolean", DEFAULT_ALLOW_IN_RELEASE, "Allow profiler in release builds when the project explicitly opts in."),
            this.createControlItem("monitor.buildType", "Build Type", "monitor", buildType, "readonly", null, "Detected build type used by release gating."),
            this.createControlItem("monitor.remoteUploadEnabled", "Remote Upload", "monitor", monitor.remoteUploadEnabled, "boolean", DEFAULT_REMOTE_UPLOAD_ENABLED, "Allow future remote uploader integrations to send profiler reports."),
            this.createControlItem("diagnostic.bundleSinkCount", "Bundle Sinks", "diagnostic", this._diagnosticBundleSinks.size, "readonly", 0, "Registered diagnostic bundle sinks."),
            this.createControlItem("profiler.self.snapshotCaptureMs", "Snapshot Capture", "profiler", Number(self.lastSnapshotCaptureMs.toFixed(3)), "readonly", 0, "Last profiler snapshot capture cost.", "ms"),
            this.createControlItem("profiler.self.averageCaptureMs", "Average Capture", "profiler", Number(self.averageSnapshotCaptureMs.toFixed(3)), "readonly", 0, "Average profiler snapshot capture cost.", "ms"),
            this.createControlItem("profiler.self.throttledFrames", "Throttled Frames", "profiler", self.frameSamplesThrottled, "readonly", 0, "Frame samples skipped by sampling interval."),
            this.createControlItem("profiler.self.policySkipped", "Policy Skips", "profiler", self.frameSamplesSkipped + self.logEntriesSkipped + self.timelineEventsSkipped + self.resourceAttributionsSkipped, "readonly", 0, "Writes skipped because monitor policy blocked collection."),
            this.createControlItem("monitor.samplingIntervalMs", "Sampling Interval", "sampling", monitor.samplingIntervalMs, "number", DEFAULT_SAMPLING_INTERVAL_MS, "Recommended runtime sampling cadence.", "ms"),
            this.createControlItem("monitor.panelRefreshIntervalMs", "Panel Refresh", "sampling", monitor.panelRefreshIntervalMs, "number", DEFAULT_PANEL_REFRESH_INTERVAL_MS, "Recommended profiler panel refresh cadence.", "ms"),
            this.createControlItem("monitor.minSustainedTrendWindowMs", "Trend Warmup Window", "sampling", monitor.minSustainedTrendWindowMs, "number", DEFAULT_MIN_SUSTAINED_TREND_WINDOW_MS, "Minimum retained trend window before sustained-growth leak rules become active.", "ms"),
            this.createControlItem("monitor.maxPanelLines", "Max Panel Lines", "ui", monitor.maxPanelLines, "number", DEFAULT_MONITOR_MAX_PANEL_LINES, "Maximum text lines per inspector panel."),
            this.createControlItem("monitor.maxLogLines", "Max Log Lines", "ui", monitor.maxLogLines, "number", DEFAULT_MONITOR_MAX_LOG_LINES, "Maximum log lines shown by log panels."),
            this.createControlItem("monitor.captureLogPayloads", "Capture Log Payloads", "logs", monitor.captureLogPayloads, "boolean", DEFAULT_CAPTURE_LOG_PAYLOADS, "Capture raw logger payloads after sanitization."),
            this.createControlItem("monitor.redactLogText", "Redact Log Text", "logs", monitor.redactLogText, "boolean", DEFAULT_REDACT_LOG_TEXT, "Sanitize secrets in buffered and exported log text."),
            this.createControlItem("monitor.logRedactionPatternCount", "Redaction Patterns", "logs", monitor.logRedactionPatterns.length, "readonly", DEFAULT_LOG_REDACTION_PATTERNS.length, "Active log redaction pattern count."),
            this.createControlItem("rules.thresholdCount", "Rule Thresholds", "rules", Object.keys(ruleThresholds).length, "readonly", Object.keys(RuntimeProfilerModule.createDefaultRuleThresholds()).length, "Active profiler rule threshold count."),
            this.createControlItem("rules.warnSustainedMemoryGrowthBytes", "Warn Sustained Memory Growth", "rules", ruleThresholds.warnSustainedMemoryGrowthBytes, "number", DEFAULT_WARN_SUSTAINED_MEMORY_GROWTH_BYTES, "Memory leak warning threshold across the trend window.", "bytes"),
            this.createControlItem("rules.errorSustainedMemoryGrowthBytes", "Error Sustained Memory Growth", "rules", ruleThresholds.errorSustainedMemoryGrowthBytes, "number", DEFAULT_ERROR_SUSTAINED_MEMORY_GROWTH_BYTES, "Memory leak error threshold across the trend window.", "bytes")
        ];
        return {
            actions: [
                {
                    description: "Toggle runtime profiler sampling and rule evaluation.",
                    enabled: true,
                    id: "controls.toggleMonitor",
                    kind: "toggle",
                    label: "Toggle Monitor",
                    targetKey: "monitor.enabled",
                    value: monitor.enabled
                },
                {
                    description: "Update runtime profiler sampling interval in milliseconds.",
                    enabled: true,
                    id: "controls.configure",
                    kind: "configure",
                    label: "Configure Sampling",
                    requiresValue: true,
                    targetKey: "monitor.samplingIntervalMs",
                    value: monitor.samplingIntervalMs
                },
                {
                    description: "Enable or disable remote upload readiness.",
                    enabled: true,
                    id: "controls.remoteUpload",
                    kind: "remoteUpload",
                    label: "Remote Upload",
                    targetKey: "monitor.remoteUploadEnabled",
                    value: monitor.remoteUploadEnabled
                },
                {
                    description: "Export the current inspector report as plain text.",
                    enabled: true,
                    id: "controls.copyReport",
                    kind: "copyReport",
                    label: "Copy Report"
                },
                {
                    description: "Export the current runtime diagnostic bundle as JSON.",
                    enabled: true,
                    id: "controls.copyBundle",
                    kind: "copyBundle",
                    label: "Copy Bundle"
                },
                {
                    description: "Dispatch the current runtime diagnostic bundle to registered sinks.",
                    enabled: collectionEnabled && monitor.remoteUploadEnabled && this._diagnosticBundleSinks.size > 0,
                    id: "controls.dispatchBundle",
                    kind: "dispatchBundle",
                    label: "Dispatch Bundle"
                }
            ],
            capturedAt: Date.now(),
            items,
            ruleThresholds,
            settings
        };
    }
    /**
     * 设置引擎渲染采样器。
     * @param sampler 渲染采样器；传入 null 可禁用渲染统计。
     */
    setRenderSampler(sampler) {
        this._renderSampler = sampler;
    }
    /**
     * 设置宿主内存采样器。
     * @param sampler 内存采样器；传入 null 可禁用宿主内存统计。
     */
    setMemorySampler(sampler) {
        this._memorySampler = sampler;
    }
    /**
     * 通过统一 action execution 协议执行 profiler 动作。
     * @param request 动作执行请求。
     * @returns 动作执行结果。
     */
    executeInspectorAction(request) {
        const actionId = request.actionId?.trim();
        if (!actionId) {
            return this.createActionExecutionResult(request, null, {
                handled: false,
                message: "Action id is required.",
                success: false
            });
        }
        const controls = this.captureControlSnapshot();
        const inspector = this.captureInspectorSnapshot(request.inspectorOptions);
        const action = this.findInspectorAction(actionId, controls, inspector);
        const context = {
            action,
            controls,
            inspector,
            request,
            settings: this.createSettingsSnapshot()
        };
        const builtInResult = this.executeBuiltInInspectorAction(request, context);
        if (builtInResult) {
            return builtInResult;
        }
        if (typeof this._hostAdapter?.executeProfilerAction === "function") {
            try {
                const result = this._hostAdapter.executeProfilerAction(request, context);
                if (result) {
                    return this.createActionExecutionResult(request, action, result);
                }
            }
            catch (error) {
                return this.createActionExecutionResult(request, action, {
                    handled: true,
                    message: error instanceof Error ? error.message : String(error),
                    success: false
                });
            }
        }
        return this.createActionExecutionResult(request, action, {
            handled: false,
            message: `Unsupported profiler action: ${actionId}`,
            success: false
        });
    }
    /**
     * 更新指定 control item 的值。
     * @param controlKey 控制项 key。
     * @param value 新值。
     * @returns 动作执行结果。
     */
    updateControlValue(controlKey, value) {
        return this.executeInspectorAction({
            actionId: "controls.configure",
            controlKey,
            value
        });
    }
    /**
     * 获取内置调试命令注册表实例。
     */
    get commands() {
        return this._commandRegistry;
    }
    /**
     * 注册一条开发/测试期调试命令，返回幂等取消注册函数。
     * @param definition 命令定义。
     * @returns 取消注册闭包。
     */
    registerCommand(definition) {
        return this._commandRegistry.register(definition);
    }
    /**
     * 按名称或别名移除已注册调试命令。
     * @param name 命令名称。
     * @returns 移除成功时返回 `true`。
     */
    unregisterCommand(name) {
        return this._commandRegistry.unregister(name);
    }
    /**
     * 执行调试命令行字符串。
     * @param commandLine 命令行输入文本。
     * @returns 命令执行结果。
     */
    executeCommand(commandLine) {
        return this._commandRegistry.execute(commandLine);
    }
    /**
     * 异步执行调试命令行字符串（等待异步命令完成）。
     * @param commandLine 命令行输入文本。
     * @returns 命令执行结果。
     */
    executeCommandAsync(commandLine) {
        return this._commandRegistry.executeAsync(commandLine);
    }
    /**
     * 获取调试命令前缀补全候选列表。
     * @param prefix 输入前缀。
     * @returns 匹配的命令名数组。
     */
    getCommandSuggestions(prefix = "") {
        return this._commandRegistry.getSuggestions(prefix);
    }
    /**
     * 清空调试命令面板输出记录。
     */
    clearCommandOutput() {
        this._commandRegistry.clearOutput();
    }
    /**
     * 按名称查找渲染计数器。
     * @param source Profiler 快照或渲染统计。
     * @param name 计数器稳定名称。
     * @returns 匹配的计数器；不存在时返回 null。
     */
    static findRenderCounter(source, name) {
        if (!name) {
            return null;
        }
        const render = "render" in source ? source.render : source;
        return render.counterMap?.[name] ?? render.counters?.find((counter) => counter.name === name) ?? null;
    }
    /**
     * 记录一帧耗时。
     * @param deltaSeconds 帧间隔，单位秒。
     */
    recordFrame(deltaSeconds) {
        if (!this.isProfilerCollectionEnabled()) {
            this.recordFramePolicySkip();
            return;
        }
        this.recordFrameSample(deltaSeconds, Date.now());
    }
    recordFrameSample(deltaSeconds, timestamp) {
        if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
            return;
        }
        const deltaMs = deltaSeconds * 1000;
        this._frameSamples.push({
            deltaMs,
            fps: deltaMs > 0 ? 1000 / deltaMs : 0,
            timestamp
        });
        this._frameSamplesRecorded++;
        this.trimFrameSamples();
    }
    /**
     * 接收 `FLLogger` 旁路日志。
     * @param entry 日志条目。
     */
    log(entry) {
        if (!this.isProfilerCollectionEnabled()) {
            this._logEntriesSkipped++;
            this._lastPolicyReason = this.createProfilerDisabledReason();
            return;
        }
        const safeText = this.sanitizeLogText(entry.text);
        const capturePayloads = this._settings.monitor.captureLogPayloads;
        this._logs.push({
            level: entry.level,
            message: capturePayloads ? this.sanitizeLogPayload(entry.message) : safeText,
            optionalParams: capturePayloads ? entry.optionalParams.map((item) => this.sanitizeLogPayload(item)) : [],
            sequence: entry.sequence,
            text: safeText,
            timestamp: entry.timestamp
        });
        this.trimLogs();
        if (entry.level === "warn" || entry.level === "error") {
            this.recordTimelineEvent({
                category: "log",
                data: {
                    sequence: entry.sequence,
                    text: safeText
                },
                name: entry.level,
                severity: entry.level === "error" ? "error" : "warning",
                source: "FLLogger",
                timestamp: entry.timestamp
            });
        }
    }
    /**
     * 查询最近日志。
     * @param options 查询条件。
     */
    getRecentLogs(options) {
        const filtered = this.filterLogs(options);
        const limit = this.resolvePositiveInteger(options?.limit, filtered.length);
        const limited = options?.reverse
            ? filtered.slice().reverse().slice(0, limit)
            : filtered.slice(Math.max(0, filtered.length - limit));
        return limited.map((entry) => ({
            level: entry.level,
            message: entry.message,
            optionalParams: [...entry.optionalParams],
            sequence: entry.sequence,
            text: entry.text,
            timestamp: entry.timestamp
        }));
    }
    /**
     * 清空日志缓冲。
     */
    clearLogs() {
        this._logs.length = 0;
    }
    /**
     * 记录运行时 Timeline 事件。
     * @param input Timeline 事件输入。
     * @returns 已写入的事件；输入无效时返回 null。
     */
    recordTimelineEvent(input) {
        if (!this.isProfilerCollectionEnabled()) {
            this._timelineEventsSkipped++;
            this._lastPolicyReason = this.createProfilerDisabledReason();
            return null;
        }
        const category = input.category?.trim();
        const name = input.name?.trim();
        if (!category || !name) {
            return null;
        }
        const event = {
            category,
            correlationId: input.correlationId,
            data: input.data ? { ...input.data } : undefined,
            durationMs: this.resolveOptionalNonNegativeNumber(input.durationMs),
            name,
            ownerId: input.ownerId,
            ownerType: input.ownerType,
            sequence: ++this._timelineSequence,
            severity: input.severity ?? "info",
            source: input.source,
            tags: input.tags ? [...input.tags] : undefined,
            timestamp: this.resolveTimestamp(input.timestamp)
        };
        this._timelineEvents.push(event);
        this.trimTimelineEvents();
        return this.cloneTimelineEvent(event);
    }
    /**
     * 查询 Timeline 事件。
     * @param options 查询参数。
     */
    getTimelineEvents(options) {
        const filtered = this.filterTimelineEvents(options);
        const limit = this.resolvePositiveInteger(options?.limit, filtered.length);
        const limited = options?.reverse
            ? filtered.slice().reverse().slice(0, limit)
            : filtered.slice(Math.max(0, filtered.length - limit));
        return limited.map((event) => this.cloneTimelineEvent(event));
    }
    /**
     * 清空 Timeline 事件。
     */
    clearTimelineEvents() {
        this._timelineEvents.length = 0;
    }
    /**
     * 写入或更新资源归因记录。
     * @param input 资源归因输入。
     * @returns 已写入的资源归因记录；输入无效时返回 null。
     */
    upsertResourceAttribution(input) {
        if (!this.isProfilerCollectionEnabled()) {
            this._resourceAttributionsSkipped++;
            this._lastPolicyReason = this.createProfilerDisabledReason();
            return null;
        }
        const id = input.id?.trim();
        const kind = input.kind?.trim();
        const key = input.key?.trim();
        if (!id || !kind || !key) {
            return null;
        }
        const attribution = {
            data: input.data ? { ...input.data } : undefined,
            dependencies: input.dependencies ? [...input.dependencies] : undefined,
            gpuMemoryBytes: this.resolveOptionalNonNegativeNumber(input.gpuMemoryBytes),
            id,
            kind,
            key,
            lastUpdated: Date.now(),
            ownerId: input.ownerId,
            ownerName: input.ownerName,
            ownerType: input.ownerType,
            refCount: this.resolveOptionalNonNegativeNumber(input.refCount),
            sizeBytes: this.resolveOptionalNonNegativeNumber(input.sizeBytes),
            source: input.source,
            tags: input.tags ? [...input.tags] : undefined
        };
        this._resourceAttributions.delete(id);
        this._resourceAttributions.set(id, attribution);
        this.trimResourceAttributions();
        return this.cloneResourceAttribution(attribution);
    }
    /**
     * 删除资源归因记录。
     * @param id 资源归因 id。
     */
    removeResourceAttribution(id) {
        return this._resourceAttributions.delete(id);
    }
    /**
     * 查询资源归因记录。
     * @param options 查询参数。
     */
    getResourceAttributions(options) {
        const filtered = this.filterResourceAttributions(options);
        const limit = this.resolvePositiveInteger(options?.limit, filtered.length);
        const limited = options?.reverse
            ? filtered.slice().reverse().slice(0, limit)
            : filtered.slice(Math.max(0, filtered.length - limit));
        return limited.map((attribution) => this.cloneResourceAttribution(attribution));
    }
    /**
     * 清空资源归因记录。
     */
    clearResourceAttributions() {
        this._resourceAttributions.clear();
    }
    /**
     * 采集当前 Profiler 快照。
     * @param options 采集选项。
     */
    captureSnapshot(options) {
        const captureStartedAt = this.readHighResolutionNowMs();
        const capturedAt = Date.now();
        const collectionEnabled = this.isProfilerCollectionEnabled();
        const logs = collectionEnabled ? this.getRecentLogs(options?.logOptions) : [];
        const logSummary = collectionEnabled ? this.buildLogSummary(logs) : this.createEmptyLogSummary();
        const frame = collectionEnabled ? this.buildFrameStats() : this.buildFrameStats([]);
        const render = collectionEnabled ? this.captureRenderStats() : this.createProfilerDisabledRenderStats();
        const memory = collectionEnabled ? this.captureMemoryStats(capturedAt, render) : this.createProfilerDisabledMemoryStats();
        const timeline = collectionEnabled ? this.getTimelineEvents(options?.timelineOptions) : [];
        const resources = collectionEnabled ? this.getResourceAttributions(options?.resourceOptions) : [];
        const diagnostics = collectionEnabled && options?.includeDiagnostics ? this.captureDiagnosticsSnapshot(options) : null;
        const resourceSummary = collectionEnabled ? this.buildResourceSummary(resources) : this.createEmptyResourceSummary();
        const timelineSummary = collectionEnabled ? this.buildTimelineSummary(timeline) : this.createEmptyTimelineSummary();
        if (collectionEnabled) {
            this.recordTrendSample(capturedAt, memory, render, {
                activeEntityCount: this.readDiagnosticsSectionNumber(diagnostics, "entity", ["entityCount", "loadingEntityCount"]),
                activeObjectPoolCount: this.readDiagnosticsSectionNumber(diagnostics, "objectPool", ["objectCount", "poolCount"]),
                activeUiCount: this.readDiagnosticsSectionNumber(diagnostics, "ui", ["loadedUICtrlCount", "loadingUICtrlCount", "uiCount"]),
                diagnosticsIssueCount: diagnostics?.issues.filter((issue) => issue.severity !== "info").length ?? 0,
                errorLogCount: logSummary.errorCount,
                networkIssueCount: this.countDiagnosticsSectionIssues(diagnostics, "network"),
                resourceCount: resourceSummary.totalCount,
                resourceGpuMemoryBytes: resourceSummary.totalGpuMemoryBytes,
                resourceSizeBytes: resourceSummary.totalSizeBytes,
                warnLogCount: logSummary.warnCount
            });
        }
        this.recordSnapshotCaptureOverhead(this.readHighResolutionElapsedMs(captureStartedAt));
        const self = this.captureSelfMetricsSnapshot(capturedAt);
        return {
            capturedAt,
            diagnostics,
            frame,
            health: this.buildHealthSummary(frame, render, memory, logSummary, self),
            logs,
            logSummary,
            memory,
            render,
            resources,
            resourceSummary,
            sequence: ++this._sequence,
            self,
            settings: this.createSettingsSnapshot(),
            timeline,
            timelineSummary,
            trends: collectionEnabled ? this._trendSamples.map((sample) => ({ ...sample })) : [],
            uptimeMs: Math.max(0, capturedAt - this._startTime)
        };
    }
    /**
     * 创建一份可导出的 Profiler 诊断报告。
     * @param options 报告导出选项。
     * @returns 结构化报告和纯文本报告。
     */
    createReport(options) {
        const snapshot = this.captureSnapshot(options);
        const title = options?.title?.trim() || "Runtime Profiler Report";
        const summaryLines = this.buildReportSummaryLines(snapshot, options);
        return {
            generatedAt: snapshot.capturedAt,
            snapshot,
            summaryLines,
            text: [title, `Generated: ${new Date(snapshot.capturedAt).toISOString()}`, "", ...summaryLines].join("\n"),
            title
        };
    }
    /**
     * 导出一份纯文本 Profiler 诊断报告。
     * @param options 报告导出选项。
     * @returns 可复制或上传的纯文本报告。
     */
    exportReportText(options) {
        return this.createReport(options).text;
    }
    /**
     * 采集一份面向运行时调试面板的 Inspector 快照。
     * @param options Inspector 采集选项。
     * @returns 可直接供跨引擎调试 UI 渲染的 Inspector 快照。
     */
    captureInspectorSnapshot(options) {
        const inspectorOptions = {
            ...options,
            maxLogLines: options?.maxLogLines ?? this._settings.monitor.maxLogLines,
            maxPanelLines: options?.maxPanelLines ?? this._settings.monitor.maxPanelLines,
            includeDiagnostics: options?.includeDiagnostics ?? true
        };
        const snapshot = this.captureSnapshot(inspectorOptions);
        const title = options?.title?.trim() || "Runtime Inspector";
        const ruleResults = this.evaluateRuleResults(snapshot);
        const incidents = this.buildRuntimeProfilerIncidents(snapshot, ruleResults);
        const panels = this.buildInspectorPanels(snapshot, ruleResults, incidents, inspectorOptions);
        const alertCount = snapshot.health.alerts.length;
        const issueCount = snapshot.diagnostics?.issues.length ?? 0;
        const severity = this.resolveInspectorSeverity(snapshot.health.severity, panels);
        return {
            alertCount,
            capturedAt: snapshot.capturedAt,
            incidents,
            issueCount,
            panelCount: panels.length,
            panels,
            ruleResults,
            sequence: snapshot.sequence,
            severity,
            snapshot,
            text: this.formatInspectorText(title, snapshot.capturedAt, severity, panels),
            title
        };
    }
    /**
     * 采集一份可直接交给跨引擎运行时 UI 消费的 inspector view model。
     * @param options Inspector 采集与 view-model 分页、过滤、搜索配置。
     * @returns 可渲染的 inspector view model。
     */
    captureInspectorView(options) {
        return createRuntimeProfilerInspectorView(this.captureInspectorSnapshot(options), options);
    }
    /**
     * 导出一份纯文本 Runtime Inspector 报告。
     * @param options Inspector 采集选项。
     * @returns 可复制或上传的纯文本 Inspector 报告。
     */
    exportInspectorText(options) {
        return this.captureInspectorSnapshot(options).text;
    }
    /**
     * 采集宿主环境信息。
     * @returns 可进入诊断包的宿主环境快照。
     */
    captureEnvironmentInfo() {
        if (this._cachedEnvironmentInfo) {
            return this.cloneEnvironmentInfo(this._cachedEnvironmentInfo);
        }
        const fallback = this.createDefaultEnvironmentInfo();
        if (typeof this._hostAdapter?.captureEnvironmentInfo !== "function") {
            const environment = {
                ...fallback,
                notes: ["No host adapter environment sampler registered."]
            };
            this._cachedEnvironmentInfo = environment;
            return this.cloneEnvironmentInfo(environment);
        }
        try {
            const environment = this.mergeEnvironmentInfo(fallback, this._hostAdapter.captureEnvironmentInfo());
            this._cachedEnvironmentInfo = environment;
            return this.cloneEnvironmentInfo(environment);
        }
        catch (error) {
            const environment = {
                ...fallback,
                notes: [`Environment sampler failed: ${error instanceof Error ? error.message : String(error)}`]
            };
            this._cachedEnvironmentInfo = environment;
            return this.cloneEnvironmentInfo(environment);
        }
    }
    /**
     * 创建跨引擎运行诊断包。
     * @param options 诊断包采集选项。
     * @returns 适合玩家反馈、QA 附件或远程上报的结构化诊断包。
     */
    createDiagnosticBundle(options) {
        const bundleStartedAt = this.readHighResolutionNowMs();
        const exportMode = options?.exportMode ?? DEFAULT_DIAGNOSTIC_BUNDLE_EXPORT_MODE;
        const title = options?.title?.trim() || "Runtime Profiler Diagnostic Bundle";
        let inspector = this.captureInspectorSnapshot({
            ...options,
            title
        });
        const controls = this.captureControlSnapshot();
        const environment = this.captureEnvironmentInfo();
        const generatedAt = inspector.capturedAt;
        const bundleId = options?.bundleId?.trim() || `fl-profiler-${inspector.sequence}-${generatedAt}`;
        inspector = this.markInspectorIncidentsExported(inspector, bundleId, generatedAt);
        const reportSummaryLines = this.buildReportSummaryLines(inspector.snapshot, options);
        const report = {
            generatedAt,
            snapshot: inspector.snapshot,
            summaryLines: reportSummaryLines,
            text: [title, `Generated: ${new Date(generatedAt).toISOString()}`, "", ...reportSummaryLines].join("\n"),
            title
        };
        const summaryLines = this.buildDiagnosticBundleSummaryLines({
            bundleId,
            controls,
            environment,
            inspector,
            report
        });
        this.recordBundleBuildOverhead(this.readHighResolutionElapsedMs(bundleStartedAt));
        const self = this.captureSelfMetricsSnapshot();
        const bundle = {
            buildId: this.normalizeOptionalText(options?.buildId),
            bundleId,
            controls,
            environment,
            exportMode,
            generatedAt,
            inspector,
            metadata: this.cloneMetadata(options?.metadata),
            report,
            runtimeId: this.normalizeOptionalText(options?.runtimeId),
            schemaVersion: "fl.profiler.bundle.v1",
            self,
            sessionId: this.normalizeOptionalText(options?.sessionId),
            summaryLines,
            tags: this.normalizeTags(options?.tags),
            text: [title, `Generated: ${new Date(generatedAt).toISOString()}`, "", ...summaryLines].join("\n"),
            title
        };
        return exportMode === "safe" ? this.sanitizeDiagnosticBundle(bundle) : bundle;
    }
    /**
     * 导出跨引擎运行诊断包 JSON。
     * @param options 诊断包采集选项。
     * @returns 可复制、上传或作为玩家反馈附件的 JSON 字符串。
     */
    exportDiagnosticBundleJson(options) {
        return JSON.stringify(this.createDiagnosticBundle(options), null, 2);
    }
    /**
     * 生成并分发诊断包到已注册 sink。
     * @param options 诊断包采集与分发选项。
     * @returns 分发摘要，可用于 UI、日志、远程调试或测试断言。
     */
    dispatchDiagnosticBundle(options) {
        const dispatchStartedAt = this.readHighResolutionNowMs();
        const bundle = this.createDiagnosticBundle(options);
        if (!this.isProfilerCollectionEnabled()) {
            this._dispatchesBlocked++;
            this._lastPolicyReason = this.createProfilerDisabledReason();
            return this.createFinalDiagnosticBundleDispatchSummary(bundle, [{
                    handled: false,
                    message: this.createProfilerDisabledReason(),
                    sinkId: "<disabled>",
                    success: false
                }], dispatchStartedAt);
        }
        if (!this._settings.monitor.remoteUploadEnabled) {
            this._dispatchesBlocked++;
            this._lastPolicyReason = "Diagnostic bundle dispatch is disabled by monitor.remoteUploadEnabled.";
            return this.createFinalDiagnosticBundleDispatchSummary(bundle, [{
                    handled: false,
                    message: "Diagnostic bundle dispatch is disabled by monitor.remoteUploadEnabled.",
                    sinkId: "<disabled>",
                    success: false
                }], dispatchStartedAt);
        }
        const requestedSinkIds = this.normalizeDiagnosticBundleSinkIds(options?.sinkIds);
        const results = [];
        if (requestedSinkIds.length > 0) {
            for (const sinkId of requestedSinkIds) {
                const sink = this._diagnosticBundleSinks.get(sinkId);
                if (!sink) {
                    results.push({
                        handled: false,
                        message: `Diagnostic bundle sink not found: ${sinkId}`,
                        sinkId,
                        success: false
                    });
                    continue;
                }
                results.push(this.dispatchDiagnosticBundleToSink(sinkId, sink, bundle));
            }
        }
        else {
            for (const [sinkId, sink] of this._diagnosticBundleSinks) {
                if (sink.enabled === false) {
                    continue;
                }
                results.push(this.dispatchDiagnosticBundleToSink(sinkId, sink, bundle));
            }
            if (results.length === 0) {
                results.push({
                    handled: false,
                    message: "No diagnostic bundle sinks registered or enabled.",
                    sinkId: "<none>",
                    success: false
                });
            }
        }
        return this.createFinalDiagnosticBundleDispatchSummary(bundle, results, dispatchStartedAt);
    }
    createFinalDiagnosticBundleDispatchSummary(bundle, results, startedAt) {
        this.recordBundleDispatchOverhead(this.readHighResolutionElapsedMs(startedAt));
        return this.createDiagnosticBundleDispatchSummary({
            ...bundle,
            self: this.captureSelfMetricsSnapshot()
        }, results);
    }
    executeBuiltInInspectorAction(request, context) {
        const action = context.action;
        const actionId = request.actionId.trim();
        const kind = action?.kind ?? this.resolveActionKindFromId(actionId);
        const targetKey = request.controlKey?.trim() || action?.targetKey?.trim();
        if (action?.enabled === false) {
            return this.createActionExecutionResult(request, action, {
                handled: true,
                message: `Profiler action is disabled: ${actionId}`,
                success: false
            });
        }
        switch (kind) {
            case "toggle":
                if (!targetKey) {
                    return this.createActionExecutionResult(request, action, {
                        handled: true,
                        message: `Toggle action ${actionId} is missing targetKey.`,
                        success: false
                    });
                }
                return this.executeControlMutation(request, action, targetKey, request.value, true);
            case "configure":
                if (!targetKey) {
                    return this.createActionExecutionResult(request, action, {
                        handled: true,
                        message: `Configure action ${actionId} is missing targetKey.`,
                        success: false
                    });
                }
                return this.executeControlMutation(request, action, targetKey, request.value, false);
            case "remoteUpload":
                return this.executeControlMutation(request, action, targetKey || "monitor.remoteUploadEnabled", request.value, true);
            case "clearLogs":
                this.clearLogs();
                return this.createActionExecutionResult(request, action, {
                    handled: true,
                    message: "Runtime profiler logs cleared.",
                    success: true
                });
            case "copyReport": {
                const text = this.exportInspectorText(request.inspectorOptions);
                return this.createActionExecutionResult(request, action, {
                    handled: true,
                    message: "Runtime profiler inspector text exported.",
                    success: true,
                    text
                });
            }
            case "copyBundle": {
                const bundle = this.createDiagnosticBundle(request.bundleOptions ?? request.inspectorOptions);
                return this.createActionExecutionResult(request, action, {
                    bundle,
                    handled: true,
                    message: "Runtime profiler diagnostic bundle exported.",
                    success: true,
                    text: JSON.stringify(bundle, null, 2)
                });
            }
            case "dispatchBundle": {
                const dispatch = this.dispatchDiagnosticBundle(request.dispatchOptions ?? request.bundleOptions ?? request.inspectorOptions);
                const requireSuccess = request.dispatchOptions?.requireSuccess ?? true;
                const success = requireSuccess
                    ? dispatch.successCount > 0 && dispatch.failureCount === 0
                    : dispatch.failureCount === 0;
                return this.createActionExecutionResult(request, action, {
                    bundle: dispatch.bundle,
                    dispatch,
                    handled: true,
                    message: success
                        ? "Runtime profiler diagnostic bundle dispatched."
                        : "Runtime profiler diagnostic bundle dispatch failed.",
                    success,
                    text: dispatch.text
                });
            }
            case "command": {
                const rawCommand = typeof request.value === "string"
                    ? request.value
                    : (typeof action?.value === "string" ? action.value : "");
                if (!rawCommand.trim()) {
                    return this.createActionExecutionResult(request, action, {
                        handled: true,
                        kind: "command",
                        message: "Command text is required.",
                        success: false
                    });
                }
                const cmdRes = this._commandRegistry.execute(rawCommand);
                return this.createActionExecutionResult(request, action, {
                    handled: true,
                    kind: "command",
                    message: cmdRes.message,
                    success: cmdRes.success,
                    text: cmdRes.outputLines.join("\n"),
                    value: rawCommand
                });
            }
            default:
                return null;
        }
    }
    dispatchDiagnosticBundleToSink(sinkId, sink, bundle) {
        try {
            const result = sink.dispatchDiagnosticBundle(bundle);
            if (!result) {
                return {
                    handled: false,
                    kind: sink.kind,
                    message: `Diagnostic bundle sink did not handle bundle: ${sinkId}`,
                    sinkId,
                    success: false
                };
            }
            const resultSinkId = result.sinkId?.trim() || sinkId;
            return {
                handled: Boolean(result.handled),
                kind: result.kind ?? sink.kind,
                message: result.message,
                metadata: this.cloneMetadata(result.metadata),
                path: this.normalizeOptionalText(result.path),
                sinkId: resultSinkId,
                success: Boolean(result.success),
                text: result.text,
                url: this.normalizeOptionalText(result.url)
            };
        }
        catch (error) {
            return {
                handled: true,
                kind: sink.kind,
                message: error instanceof Error ? error.message : String(error),
                sinkId,
                success: false
            };
        }
    }
    createDiagnosticBundleDispatchSummary(bundle, results) {
        const handledCount = results.filter((result) => result.handled).length;
        const successCount = results.filter((result) => result.success).length;
        const failureCount = results.filter((result) => !result.success).length;
        const lines = [
            `Bundle Dispatch: ${bundle.bundleId}`,
            `Generated: ${new Date(bundle.generatedAt).toISOString()}`,
            `Results: success=${successCount}, failure=${failureCount}, handled=${handledCount}`,
            "",
            ...results.map((result) => {
                const status = result.success ? "success" : "failed";
                const target = result.url ?? result.path ?? result.text ?? result.message ?? "";
                return `- ${result.sinkId} [${result.kind ?? "custom"}] ${status}${target ? `: ${target}` : ""}`;
            })
        ];
        return {
            bundle,
            failureCount,
            handledCount,
            results: [...results],
            successCount,
            text: lines.join("\n")
        };
    }
    normalizeDiagnosticBundleSinkIds(sinkIds) {
        if (!sinkIds) {
            return [];
        }
        return [...new Set(sinkIds.map((sinkId) => sinkId.trim()).filter((sinkId) => sinkId.length > 0))];
    }
    executeControlMutation(request, action, controlKey, inputValue, allowToggleFallback) {
        const controlSnapshot = this.captureControlSnapshot();
        const controlItem = controlSnapshot.items.find((item) => item.key === controlKey) ?? null;
        if (!controlItem) {
            return this.createActionExecutionResult(request, action, {
                controlKey,
                handled: true,
                message: `Unknown control key: ${controlKey}`,
                success: false
            });
        }
        if (!controlItem.editable) {
            return this.createActionExecutionResult(request, action, {
                controlKey,
                handled: true,
                message: `Control item is readonly: ${controlKey}`,
                success: false
            });
        }
        const normalizedValue = this.normalizeControlMutationValue(controlItem, inputValue, allowToggleFallback);
        if (normalizedValue === undefined) {
            return this.createActionExecutionResult(request, action, {
                controlKey,
                handled: true,
                message: `Invalid control value for ${controlKey}.`,
                success: false
            });
        }
        const settings = this.applyControlMutation(controlKey, normalizedValue);
        if (!settings) {
            return this.createActionExecutionResult(request, action, {
                controlKey,
                handled: true,
                message: `Control mutation is not supported yet: ${controlKey}`,
                success: false
            });
        }
        return this.createActionExecutionResult(request, action, {
            controlKey,
            handled: true,
            message: `Updated ${controlKey}.`,
            success: true,
            value: normalizedValue
        });
    }
    normalizeControlMutationValue(item, value, allowToggleFallback) {
        switch (item.type) {
            case "boolean":
                if (typeof value === "boolean") {
                    return value;
                }
                if (typeof value === "string") {
                    const normalized = value.trim().toLowerCase();
                    if (normalized === "true" || normalized === "1" || normalized === "on") {
                        return true;
                    }
                    if (normalized === "false" || normalized === "0" || normalized === "off") {
                        return false;
                    }
                }
                if (allowToggleFallback && typeof item.value === "boolean") {
                    return !item.value;
                }
                return undefined;
            case "number": {
                const parsedValue = typeof value === "number"
                    ? value
                    : typeof value === "string" && value.trim().length > 0
                        ? Number(value)
                        : NaN;
                return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : undefined;
            }
            case "text":
                return typeof value === "string" ? value : undefined;
            default:
                return undefined;
        }
    }
    applyControlMutation(controlKey, value) {
        switch (controlKey) {
            case "monitor.enabled":
                return this.configureMonitor({ enabled: value === true });
            case "monitor.allowInRelease":
                return this.configureMonitor({ allowInRelease: value === true });
            case "monitor.buildType":
                return this.configureMonitor({ buildType: typeof value === "string" ? value : undefined });
            case "monitor.remoteUploadEnabled":
                return this.configureMonitor({ remoteUploadEnabled: value === true });
            case "monitor.samplingIntervalMs":
                return this.configureMonitor({ samplingIntervalMs: typeof value === "number" ? value : undefined });
            case "monitor.panelRefreshIntervalMs":
                return this.configureMonitor({ panelRefreshIntervalMs: typeof value === "number" ? value : undefined });
            case "monitor.minSustainedTrendWindowMs":
                return this.configureMonitor({ minSustainedTrendWindowMs: typeof value === "number" ? value : undefined });
            case "monitor.maxPanelLines":
                return this.configureMonitor({ maxPanelLines: typeof value === "number" ? value : undefined });
            case "monitor.maxLogLines":
                return this.configureMonitor({ maxLogLines: typeof value === "number" ? value : undefined });
            case "monitor.captureLogPayloads":
                return this.configureMonitor({ captureLogPayloads: value === true });
            case "monitor.redactLogText":
                return this.configureMonitor({ redactLogText: value === true });
            default:
                if (!controlKey.startsWith("rules.") || typeof value !== "number") {
                    return null;
                }
                return this.configureMonitor({
                    rules: {
                        [controlKey.slice("rules.".length)]: value
                    }
                });
        }
    }
    createActionExecutionResult(request, action, partial) {
        return {
            actionId: request.actionId,
            bundle: partial.bundle,
            controls: partial.controls ?? this.captureControlSnapshot(),
            dispatch: partial.dispatch,
            handled: partial.handled,
            inspector: partial.inspector ?? this.captureInspectorSnapshot(request.inspectorOptions),
            kind: partial.kind ?? action?.kind,
            message: partial.message,
            controlKey: partial.controlKey,
            settings: partial.settings ?? this.createSettingsSnapshot(),
            success: partial.success,
            text: partial.text,
            value: partial.value
        };
    }
    findInspectorAction(actionId, controls, inspector) {
        return controls.actions.find((action) => action.id === actionId)
            ?? inspector.panels.flatMap((panel) => panel.actions ?? []).find((action) => action.id === actionId)
            ?? null;
    }
    resolveActionKindFromId(actionId) {
        if (actionId.endsWith(".copyReport") || actionId === "controls.copyReport") {
            return "copyReport";
        }
        if (actionId.endsWith(".copyBundle") || actionId === "controls.copyBundle") {
            return "copyBundle";
        }
        if (actionId.endsWith(".dispatchBundle") || actionId === "controls.dispatchBundle") {
            return "dispatchBundle";
        }
        if (actionId === "clearLogs" || actionId.endsWith(".clearLogs")) {
            return "clearLogs";
        }
        if (actionId === "controls.toggleMonitor") {
            return "toggle";
        }
        if (actionId === "controls.configure") {
            return "configure";
        }
        if (actionId === "controls.remoteUpload") {
            return "remoteUpload";
        }
        if (actionId.startsWith("commands.")) {
            return "command";
        }
        return undefined;
    }
    readHighResolutionNowMs() {
        const globalScope = globalThis;
        if (typeof globalScope.performance?.now === "function") {
            return globalScope.performance.now();
        }
        return Date.now();
    }
    readHighResolutionElapsedMs(startedAt) {
        return Math.max(0, this.readHighResolutionNowMs() - startedAt);
    }
    recordFramePolicySkip() {
        this._frameSamplesSkipped++;
        this._lastPolicyReason = this.createProfilerDisabledReason();
    }
    resetSelfMetrics() {
        this._snapshotCaptureCount = 0;
        this._snapshotCaptureTotalMs = 0;
        this._snapshotCaptureMaxMs = 0;
        this._snapshotCaptureLastMs = 0;
        this._bundleBuildCount = 0;
        this._bundleBuildTotalMs = 0;
        this._bundleBuildMaxMs = 0;
        this._bundleBuildLastMs = 0;
        this._bundleDispatchCount = 0;
        this._bundleDispatchTotalMs = 0;
        this._bundleDispatchMaxMs = 0;
        this._bundleDispatchLastMs = 0;
        this._frameSamplesRecorded = 0;
        this._frameSamplesSkipped = 0;
        this._frameSamplesThrottled = 0;
        this._logEntriesSkipped = 0;
        this._timelineEventsSkipped = 0;
        this._resourceAttributionsSkipped = 0;
        this._dispatchesBlocked = 0;
        this._lastPolicyReason = undefined;
    }
    recordSnapshotCaptureOverhead(durationMs) {
        this._snapshotCaptureCount++;
        this._snapshotCaptureLastMs = durationMs;
        this._snapshotCaptureTotalMs += durationMs;
        this._snapshotCaptureMaxMs = Math.max(this._snapshotCaptureMaxMs, durationMs);
    }
    recordBundleBuildOverhead(durationMs) {
        this._bundleBuildCount++;
        this._bundleBuildLastMs = durationMs;
        this._bundleBuildTotalMs += durationMs;
        this._bundleBuildMaxMs = Math.max(this._bundleBuildMaxMs, durationMs);
    }
    recordBundleDispatchOverhead(durationMs) {
        this._bundleDispatchCount++;
        this._bundleDispatchLastMs = durationMs;
        this._bundleDispatchTotalMs += durationMs;
        this._bundleDispatchMaxMs = Math.max(this._bundleDispatchMaxMs, durationMs);
    }
    captureSelfMetricsSnapshot(capturedAt = Date.now()) {
        return {
            averageBundleBuildMs: this._bundleBuildCount > 0 ? this._bundleBuildTotalMs / this._bundleBuildCount : 0,
            averageBundleDispatchMs: this._bundleDispatchCount > 0 ? this._bundleDispatchTotalMs / this._bundleDispatchCount : 0,
            averageSnapshotCaptureMs: this._snapshotCaptureCount > 0 ? this._snapshotCaptureTotalMs / this._snapshotCaptureCount : 0,
            bundleBuildCount: this._bundleBuildCount,
            bundleDispatchCount: this._bundleDispatchCount,
            capturedAt,
            dispatchesBlocked: this._dispatchesBlocked,
            frameSamplesRecorded: this._frameSamplesRecorded,
            frameSamplesSkipped: this._frameSamplesSkipped,
            frameSamplesThrottled: this._frameSamplesThrottled,
            lastBundleBuildMs: this._bundleBuildLastMs,
            lastBundleDispatchMs: this._bundleDispatchLastMs,
            lastPolicyReason: this._lastPolicyReason,
            lastSnapshotCaptureMs: this._snapshotCaptureLastMs,
            logEntriesSkipped: this._logEntriesSkipped,
            maxBundleBuildMs: this._bundleBuildMaxMs,
            maxBundleDispatchMs: this._bundleDispatchMaxMs,
            maxSnapshotCaptureMs: this._snapshotCaptureMaxMs,
            resourceAttributionsSkipped: this._resourceAttributionsSkipped,
            snapshotCaptureCount: this._snapshotCaptureCount,
            timelineEventsSkipped: this._timelineEventsSkipped
        };
    }
    shouldSampleUpdate(timestamp) {
        if (this._lastUpdateSampleAt > 0 && timestamp - this._lastUpdateSampleAt < this._settings.monitor.samplingIntervalMs) {
            this._frameSamplesThrottled++;
            return false;
        }
        this._lastUpdateSampleAt = timestamp;
        return true;
    }
    isProfilerCollectionEnabled() {
        return this._settings.monitor.enabled && !this.isProfilerBlockedByRelease();
    }
    isProfilerBlockedByRelease() {
        return !this._settings.monitor.allowInRelease && this.isReleaseBuildType(this.resolveCurrentBuildType());
    }
    createProfilerDisabledReason() {
        if (!this._settings.monitor.enabled) {
            return "Runtime profiler monitor is disabled.";
        }
        if (this.isProfilerBlockedByRelease()) {
            return "Runtime profiler is blocked in release builds.";
        }
        return "Runtime profiler collection is disabled by monitor policy.";
    }
    resolveCurrentBuildType() {
        const explicitBuildType = this.normalizeOptionalText(this._settings.monitor.buildType);
        if (explicitBuildType) {
            return explicitBuildType;
        }
        const cachedBuildType = this.normalizeOptionalText(this._cachedEnvironmentInfo?.buildType);
        if (cachedBuildType) {
            return cachedBuildType;
        }
        const defaultEnvironment = this.createDefaultEnvironmentInfo();
        if (typeof this._hostAdapter?.captureEnvironmentInfo !== "function") {
            return this.normalizeOptionalText(defaultEnvironment.buildType);
        }
        try {
            const environment = this.mergeEnvironmentInfo(defaultEnvironment, this._hostAdapter.captureEnvironmentInfo());
            this._cachedEnvironmentInfo = environment;
            return this.normalizeOptionalText(environment.buildType);
        }
        catch {
            return this.normalizeOptionalText(defaultEnvironment.buildType);
        }
    }
    isReleaseBuildType(buildType) {
        const normalized = buildType?.trim().toLowerCase();
        return normalized ? RELEASE_BUILD_TYPES.has(normalized) : false;
    }
    captureDiagnosticsSnapshot(options) {
        const diagnosticsModule = FLFrameworkLaunch.tryGetModule(RuntimeDiagnosticsModule)
            ?? FLFrameworkLaunch.getModule(RuntimeDiagnosticsModule);
        return diagnosticsModule.captureSnapshot(options?.diagnosticsOptions);
    }
    createDefaultEnvironmentInfo() {
        const globalScope = globalThis;
        const runtime = globalScope.process?.versions?.node
            ? "node"
            : globalScope.navigator
                ? "browser"
                : "unknown";
        return {
            buildType: globalScope.process?.env?.NODE_ENV,
            language: globalScope.navigator?.language,
            platform: globalScope.navigator?.platform,
            runtime,
            userAgent: globalScope.navigator?.userAgent
        };
    }
    mergeEnvironmentInfo(fallback, value) {
        if (!value) {
            return fallback;
        }
        const notes = [
            ...(fallback.notes ?? []),
            ...(value.notes ?? [])
        ];
        const metadata = {
            ...(fallback.metadata ?? {}),
            ...(value.metadata ?? {})
        };
        return {
            ...fallback,
            ...value,
            metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
            notes: notes.length > 0 ? notes : undefined
        };
    }
    cloneEnvironmentInfo(value) {
        return {
            ...value,
            metadata: value.metadata ? { ...value.metadata } : undefined,
            notes: value.notes ? [...value.notes] : undefined
        };
    }
    captureRenderStats() {
        const sampler = this._hostAdapter?.captureRenderStats ? this._hostAdapter : this._renderSampler;
        if (!sampler) {
            return {
                supported: false,
                source: "none",
                notes: ["No render sampler or host adapter registered."]
            };
        }
        try {
            return sampler.captureRenderStats();
        }
        catch (error) {
            return {
                supported: false,
                source: "render-sampler-error",
                notes: [error instanceof Error ? error.message : String(error)]
            };
        }
    }
    captureMemoryStats(capturedAt, render) {
        const baseMemory = captureRuntimeMemorySnapshot();
        const renderMemory = this.createRenderMemorySnapshot(render);
        const sampler = this._hostAdapter?.captureMemoryStats ? this._hostAdapter : this._memorySampler;
        if (!sampler) {
            return this.normalizeMemorySnapshot(this.mergeMemorySnapshots(baseMemory, renderMemory));
        }
        try {
            const hostMemory = sampler.captureMemoryStats({
                baseMemory,
                capturedAt,
                render
            });
            return this.normalizeMemorySnapshot(this.mergeMemorySnapshots(baseMemory, renderMemory, hostMemory));
        }
        catch (error) {
            return this.normalizeMemorySnapshot(this.mergeMemorySnapshots(baseMemory, renderMemory, {
                notes: [`Memory sampler failed: ${error instanceof Error ? error.message : String(error)}`],
                source: "memory-sampler-error",
                supported: false
            }));
        }
    }
    createProfilerDisabledRenderStats() {
        return {
            supported: false,
            source: "runtime-profiler-disabled",
            notes: [this.createProfilerDisabledReason()]
        };
    }
    createProfilerDisabledMemoryStats() {
        return {
            supported: false,
            source: "runtime-profiler-disabled",
            notes: [this.createProfilerDisabledReason()]
        };
    }
    createRenderMemorySnapshot(render) {
        const textureMemoryBytes = render.textureMemoryBytes;
        const bufferMemoryBytes = render.bufferMemoryBytes;
        const gpuMemoryBytes = this.resolveGpuMemoryBytes(render);
        if (!render.supported && textureMemoryBytes == null && bufferMemoryBytes == null && gpuMemoryBytes <= 0) {
            return {
                source: "render-memory",
                supported: false
            };
        }
        return {
            bufferMemoryBytes,
            gpuMemoryBytes: gpuMemoryBytes > 0 ? gpuMemoryBytes : undefined,
            notes: render.notes,
            source: render.source ? `${render.source}:memory` : "render-memory",
            supported: render.supported,
            textureMemoryBytes
        };
    }
    mergeMemorySnapshots(...snapshots) {
        const sources = [];
        const notes = [];
        const metrics = [];
        let merged = {
            source: "unsupported",
            supported: false
        };
        for (const snapshot of snapshots) {
            if (!snapshot) {
                continue;
            }
            if (snapshot.source && !sources.includes(snapshot.source)) {
                sources.push(snapshot.source);
            }
            if (snapshot.notes) {
                notes.push(...snapshot.notes);
            }
            if (snapshot.metrics) {
                metrics.push(...snapshot.metrics);
            }
            merged = {
                ...merged,
                ...snapshot,
                supported: merged.supported || snapshot.supported
            };
        }
        return {
            ...merged,
            metrics: metrics.length > 0 ? metrics : undefined,
            notes: notes.length > 0 ? notes : undefined,
            source: sources.length > 0 ? sources.join("+") : "unsupported"
        };
    }
    normalizeMemorySnapshot(memory) {
        const textureMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.textureMemoryBytes);
        const bufferMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.bufferMemoryBytes);
        const gpuMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.gpuMemoryBytes)
            ?? this.sumOptionalNumbers(textureMemoryBytes, bufferMemoryBytes);
        const jsMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.usedJSHeapSize)
            ?? this.resolveOptionalNonNegativeNumber(memory.heapUsed)
            ?? this.resolveOptionalNonNegativeNumber(memory.rss);
        const usedMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.usedMemoryBytes)
            ?? this.sumOptionalNumbers(jsMemoryBytes, gpuMemoryBytes, memory.nativeMemoryBytes, memory.audioMemoryBytes);
        const totalMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.totalMemoryBytes)
            ?? this.sumOptionalNumbers(memory.jsHeapSizeLimit, gpuMemoryBytes, memory.nativeMemoryBytes, memory.audioMemoryBytes);
        const freeMemoryBytes = this.resolveOptionalNonNegativeNumber(memory.freeMemoryBytes)
            ?? (totalMemoryBytes != null && usedMemoryBytes != null
                ? Math.max(0, totalMemoryBytes - usedMemoryBytes)
                : undefined);
        return {
            ...memory,
            audioMemoryBytes: this.resolveOptionalNonNegativeNumber(memory.audioMemoryBytes),
            bufferMemoryBytes,
            freeMemoryBytes,
            gpuMemoryBytes,
            managedMemoryBytes: this.resolveOptionalNonNegativeNumber(memory.managedMemoryBytes),
            nativeMemoryBytes: this.resolveOptionalNonNegativeNumber(memory.nativeMemoryBytes),
            textureMemoryBytes,
            totalMemoryBytes,
            usedMemoryBytes
        };
    }
    buildFrameStats(samples = this._frameSamples) {
        if (samples.length === 0) {
            return {
                averageFps: 0,
                averageFrameMs: 0,
                currentFps: 0,
                currentFrameMs: 0,
                maxFps: 0,
                maxFrameMs: 0,
                minFps: 0,
                minFrameMs: 0,
                sampleCount: 0,
                samples: [],
                slowFrameCount: 0,
                slowFrameRatio: 0
            };
        }
        const latest = samples[samples.length - 1];
        let totalFrameMs = 0;
        let minFrameMs = Number.POSITIVE_INFINITY;
        let maxFrameMs = 0;
        let slowFrameCount = 0;
        for (const sample of samples) {
            totalFrameMs += sample.deltaMs;
            minFrameMs = Math.min(minFrameMs, sample.deltaMs);
            maxFrameMs = Math.max(maxFrameMs, sample.deltaMs);
            if (sample.deltaMs >= this._settings.slowFrameThresholdMs) {
                slowFrameCount++;
            }
        }
        const averageFrameMs = totalFrameMs / samples.length;
        return {
            averageFps: averageFrameMs > 0 ? 1000 / averageFrameMs : 0,
            averageFrameMs,
            currentFps: latest.fps,
            currentFrameMs: latest.deltaMs,
            maxFps: minFrameMs > 0 ? 1000 / minFrameMs : 0,
            maxFrameMs,
            minFps: maxFrameMs > 0 ? 1000 / maxFrameMs : 0,
            minFrameMs,
            sampleCount: samples.length,
            samples: samples.map((sample) => ({ ...sample })),
            slowFrameCount,
            slowFrameRatio: slowFrameCount / samples.length
        };
    }
    filterLogs(options) {
        const levelSet = options?.levels ? new Set(options.levels) : null;
        const minWeight = options?.minLevel ? LOG_LEVEL_WEIGHT[options.minLevel] : null;
        const searchText = options?.searchText?.trim().toLowerCase() ?? "";
        return this._logs.filter((entry) => {
            if (levelSet && !levelSet.has(entry.level)) {
                return false;
            }
            if (minWeight != null && LOG_LEVEL_WEIGHT[entry.level] < minWeight) {
                return false;
            }
            if (options?.sinceSequence != null && entry.sequence <= options.sinceSequence) {
                return false;
            }
            if (searchText && !entry.text.toLowerCase().includes(searchText)) {
                return false;
            }
            return true;
        });
    }
    sanitizeLogPayload(value) {
        if (!this._settings.monitor.redactLogText) {
            return value;
        }
        if (value == null) {
            return value;
        }
        if (typeof value === "string") {
            return this.sanitizeLogText(value);
        }
        if (value instanceof Error) {
            return this.sanitizeLogText(value.stack || value.message);
        }
        if (typeof value === "object") {
            try {
                return this.sanitizeLogText(JSON.stringify(value));
            }
            catch {
                return this.sanitizeLogText(String(value));
            }
        }
        return value;
    }
    sanitizeLogText(text) {
        if (!this._settings.monitor.redactLogText || text.length === 0) {
            return text;
        }
        let result = text;
        for (const pattern of this._settings.monitor.logRedactionPatterns) {
            const compiled = getOrCompileRedactionRegExp(pattern);
            if (!compiled) {
                continue;
            }
            compiled.lastIndex = 0;
            result = result.replace(compiled, "[redacted]");
        }
        return result;
    }
    sanitizeDiagnosticBundle(bundle) {
        return this.sanitizeDiagnosticValue(bundle);
    }
    sanitizeDiagnosticValue(value, key, depth = 0) {
        if (value == null || typeof value === "number" || typeof value === "boolean") {
            return value;
        }
        if (typeof value === "string") {
            const sanitized = this.sanitizeDiagnosticText(value);
            return this.shouldRedactDiagnosticField(key) && sanitized.length > 0 ? "[redacted]" : sanitized;
        }
        if (Array.isArray(value)) {
            if (this.shouldRedactDiagnosticField(key)) {
                return value.length > 0 ? ["[redacted]"] : [];
            }
            return value.map((item) => this.sanitizeDiagnosticValue(item, key, depth + 1));
        }
        if (typeof value === "object") {
            if (this.shouldRedactDiagnosticField(key)) {
                return "[redacted]";
            }
            if (depth >= 8) {
                return "[redacted]";
            }
            const result = {};
            for (const [entryKey, entryValue] of Object.entries(value)) {
                result[entryKey] = this.sanitizeDiagnosticValue(entryValue, entryKey, depth + 1);
            }
            return result;
        }
        return undefined;
    }
    sanitizeDiagnosticText(text) {
        let result = this.sanitizeLogText(text);
        if (!this._settings.monitor.redactLogText || result.length === 0) {
            return result;
        }
        for (const pattern of DIAGNOSTIC_BUNDLE_REDACTION_PATTERNS) {
            const compiled = getOrCompileRedactionRegExp(pattern);
            if (!compiled) {
                continue;
            }
            compiled.lastIndex = 0;
            result = result.replace(compiled, "[redacted]");
        }
        return result;
    }
    shouldRedactDiagnosticField(key) {
        const normalized = key?.trim().toLowerCase();
        if (!normalized) {
            return false;
        }
        return normalized === "useragent"
            || normalized === "url"
            || normalized === "path"
            || normalized === "endpoint"
            || normalized === "authorization"
            || normalized === "cookie"
            || normalized === "headers"
            || normalized === "payload"
            || normalized === "data"
            || normalized === "ownername"
            || normalized.includes("password")
            || normalized.includes("passwd")
            || normalized.includes("secret")
            || normalized.includes("token")
            || normalized.includes("email");
    }
    buildLogSummary(visibleLogs) {
        let debugCount = 0;
        let infoCount = 0;
        let warnCount = 0;
        let errorCount = 0;
        let groupCount = 0;
        let groupEndCount = 0;
        for (const entry of this._logs) {
            switch (entry.level) {
                case "debug":
                    debugCount++;
                    break;
                case "info":
                    infoCount++;
                    break;
                case "warn":
                    warnCount++;
                    break;
                case "error":
                    errorCount++;
                    break;
                case "group":
                    groupCount++;
                    break;
                case "groupEnd":
                    groupEndCount++;
                    break;
            }
        }
        return {
            debugCount,
            errorCount,
            groupCount,
            groupEndCount,
            infoCount,
            totalCount: this._logs.length,
            visibleCount: visibleLogs.length,
            warnCount
        };
    }
    createEmptyLogSummary() {
        return {
            debugCount: 0,
            errorCount: 0,
            groupCount: 0,
            groupEndCount: 0,
            infoCount: 0,
            totalCount: 0,
            visibleCount: 0,
            warnCount: 0
        };
    }
    filterTimelineEvents(options) {
        const categorySet = options?.categories ? new Set(options.categories) : null;
        const severitySet = options?.severities ? new Set(options.severities) : null;
        const sourceSet = options?.sources ? new Set(options.sources) : null;
        const searchText = options?.searchText?.trim().toLowerCase() ?? "";
        return this._timelineEvents.filter((event) => {
            if (categorySet && !categorySet.has(event.category)) {
                return false;
            }
            if (severitySet && !severitySet.has(event.severity)) {
                return false;
            }
            if (sourceSet && (!event.source || !sourceSet.has(event.source))) {
                return false;
            }
            if (options?.sinceSequence != null && event.sequence <= options.sinceSequence) {
                return false;
            }
            if (searchText && !this.timelineEventMatchesSearch(event, searchText)) {
                return false;
            }
            return true;
        });
    }
    buildTimelineSummary(visibleEvents) {
        const byCategory = new Map();
        let warningCount = 0;
        let errorCount = 0;
        for (const event of this._timelineEvents) {
            if (event.severity === "warning") {
                warningCount++;
            }
            else if (event.severity === "error") {
                errorCount++;
            }
            const current = byCategory.get(event.category) ?? {
                category: event.category,
                count: 0,
                errorCount: 0,
                warningCount: 0
            };
            byCategory.set(event.category, {
                category: current.category,
                count: current.count + 1,
                errorCount: current.errorCount + (event.severity === "error" ? 1 : 0),
                warningCount: current.warningCount + (event.severity === "warning" ? 1 : 0)
            });
        }
        return {
            categories: [...byCategory.values()],
            errorCount,
            totalCount: this._timelineEvents.length,
            visibleCount: visibleEvents.length,
            warningCount
        };
    }
    createEmptyTimelineSummary() {
        return {
            categories: [],
            errorCount: 0,
            totalCount: 0,
            visibleCount: 0,
            warningCount: 0
        };
    }
    filterResourceAttributions(options) {
        const kindSet = options?.kinds ? new Set(options.kinds) : null;
        const ownerTypeSet = options?.ownerTypes ? new Set(options.ownerTypes) : null;
        const sourceSet = options?.sources ? new Set(options.sources) : null;
        const searchText = options?.searchText?.trim().toLowerCase() ?? "";
        return [...this._resourceAttributions.values()].filter((attribution) => {
            if (kindSet && !kindSet.has(attribution.kind)) {
                return false;
            }
            if (ownerTypeSet && (!attribution.ownerType || !ownerTypeSet.has(attribution.ownerType))) {
                return false;
            }
            if (sourceSet && (!attribution.source || !sourceSet.has(attribution.source))) {
                return false;
            }
            if (searchText && !this.resourceAttributionMatchesSearch(attribution, searchText)) {
                return false;
            }
            return true;
        });
    }
    buildResourceSummary(visibleResources) {
        let totalSizeBytes = 0;
        let totalGpuMemoryBytes = 0;
        let dependencyCount = 0;
        const byKind = new Map();
        const byOwnerType = new Map();
        for (const attribution of visibleResources) {
            const sizeBytes = attribution.sizeBytes ?? 0;
            const gpuMemoryBytes = attribution.gpuMemoryBytes ?? 0;
            totalSizeBytes += sizeBytes;
            totalGpuMemoryBytes += gpuMemoryBytes;
            dependencyCount += attribution.dependencies?.length ?? 0;
            this.addResourceGroupSummary(byKind, attribution.kind, sizeBytes, gpuMemoryBytes);
            this.addResourceGroupSummary(byOwnerType, attribution.ownerType ?? "none", sizeBytes, gpuMemoryBytes);
        }
        return {
            byKind: [...byKind.values()],
            byOwnerType: [...byOwnerType.values()],
            dependencyCount,
            totalCount: this._resourceAttributions.size,
            totalGpuMemoryBytes,
            totalSizeBytes,
            visibleCount: visibleResources.length
        };
    }
    createEmptyResourceSummary() {
        return {
            byKind: [],
            byOwnerType: [],
            dependencyCount: 0,
            totalCount: 0,
            totalGpuMemoryBytes: 0,
            totalSizeBytes: 0,
            visibleCount: 0
        };
    }
    evaluateRuleResults(snapshot) {
        const monitor = this._settings.monitor;
        if (!monitor.enabled) {
            return [
                this.createRuleResult({
                    id: "monitor.disabled",
                    label: "Monitor Disabled",
                    message: "Runtime profiler monitor is disabled.",
                    scope: "diagnostics",
                    severity: "ok"
                })
            ];
        }
        if (this.isProfilerBlockedByRelease()) {
            const buildType = this.resolveCurrentBuildType() ?? "unknown";
            return [
                this.createRuleResult({
                    detail: `buildType=${buildType}, allowInRelease=${String(monitor.allowInRelease)}`,
                    id: "monitor.release_blocked",
                    label: "Release Protection",
                    message: "Runtime profiler collection is blocked in this release build.",
                    scope: "diagnostics",
                    severity: "ok",
                    value: buildType
                })
            ];
        }
        const rules = monitor.rules;
        const diagnosticsIssueCount = snapshot.diagnostics?.issues.filter((issue) => issue.severity !== "info").length ?? 0;
        const networkIssueCount = this.countSectionIssues(snapshot, "network");
        const activeUiCount = this.readSectionNumber(snapshot, "ui", ["loadedUICtrlCount", "loadingUICtrlCount", "uiCount"]);
        const activeEntityCount = this.readSectionNumber(snapshot, "entity", ["entityCount", "loadingEntityCount"]);
        const activeObjectPoolCount = this.readSectionNumber(snapshot, "objectPool", ["objectCount", "poolCount"]);
        const resourceCpuBytes = snapshot.resourceSummary.totalSizeBytes;
        const resourceGpuBytes = snapshot.resourceSummary.totalGpuMemoryBytes;
        const gpuBytes = snapshot.memory.gpuMemoryBytes ?? this.resolveGpuMemoryBytes(snapshot.render);
        const memoryGrowthBytes = this.resolveMemoryGrowthBytes();
        const memoryTrend = this.resolveTrendEvidence((sample) => this.sumOptionalNumbers(sample.jsMemoryBytes, sample.gpuMemoryBytes) ?? sample.usedMemoryBytes ?? null, "bytes");
        const resourceCountTrend = this.resolveTrendEvidence((sample) => sample.resourceCount ?? null);
        const resourceMemoryTrend = this.resolveTrendEvidence((sample) => sample.resourceSizeBytes ?? null, "bytes");
        const resourceGpuTrend = this.resolveTrendEvidence((sample) => sample.resourceGpuMemoryBytes ?? null, "bytes");
        const activeUiTrend = this.resolveTrendEvidence((sample) => sample.activeUiCount ?? null);
        const activeEntityTrend = this.resolveTrendEvidence((sample) => sample.activeEntityCount ?? null);
        const activeObjectPoolTrend = this.resolveTrendEvidence((sample) => sample.activeObjectPoolCount ?? null);
        const resourceCountGrowth = this.resolveRuleGrowth("resources.count", snapshot.resourceSummary.totalCount);
        const activeUiGrowth = this.resolveRuleGrowth("ui.active_count", activeUiCount);
        const activeEntityGrowth = this.resolveRuleGrowth("entity.active_count", activeEntityCount);
        const activeObjectPoolGrowth = this.resolveRuleGrowth("object_pool.active_count", activeObjectPoolCount);
        return [
            this.evaluateLowValueRule({
                errorThreshold: this._settings.healthThresholds.errorAverageFps,
                id: "fps.average",
                label: "Average FPS",
                message: "Average FPS is within target range.",
                scope: "performance",
                unit: "fps",
                value: snapshot.frame.averageFps,
                warningMessage: "Average FPS is below warning threshold.",
                warnThreshold: this._settings.healthThresholds.warnAverageFps
            }),
            this.evaluateHighValueRule({
                errorThreshold: this._settings.healthThresholds.errorSlowFrameRatio,
                id: "frame.slow_ratio",
                label: "Slow Frame Ratio",
                message: "Slow frame ratio is within target range.",
                scope: "performance",
                unit: "ratio",
                value: snapshot.frame.slowFrameRatio,
                warningMessage: "Slow frame ratio is above warning threshold.",
                warnThreshold: this._settings.healthThresholds.warnSlowFrameRatio
            }),
            this.evaluateHighValueRule({
                errorThreshold: this._settings.slowFrameThresholdMs * 2,
                id: "frame.current_ms",
                label: "Current Frame",
                message: "Current frame time is within target range.",
                scope: "performance",
                unit: "ms",
                value: snapshot.frame.currentFrameMs,
                warningMessage: "Current frame time is above slow-frame threshold.",
                warnThreshold: this._settings.slowFrameThresholdMs
            }),
            this.evaluateHighValueRule({
                errorThreshold: rules.errorLogCount,
                id: "logs.error_count",
                label: "Error Logs",
                message: "No excessive error logs detected.",
                scope: "logs",
                value: snapshot.logSummary.errorCount,
                warningMessage: "Error logs were captured.",
                warnThreshold: rules.errorLogCount
            }),
            this.evaluateHighValueRule({
                id: "logs.warning_count",
                label: "Warning Logs",
                message: "Warning log count is within target range.",
                scope: "logs",
                value: snapshot.logSummary.warnCount,
                warningMessage: "Warning log count is above threshold.",
                warnThreshold: rules.warnLogCount
            }),
            this.evaluateHighValueRule({
                errorThreshold: rules.errorResourceCount,
                id: "resources.count",
                label: "Resource Records",
                message: "Resource record count is within target range.",
                scope: "resources",
                value: snapshot.resourceSummary.totalCount,
                warningMessage: "Resource record count is above threshold.",
                warnThreshold: rules.warnResourceCount
            }),
            this.evaluateHighValueRule({
                errorThreshold: rules.errorResourceGrowthCount,
                id: "resources.count_growth",
                label: "Resource Growth",
                message: "Resource record growth is within target range.",
                scope: "resources",
                value: resourceCountGrowth,
                warningMessage: "Resource records grew quickly since last inspector sample.",
                warnThreshold: rules.warnResourceGrowthCount
            }),
            this.evaluateHighValueRule({
                detail: resourceCountTrend ? "Sustained resource count growth across retained trend samples." : this.getSustainedTrendWarmupDetail(),
                errorThreshold: rules.errorSustainedResourceGrowthCount,
                id: "resources.sustained_count_growth",
                label: "Resource Sustained Growth",
                message: "Resource record sustained growth is within target range.",
                scope: "resources",
                trend: resourceCountTrend ?? undefined,
                value: resourceCountTrend?.delta ?? null,
                warningMessage: "Resource records kept growing across the retained trend window.",
                warnThreshold: rules.warnSustainedResourceGrowthCount
            }),
            this.evaluateHighValueRule({
                errorThreshold: rules.errorResourceMemoryBytes,
                id: "resources.cpu_memory",
                label: "Resource CPU Memory",
                message: "Resource CPU memory is within target range.",
                scope: "resources",
                unit: "bytes",
                value: resourceCpuBytes,
                warningMessage: "Resource CPU memory is above threshold.",
                warnThreshold: rules.warnResourceMemoryBytes
            }),
            this.evaluateHighValueRule({
                detail: resourceMemoryTrend ? "Sustained CPU-side resource memory growth across retained trend samples." : this.getSustainedTrendWarmupDetail(),
                errorThreshold: rules.errorSustainedResourceMemoryGrowthBytes,
                id: "resources.sustained_cpu_memory_growth",
                label: "Resource CPU Memory Growth",
                message: "Resource CPU memory sustained growth is within target range.",
                scope: "resources",
                trend: resourceMemoryTrend ?? undefined,
                unit: "bytes",
                value: resourceMemoryTrend?.delta ?? null,
                warningMessage: "Resource CPU memory kept growing across the retained trend window.",
                warnThreshold: rules.warnSustainedResourceMemoryGrowthBytes
            }),
            this.evaluateHighValueRule({
                errorThreshold: rules.errorResourceGpuMemoryBytes,
                id: "resources.gpu_memory",
                label: "Resource GPU Memory",
                message: "Resource GPU memory is within target range.",
                scope: "resources",
                unit: "bytes",
                value: resourceGpuBytes,
                warningMessage: "Resource GPU memory is above threshold.",
                warnThreshold: rules.warnResourceGpuMemoryBytes
            }),
            this.evaluateHighValueRule({
                detail: resourceGpuTrend ? "Sustained GPU-side resource memory growth across retained trend samples." : this.getSustainedTrendWarmupDetail(),
                errorThreshold: rules.errorSustainedResourceGpuMemoryGrowthBytes,
                id: "resources.sustained_gpu_memory_growth",
                label: "Resource GPU Memory Growth",
                message: "Resource GPU memory sustained growth is within target range.",
                scope: "resources",
                trend: resourceGpuTrend ?? undefined,
                unit: "bytes",
                value: resourceGpuTrend?.delta ?? null,
                warningMessage: "Resource GPU memory kept growing across the retained trend window.",
                warnThreshold: rules.warnSustainedResourceGpuMemoryGrowthBytes
            }),
            this.evaluateHighValueRule({
                errorThreshold: this._settings.healthThresholds.errorGpuMemoryBytes,
                id: "memory.gpu",
                label: "GPU Memory",
                message: "GPU memory is within target range.",
                scope: "memory",
                unit: "bytes",
                value: gpuBytes,
                warningMessage: "GPU memory is above warning threshold.",
                warnThreshold: this._settings.healthThresholds.warnGpuMemoryBytes
            }),
            this.evaluateHighValueRule({
                errorThreshold: this._settings.healthThresholds.errorMemoryGrowthBytes,
                id: "memory.growth",
                label: "Memory Growth",
                message: "Recent memory growth is within target range.",
                scope: "memory",
                unit: "bytes",
                value: memoryGrowthBytes,
                warningMessage: "Recent memory growth is above warning threshold.",
                warnThreshold: this._settings.healthThresholds.warnMemoryGrowthBytes
            }),
            this.evaluateHighValueRule({
                detail: memoryTrend ? "Sustained total memory growth across retained trend samples." : this.getSustainedTrendWarmupDetail(),
                errorThreshold: rules.errorSustainedMemoryGrowthBytes,
                id: "memory.sustained_growth",
                label: "Sustained Memory Growth",
                message: "Sustained memory growth is within target range.",
                scope: "memory",
                trend: memoryTrend ?? undefined,
                unit: "bytes",
                value: memoryTrend?.delta ?? null,
                warningMessage: "Memory kept growing across the retained trend window.",
                warnThreshold: rules.warnSustainedMemoryGrowthBytes
            }),
            this.evaluateHighValueRule({
                id: "ui.active_count",
                label: "Active UI",
                message: "Active UI count is within target range.",
                scope: "ui",
                value: activeUiCount,
                warningMessage: "Active UI count is above threshold.",
                warnThreshold: rules.warnActiveUiCount
            }),
            this.evaluateHighValueRule({
                errorThreshold: rules.errorActiveUiGrowthCount,
                id: "ui.active_growth",
                label: "Active UI Growth",
                message: "Active UI growth is within target range.",
                scope: "ui",
                value: activeUiGrowth,
                warningMessage: "Active UI count grew quickly since last inspector sample.",
                warnThreshold: rules.warnActiveUiGrowthCount
            }),
            this.evaluateHighValueRule({
                detail: activeUiTrend ? "Sustained active UI growth across retained trend samples." : this.getSustainedTrendWarmupDetail(),
                errorThreshold: rules.errorSustainedActiveUiGrowthCount,
                id: "ui.sustained_active_growth",
                label: "Sustained Active UI Growth",
                message: "Sustained active UI growth is within target range.",
                scope: "ui",
                trend: activeUiTrend ?? undefined,
                value: activeUiTrend?.delta ?? null,
                warningMessage: "Active UI count kept growing across the retained trend window.",
                warnThreshold: rules.warnSustainedActiveUiGrowthCount
            }),
            this.evaluateHighValueRule({
                id: "entity.active_count",
                label: "Active Entities",
                message: "Active entity count is within target range.",
                scope: "entity",
                value: activeEntityCount,
                warningMessage: "Active entity count is above threshold.",
                warnThreshold: rules.warnActiveEntityCount
            }),
            this.evaluateHighValueRule({
                errorThreshold: rules.errorActiveEntityGrowthCount,
                id: "entity.active_growth",
                label: "Active Entity Growth",
                message: "Active entity growth is within target range.",
                scope: "entity",
                value: activeEntityGrowth,
                warningMessage: "Active entity count grew quickly since last inspector sample.",
                warnThreshold: rules.warnActiveEntityGrowthCount
            }),
            this.evaluateHighValueRule({
                detail: activeEntityTrend ? "Sustained active entity growth across retained trend samples." : this.getSustainedTrendWarmupDetail(),
                errorThreshold: rules.errorSustainedActiveEntityGrowthCount,
                id: "entity.sustained_active_growth",
                label: "Sustained Active Entity Growth",
                message: "Sustained active entity growth is within target range.",
                scope: "entity",
                trend: activeEntityTrend ?? undefined,
                value: activeEntityTrend?.delta ?? null,
                warningMessage: "Active entity count kept growing across the retained trend window.",
                warnThreshold: rules.warnSustainedActiveEntityGrowthCount
            }),
            this.evaluateHighValueRule({
                id: "object_pool.active_count",
                label: "Object Pool Objects",
                message: "Object pool object count is within target range.",
                scope: "objectPool",
                value: activeObjectPoolCount,
                warningMessage: "Object pool object count is above threshold.",
                warnThreshold: rules.warnActiveObjectPoolCount
            }),
            this.evaluateHighValueRule({
                errorThreshold: rules.errorActiveObjectPoolGrowthCount,
                id: "object_pool.active_growth",
                label: "Object Pool Growth",
                message: "Object pool growth is within target range.",
                scope: "objectPool",
                value: activeObjectPoolGrowth,
                warningMessage: "Object pool object count grew quickly since last inspector sample.",
                warnThreshold: rules.warnActiveObjectPoolGrowthCount
            }),
            this.evaluateHighValueRule({
                detail: activeObjectPoolTrend ? "Sustained active object-pool growth across retained trend samples." : this.getSustainedTrendWarmupDetail(),
                errorThreshold: rules.errorSustainedActiveObjectPoolGrowthCount,
                id: "object_pool.sustained_active_growth",
                label: "Sustained Object Pool Growth",
                message: "Sustained object pool growth is within target range.",
                scope: "objectPool",
                trend: activeObjectPoolTrend ?? undefined,
                value: activeObjectPoolTrend?.delta ?? null,
                warningMessage: "Object pool object count kept growing across the retained trend window.",
                warnThreshold: rules.warnSustainedActiveObjectPoolGrowthCount
            }),
            this.evaluateHighValueRule({
                id: "network.issues",
                label: "Network Issues",
                message: "No excessive network issues detected.",
                scope: "network",
                value: networkIssueCount,
                warningMessage: "Network diagnostics issues were detected.",
                warnThreshold: rules.warnNetworkIssueCount
            }),
            this.evaluateHighValueRule({
                errorThreshold: rules.errorDiagnosticsIssueCount,
                id: "diagnostics.issues",
                label: "Diagnostics Issues",
                message: "Diagnostics issue count is within target range.",
                scope: "diagnostics",
                value: diagnosticsIssueCount,
                warningMessage: "Diagnostics issue count is above threshold.",
                warnThreshold: rules.warnDiagnosticsIssueCount
            })
        ];
    }
    buildRuntimeProfilerIncidents(snapshot, ruleResults) {
        const incidents = new Map();
        const addIncident = (incidentDraft) => {
            const incident = this.applyIncidentLifecycle(incidentDraft, snapshot.capturedAt);
            const existing = incidents.get(incident.id);
            if (!existing || this.compareSeverityRank(incident.severity, existing.severity) > 0) {
                incidents.set(incident.id, incident);
            }
        };
        for (const result of ruleResults) {
            if (result.severity === "ok") {
                continue;
            }
            const kind = this.resolveIncidentKindFromRule(result);
            addIncident({
                evidence: this.buildRuleIncidentEvidence(result),
                id: `rule:${this.normalizeIncidentIdPart(result.scope)}:${this.normalizeIncidentIdPart(result.id)}`,
                kind,
                panelIds: this.resolveIncidentPanelIds(kind, result.scope),
                recommendedActions: this.resolveIncidentRecommendedActions(kind),
                severity: result.severity,
                source: `rule:${result.scope}`,
                summary: result.message,
                timestamp: snapshot.capturedAt,
                title: result.label
            });
        }
        snapshot.health.alerts.forEach((alert, index) => {
            const kind = this.resolveIncidentKindFromSource(alert.source);
            addIncident({
                evidence: [`source=${alert.source}`, alert.message],
                id: `health:${this.normalizeIncidentIdPart(alert.source)}:${index}`,
                kind,
                panelIds: this.resolveIncidentPanelIds(kind, alert.source),
                recommendedActions: this.resolveIncidentRecommendedActions(kind),
                severity: alert.severity,
                source: "health",
                summary: alert.message,
                timestamp: snapshot.capturedAt,
                title: `${alert.source} Alert`
            });
        });
        for (const issue of snapshot.diagnostics?.issues ?? []) {
            if (issue.severity === "info") {
                continue;
            }
            const kind = this.resolveIncidentKindFromSource(issue.source);
            const severity = issue.severity === "error" ? "error" : "warning";
            addIncident({
                evidence: [`diagnostics=${issue.source}/${issue.id}`, issue.message],
                id: `diagnostics:${this.normalizeIncidentIdPart(issue.source)}:${this.normalizeIncidentIdPart(issue.id)}`,
                kind,
                panelIds: this.resolveIncidentPanelIds(kind, issue.source),
                recommendedActions: this.resolveIncidentRecommendedActions(kind),
                severity,
                source: `diagnostics:${issue.source}`,
                summary: issue.message,
                timestamp: snapshot.capturedAt,
                title: issue.id
            });
        }
        return [...incidents.values()]
            .sort((left, right) => {
            const severityDelta = this.compareSeverityRank(right.severity, left.severity);
            if (severityDelta !== 0) {
                return severityDelta;
            }
            const kindDelta = left.kind.localeCompare(right.kind);
            return kindDelta !== 0 ? kindDelta : left.id.localeCompare(right.id);
        })
            .slice(0, 32);
    }
    applyIncidentLifecycle(incident, observedAt) {
        const previous = this._incidentLifecycleMap.get(incident.id);
        const reappearedAfterResolve = previous?.status === "resolved";
        const status = reappearedAfterResolve ? "new" : (previous?.status ?? "new");
        const nextState = {
            exportedAt: reappearedAfterResolve ? undefined : previous?.exportedAt,
            exportedBundleIds: reappearedAfterResolve || !previous?.exportedBundleIds ? undefined : [...previous.exportedBundleIds],
            firstSeenAt: reappearedAfterResolve ? observedAt : (previous?.firstSeenAt ?? observedAt),
            id: incident.id,
            lastSeenAt: observedAt,
            note: reappearedAfterResolve ? undefined : previous?.note,
            status,
            updatedAt: reappearedAfterResolve ? observedAt : (previous?.updatedAt ?? observedAt)
        };
        this._incidentLifecycleMap.set(incident.id, nextState);
        return {
            ...incident,
            ...this.cloneIncidentLifecycleState(nextState)
        };
    }
    markInspectorIncidentsExported(inspector, bundleId, exportedAt) {
        if (inspector.incidents.length <= 0) {
            return inspector;
        }
        return {
            ...inspector,
            incidents: inspector.incidents.map((incident) => this.markIncidentExported(incident, bundleId, exportedAt))
        };
    }
    markIncidentExported(incident, bundleId, exportedAt) {
        const previous = this._incidentLifecycleMap.get(incident.id);
        const exportedBundleIds = new Set(previous?.exportedBundleIds ?? incident.exportedBundleIds ?? []);
        exportedBundleIds.add(bundleId);
        const nextState = {
            firstSeenAt: previous?.firstSeenAt ?? incident.firstSeenAt,
            id: incident.id,
            lastSeenAt: previous?.lastSeenAt ?? incident.lastSeenAt,
            note: previous?.note ?? incident.note,
            status: "exported",
            updatedAt: exportedAt,
            exportedAt,
            exportedBundleIds: [...exportedBundleIds]
        };
        this._incidentLifecycleMap.set(incident.id, nextState);
        return {
            ...incident,
            ...this.cloneIncidentLifecycleState(nextState)
        };
    }
    cloneIncidentLifecycleState(state) {
        return {
            exportedAt: state.exportedAt,
            exportedBundleIds: state.exportedBundleIds ? [...state.exportedBundleIds] : undefined,
            firstSeenAt: state.firstSeenAt,
            id: state.id,
            lastSeenAt: state.lastSeenAt,
            note: state.note,
            status: state.status,
            updatedAt: state.updatedAt
        };
    }
    isIncidentStatus(status) {
        return status === "new"
            || status === "acknowledged"
            || status === "muted"
            || status === "resolved"
            || status === "exported";
    }
    traceIncidentLifecycle(state, eventName) {
        this.recordTimelineEvent({
            category: "diagnostics",
            data: {
                exportedAt: state.exportedAt ?? null,
                firstSeenAt: state.firstSeenAt,
                lastSeenAt: state.lastSeenAt,
                status: state.status
            },
            name: eventName,
            ownerId: state.id,
            ownerType: "incident",
            severity: state.status === "resolved" || state.status === "acknowledged" ? "info" : "warning",
            source: "RuntimeProfilerModule",
            tags: ["profiler", "incident", state.status]
        });
    }
    buildRuleIncidentEvidence(result) {
        const evidence = [`rule=${result.scope}/${result.id}`];
        if (result.value != null) {
            evidence.push(`value=${this.formatInspectorValue(result.value, result.unit)}`);
        }
        if (result.threshold != null) {
            evidence.push(`threshold=${this.formatInspectorValue(result.threshold, result.unit)}`);
        }
        if (result.trend) {
            evidence.push(`trend=${this.formatRuleTrendEvidence(result.trend)}`);
        }
        if (result.detail) {
            evidence.push(result.detail);
        }
        return evidence;
    }
    resolveIncidentKindFromRule(result) {
        return this.resolveIncidentKindFromSource(result.scope);
    }
    resolveIncidentKindFromSource(source) {
        const normalized = source.toLowerCase();
        if (normalized.includes("frame") || normalized.includes("render") || normalized.includes("performance")) {
            return "performance";
        }
        if (normalized.includes("memory") || normalized.includes("heap") || normalized.includes("gpu")) {
            return "memory";
        }
        if (normalized.includes("resource") || normalized.includes("asset")) {
            return "resources";
        }
        if (normalized.includes("log")) {
            return "logs";
        }
        if (normalized.includes("framework") || normalized.includes("module")) {
            return "framework";
        }
        if (normalized.includes("ui")) {
            return "ui";
        }
        if (normalized.includes("entity")) {
            return "entity";
        }
        if (normalized.includes("procedure") || normalized.includes("flow")) {
            return "procedure";
        }
        if (normalized.includes("network") || normalized.includes("net")) {
            return "network";
        }
        if (normalized.includes("objectpool") || normalized.includes("object_pool") || normalized.includes("pool")) {
            return "objectPool";
        }
        if (normalized.includes("diagnostic") || normalized.includes("issue") || normalized.includes("rule")) {
            return "diagnostics";
        }
        return "unknown";
    }
    resolveIncidentPanelIds(kind, source) {
        const panelIds = new Set(["incidents", "issues"]);
        switch (kind) {
            case "performance":
                panelIds.add("performance");
                panelIds.add("history");
                break;
            case "memory":
                panelIds.add("memory");
                panelIds.add("resources");
                break;
            case "resources":
                panelIds.add("resources");
                panelIds.add("asset");
                break;
            case "logs":
                panelIds.add("logs");
                break;
            case "framework":
                panelIds.add("framework");
                break;
            case "ui":
                panelIds.add("ui");
                panelIds.add("timeline");
                break;
            case "entity":
                panelIds.add("entity");
                panelIds.add("timeline");
                break;
            case "procedure":
                panelIds.add("procedure");
                panelIds.add("timeline");
                break;
            case "network":
                panelIds.add("network");
                panelIds.add("timeline");
                break;
            case "objectPool":
                panelIds.add("objectPool");
                panelIds.add("timeline");
                break;
            case "diagnostics":
                panelIds.add("rules");
                break;
        }
        const sourcePanelId = this.resolveIncidentSourcePanelId(source);
        if (sourcePanelId) {
            panelIds.add(sourcePanelId);
        }
        return [...panelIds];
    }
    resolveIncidentSourcePanelId(source) {
        const normalized = source.trim();
        const lower = normalized.toLowerCase();
        switch (lower) {
            case "overview":
            case "controls":
            case "rules":
            case "performance":
            case "memory":
            case "resources":
            case "timeline":
            case "logs":
            case "framework":
            case "asset":
            case "ui":
            case "entity":
            case "procedure":
            case "network":
            case "objectpool":
            case "issues":
                return lower === "objectpool" ? "objectPool" : lower;
            case "frame":
            case "render":
                return "performance";
            case "gpu":
            case "heap":
                return "memory";
            case "log":
                return "logs";
            default:
                return null;
        }
    }
    resolveIncidentRecommendedActions(kind) {
        switch (kind) {
            case "performance":
                return ["查看渲染/曲线面板确认 FPS、Frame、DC、Tri、Vtx 是否同步恶化。", "优先定位同一时间线附近的重 UI、实体刷新、材质切换或网络回调。"];
            case "memory":
                return ["查看内存面板确认 JS、Native、GPU、Texture、Buffer 哪一类增长。", "结合资源面板确认 owner/scope 是否在 UI、实体或流程关闭后释放。"];
            case "resources":
                return ["查看资源和资产面板，按 owner -> resource -> dependency 定位持有者。", "确认资源 scope、bundle 策略和对象生命周期是否匹配。"];
            case "logs":
                return ["打开日志面板筛选 warn/error，先处理第一条 error。", "玩家反馈场景下复制诊断包，保留时间线和脱敏日志。"];
            case "framework":
                return ["查看框架面板确认模块链路和初始化状态。", "检查启动流程是否重复创建、跳过初始化或关闭顺序异常。"];
            case "ui":
                return ["查看 UI 面板确认已加载、加载中、释放策略和当前 UI 栈。", "检查弹窗/遮罩/冻结策略是否导致 UI 未关闭或被重复打开。"];
            case "entity":
                return ["查看实体面板确认实体组、加载中实体和可释放实体数量。", "检查实体隐藏、销毁和资源 scope 释放是否成对。"];
            case "procedure":
                return ["查看流程面板确认当前 Procedure、历史切换和启动链路。", "检查流程切换是否遗漏退出、重复进入或持有旧 UI/实体。"];
            case "network":
                return ["查看网络面板确认通道状态、重连、待重连和错误数量。", "检查弱网、超时、协议解析和业务重试是否造成级联问题。"];
            case "objectPool":
                return ["查看对象池面板确认对象池、活跃对象和可释放对象数量。", "检查 spawn/unspawn 是否成对，以及池容量/过期策略是否合理。"];
            case "diagnostics":
                return ["查看规则和问题面板，确认命中阈值、趋势窗口和诊断来源。", "必要时调整 monitor 规则阈值，避免误报或漏报。"];
            default:
                return ["查看问题面板和时间线，按来源逐项定位。", "导出诊断包后结合业务日志分析。"];
        }
    }
    normalizeIncidentIdPart(value) {
        return value.trim().replace(/[^a-zA-Z0-9_.:-]+/g, "_").slice(0, 80) || "unknown";
    }
    buildInspectorPanels(snapshot, ruleResults, incidents, options) {
        const panels = [
            this.buildOverviewInspectorPanel(snapshot, options),
            this.buildIncidentsInspectorPanel(incidents, options),
            this.buildControlInspectorPanel(options),
            this.buildCommandsInspectorPanel(options),
            this.buildProfilerSelfInspectorPanel(snapshot, options),
            this.buildRulesInspectorPanel(ruleResults, options),
            this.buildPerformanceInspectorPanel(snapshot, options),
            this.buildMemoryInspectorPanel(snapshot, options),
            this.buildResourcesInspectorPanel(snapshot, options),
            this.buildTimelineInspectorPanel(snapshot, options),
            this.buildLogsInspectorPanel(snapshot, options)
        ];
        for (const section of snapshot.diagnostics?.sections ?? []) {
            panels.push(this.buildDiagnosticsInspectorPanel(section, options));
        }
        panels.push(this.buildIssuesInspectorPanel(snapshot, options));
        return panels;
    }
    buildOverviewInspectorPanel(snapshot, options) {
        const moduleCount = snapshot.diagnostics?.framework.moduleCount ?? 0;
        const sectionCount = snapshot.diagnostics?.sections.length ?? 0;
        const issueCount = snapshot.diagnostics?.issues.length ?? 0;
        const entries = [
            { label: "Health", name: "health", severity: snapshot.health.severity, value: snapshot.health.severity },
            { label: "FPS", name: "fps", value: Number(snapshot.frame.currentFps.toFixed(0)) },
            { label: "Frame", name: "frameMs", unit: "ms", value: Number(snapshot.frame.currentFrameMs.toFixed(1)) },
            { label: "Modules", name: "moduleCount", value: moduleCount },
            { label: "Panels", name: "sectionCount", value: sectionCount },
            { label: "Alerts", name: "alertCount", severity: snapshot.health.severity, value: snapshot.health.alerts.length },
            { label: "Issues", name: "issueCount", severity: issueCount > 0 ? "warning" : "ok", value: issueCount }
        ];
        const lines = [
            `Uptime ${this.formatDuration(snapshot.uptimeMs)} / Snapshot #${snapshot.sequence}`,
            `Frame FPS ${snapshot.frame.currentFps.toFixed(0)} AVG ${snapshot.frame.averageFps.toFixed(0)} ${snapshot.frame.currentFrameMs.toFixed(1)}ms`,
            `Render DC ${this.formatCount(snapshot.render.drawCalls ?? 0)} / Tri ${this.formatCount(snapshot.render.triangles ?? 0)} / Vtx ${this.formatCount(snapshot.render.vertices ?? 0)}`,
            `Memory Used ${this.formatBytes(snapshot.memory.usedMemoryBytes)} / GPU ${this.formatBytes(snapshot.memory.gpuMemoryBytes)}`,
            `Logs total ${snapshot.logSummary.totalCount} / W${snapshot.logSummary.warnCount} / E${snapshot.logSummary.errorCount}`,
            `Diagnostics sections ${sectionCount} / issues ${issueCount}`,
            `Profiler self snapshot ${snapshot.self.lastSnapshotCaptureMs.toFixed(3)}ms / avg ${snapshot.self.averageSnapshotCaptureMs.toFixed(3)}ms / throttled ${snapshot.self.frameSamplesThrottled}`
        ];
        if (snapshot.health.alerts.length > 0) {
            lines.push("", "Health Alerts");
            lines.push(...snapshot.health.alerts.slice(0, 8).map((alert) => `- [${alert.severity}] ${alert.source}: ${alert.message}`));
        }
        return this.createInspectorPanel({
            actions: this.createDefaultInspectorActions("overview"),
            alertCount: snapshot.health.alerts.length,
            entries,
            id: "overview",
            issueCount,
            lines,
            options,
            severity: this.resolveInspectorSeverity(snapshot.health.severity, []),
            source: "profiler",
            summary: `Health ${snapshot.health.severity}, modules ${moduleCount}, issues ${issueCount}`,
            title: "Overview"
        });
    }
    buildCommandsInspectorPanel(options) {
        const registered = this._commandRegistry.listCommands();
        const outputLines = this._commandRegistry.outputLines;
        const history = this._commandRegistry.history;
        const actions = [
            {
                description: "输入命令字符串并执行（例如 help 或项目自定义指令）",
                enabled: true,
                id: "commands.execute",
                kind: "command",
                label: "Run Command",
                requiresValue: true
            },
            {
                description: "列出所有已注册调试命令",
                enabled: true,
                id: "commands.help",
                kind: "command",
                label: "Help",
                requiresValue: false,
                value: "help"
            },
            {
                description: "手动触发一次框架低内存回收广播",
                enabled: true,
                id: "commands.lowmem",
                kind: "command",
                label: "Low Memory Sweep",
                requiresValue: false,
                value: "lowmem warning"
            },
            {
                description: "清空命令台输出记录",
                enabled: true,
                id: "commands.clear",
                kind: "command",
                label: "Clear Output",
                requiresValue: false,
                value: "clear"
            }
        ];
        let presetIndex = 0;
        for (const cmd of registered) {
            if (!cmd.presets) {
                continue;
            }
            for (const preset of cmd.presets) {
                const trimmed = preset.trim();
                if (!trimmed) {
                    continue;
                }
                actions.push({
                    description: cmd.description ?? cmd.name,
                    enabled: true,
                    id: `commands.preset.${presetIndex++}`,
                    kind: "command",
                    label: trimmed,
                    requiresValue: false,
                    value: trimmed
                });
            }
        }
        const entries = [
            { label: "Registered", name: "commandCount", value: registered.length },
            { label: "History", name: "historyCount", value: history.length },
            { label: "Output", name: "outputLineCount", value: outputLines.length }
        ];
        const lines = [
            `Commands Registered (${registered.length}): ${registered.map((c) => c.name).join(", ") || "none"}`
        ];
        if (outputLines.length > 0) {
            lines.push("", "Recent Output:");
            lines.push(...outputLines.slice(-30));
        }
        else {
            lines.push("", "No command executed yet. Run \"help\" or use action buttons.");
        }
        return this.createInspectorPanel({
            actions,
            alertCount: 0,
            entries,
            id: "commands",
            issueCount: 0,
            lines,
            options,
            searchHints: registered.map((c) => c.name).slice(0, 8),
            severity: "ok",
            source: "profiler",
            summary: `${registered.length} command(s) registered, ${outputLines.length} output line(s)`,
            title: "Commands"
        });
    }
    buildIncidentsInspectorPanel(incidents, options) {
        const warningCount = incidents.filter((incident) => incident.severity === "warning").length;
        const errorCount = incidents.filter((incident) => incident.severity === "error").length;
        const mutedCount = incidents.filter((incident) => incident.status === "muted").length;
        const acknowledgedCount = incidents.filter((incident) => incident.status === "acknowledged").length;
        const severity = errorCount > 0 ? "error" : warningCount > 0 ? "warning" : "ok";
        const entries = [
            { label: "Incidents", name: "incidentCount", severity, value: incidents.length },
            { label: "Error", name: "errorCount", severity: errorCount > 0 ? "error" : "ok", value: errorCount },
            { label: "Warn", name: "warningCount", severity: warningCount > 0 ? "warning" : "ok", value: warningCount },
            { label: "Ack", name: "acknowledgedCount", severity: "ok", value: acknowledgedCount },
            { label: "Muted", name: "mutedCount", severity: mutedCount > 0 ? "warning" : "ok", value: mutedCount }
        ];
        const lines = incidents.length > 0
            ? incidents.flatMap((incident, index) => [
                `#${index + 1} [${incident.severity}/${incident.status}] ${incident.kind}/${incident.id}`,
                `Title: ${incident.title}`,
                `Summary: ${incident.summary}`,
                `Lifecycle: first=${new Date(incident.firstSeenAt).toISOString()} last=${new Date(incident.lastSeenAt).toISOString()} updated=${new Date(incident.updatedAt).toISOString()}${incident.note ? ` note=${incident.note}` : ""}`,
                `Evidence: ${incident.evidence.length > 0 ? incident.evidence.join(" / ") : "-"}`,
                `Actions: ${incident.recommendedActions.length > 0 ? incident.recommendedActions.join("；") : "-"}`,
                `Panels: ${incident.panelIds.join(", ")}`,
                ""
            ])
            : ["No active profiler incidents. Rules, health alerts and diagnostics issues are currently clean."];
        if (lines[lines.length - 1] === "") {
            lines.pop();
        }
        return this.createInspectorPanel({
            actions: this.createDefaultInspectorActions("incidents"),
            alertCount: incidents.length,
            entries,
            filterHints: ["all", "warning", "error", "performance", "memory", "resources", "logs", "ui", "entity", "procedure", "network", "objectPool"],
            id: "incidents",
            issueCount: incidents.length,
            lines,
            options,
            searchHints: incidents.slice(0, 8).flatMap((incident) => [incident.kind, incident.title, incident.source]),
            severity,
            source: "profiler.incidents",
            summary: `Incidents ${incidents.length}, warnings ${warningCount}, errors ${errorCount}`,
            title: "Incidents"
        });
    }
    buildControlInspectorPanel(options) {
        const controls = this.captureControlSnapshot();
        const entries = controls.items.slice(0, 10).map((item) => ({
            detail: item.description,
            label: item.label,
            name: item.key,
            unit: item.unit,
            value: item.type === "number" && item.unit === "bytes"
                ? this.formatBytes(typeof item.value === "number" ? item.value : undefined)
                : item.value
        }));
        const lines = [
            `Monitor enabled=${String(controls.settings.monitor.enabled)} / release=${String(controls.settings.monitor.allowInRelease)} / remote=${String(controls.settings.monitor.remoteUploadEnabled)}`,
            `Sampling ${controls.settings.monitor.samplingIntervalMs}ms / panel refresh ${controls.settings.monitor.panelRefreshIntervalMs}ms`,
            `Panel lines ${controls.settings.monitor.maxPanelLines} / log lines ${controls.settings.monitor.maxLogLines}`,
            `Log payloads ${String(controls.settings.monitor.captureLogPayloads)} / redact ${String(controls.settings.monitor.redactLogText)} / patterns ${controls.settings.monitor.logRedactionPatterns.length}`,
            "",
            "Rule Thresholds"
        ];
        lines.push(...Object.entries(controls.ruleThresholds).slice(0, 20).map(([key, value]) => `- ${key}: ${typeof value === "number" && key.toLowerCase().includes("bytes") ? this.formatBytes(value) : value}`));
        return this.createInspectorPanel({
            actions: [...controls.actions],
            alertCount: 0,
            entries,
            id: "controls",
            issueCount: 0,
            lines,
            options,
            severity: "ok",
            source: "profiler.controls",
            summary: `Sampling ${controls.settings.monitor.samplingIntervalMs}ms, refresh ${controls.settings.monitor.panelRefreshIntervalMs}ms, rules ${Object.keys(controls.ruleThresholds).length}`,
            title: "Controls"
        });
    }
    buildProfilerSelfInspectorPanel(snapshot, options) {
        const self = snapshot.self;
        const skippedWrites = self.frameSamplesSkipped
            + self.logEntriesSkipped
            + self.timelineEventsSkipped
            + self.resourceAttributionsSkipped;
        const maxOverheadMs = Math.max(self.maxSnapshotCaptureMs, self.maxBundleBuildMs, self.maxBundleDispatchMs);
        const severity = maxOverheadMs >= DEFAULT_ERROR_PROFILER_CAPTURE_MS
            ? "error"
            : maxOverheadMs >= DEFAULT_WARN_PROFILER_CAPTURE_MS
                ? "warning"
                : "ok";
        const entries = [
            { label: "Snapshots", name: "snapshotCaptureCount", value: self.snapshotCaptureCount },
            { label: "Last", name: "lastSnapshotCaptureMs", unit: "ms", value: Number(self.lastSnapshotCaptureMs.toFixed(3)) },
            { label: "Avg", name: "averageSnapshotCaptureMs", unit: "ms", value: Number(self.averageSnapshotCaptureMs.toFixed(3)) },
            { label: "Max", name: "maxSnapshotCaptureMs", severity, unit: "ms", value: Number(self.maxSnapshotCaptureMs.toFixed(3)) },
            { label: "Bundles", name: "bundleBuildCount", value: self.bundleBuildCount },
            { label: "Dispatch", name: "bundleDispatchCount", value: self.bundleDispatchCount },
            { label: "Recorded", name: "frameSamplesRecorded", value: self.frameSamplesRecorded },
            { label: "Throttled", name: "frameSamplesThrottled", value: self.frameSamplesThrottled },
            { label: "Policy Skips", name: "skippedWrites", value: skippedWrites }
        ];
        const lines = [
            `Snapshot capture last ${self.lastSnapshotCaptureMs.toFixed(3)}ms / avg ${self.averageSnapshotCaptureMs.toFixed(3)}ms / max ${self.maxSnapshotCaptureMs.toFixed(3)}ms / count ${self.snapshotCaptureCount}`,
            `Bundle build last ${self.lastBundleBuildMs.toFixed(3)}ms / avg ${self.averageBundleBuildMs.toFixed(3)}ms / max ${self.maxBundleBuildMs.toFixed(3)}ms / count ${self.bundleBuildCount}`,
            `Bundle dispatch last ${self.lastBundleDispatchMs.toFixed(3)}ms / avg ${self.averageBundleDispatchMs.toFixed(3)}ms / max ${self.maxBundleDispatchMs.toFixed(3)}ms / count ${self.bundleDispatchCount}`,
            `Frame samples recorded ${self.frameSamplesRecorded} / throttled ${self.frameSamplesThrottled} / policy-skipped ${self.frameSamplesSkipped}`,
            `Skipped writes logs=${self.logEntriesSkipped}, timeline=${self.timelineEventsSkipped}, resources=${self.resourceAttributionsSkipped}, dispatches=${self.dispatchesBlocked}`,
            `Last policy reason: ${self.lastPolicyReason ?? "-"}`
        ];
        return this.createInspectorPanel({
            actions: this.createDefaultInspectorActions("profiler"),
            alertCount: severity === "ok" ? 0 : 1,
            entries,
            id: "profiler",
            issueCount: skippedWrites + self.dispatchesBlocked,
            lines,
            options,
            severity,
            source: "profiler.self",
            summary: `Self overhead max ${maxOverheadMs.toFixed(3)}ms, throttled ${self.frameSamplesThrottled}, skipped ${skippedWrites}`,
            title: "Profiler"
        });
    }
    buildRulesInspectorPanel(ruleResults, options) {
        const warningCount = ruleResults.filter((result) => result.severity === "warning").length;
        const errorCount = ruleResults.filter((result) => result.severity === "error").length;
        const issueCount = warningCount + errorCount;
        const severity = errorCount > 0 ? "error" : warningCount > 0 ? "warning" : "ok";
        const entries = [
            { label: "Rules", name: "ruleCount", value: ruleResults.length },
            { label: "Warn", name: "warningCount", severity: warningCount > 0 ? "warning" : "ok", value: warningCount },
            { label: "Error", name: "errorCount", severity: errorCount > 0 ? "error" : "ok", value: errorCount }
        ];
        const lines = ruleResults.length > 0
            ? ruleResults.map((result) => {
                const valueText = result.value == null ? "" : ` value=${this.formatInspectorValue(result.value, result.unit)}`;
                const thresholdText = result.threshold == null ? "" : ` threshold=${this.formatInspectorValue(result.threshold, result.unit)}`;
                const detailText = result.detail ? ` detail=${result.detail}` : "";
                const trendText = result.trend ? ` trend=${this.formatRuleTrendEvidence(result.trend)}` : "";
                return `- [${result.severity}] ${result.scope}/${result.id}: ${result.message}${valueText}${thresholdText}${detailText}${trendText}`;
            })
            : ["No profiler rules configured."];
        lines.unshift("规则用于把帧率、日志、资源增长、UI/实体/对象池增长等运行态信号转成可告警问题。");
        return this.createInspectorPanel({
            actions: this.createDefaultInspectorActions("rules"),
            alertCount: issueCount,
            entries,
            id: "rules",
            issueCount,
            lines,
            options,
            severity,
            source: "profiler.rules",
            summary: `Rules ${ruleResults.length}, warnings ${warningCount}, errors ${errorCount}`,
            title: "Rules",
            visuals: [this.buildRulesTableVisual(ruleResults)]
        });
    }
    buildPerformanceInspectorPanel(snapshot, options) {
        const frame = snapshot.frame;
        const render = snapshot.render;
        const entries = [
            { label: "FPS", name: "currentFps", value: Number(frame.currentFps.toFixed(0)) },
            { label: "AVG FPS", name: "averageFps", value: Number(frame.averageFps.toFixed(0)) },
            { label: "Frame", name: "currentFrameMs", unit: "ms", value: Number(frame.currentFrameMs.toFixed(1)) },
            { label: "Slow", name: "slowFrameCount", value: frame.slowFrameCount },
            { label: "DC", name: "drawCalls", value: render.drawCalls ?? null },
            { label: "Batch", name: "batches", value: render.batches ?? null },
            { label: "Tri", name: "triangles", value: render.triangles ?? null },
            { label: "Vtx", name: "vertices", value: render.vertices ?? null },
            { label: "Nodes", name: "nodeCount", value: render.nodeCount ?? null },
            { label: "Materials", name: "materialCount", value: render.materialCount ?? null },
            { label: "Shaders", name: "shaderCount", value: render.shaderCount ?? null }
        ];
        const lines = [
            `Frame current ${frame.currentFrameMs.toFixed(1)}ms / avg ${frame.averageFrameMs.toFixed(1)}ms / max ${frame.maxFrameMs.toFixed(1)}ms`,
            `FPS current ${frame.currentFps.toFixed(0)} / avg ${frame.averageFps.toFixed(0)} / min ${frame.minFps.toFixed(0)} / max ${frame.maxFps.toFixed(0)}`,
            `Slow frames ${frame.slowFrameCount}/${frame.sampleCount} (${(frame.slowFrameRatio * 100).toFixed(1)}%) threshold ${snapshot.settings.slowFrameThresholdMs}ms`,
            `Render supported=${render.supported} source=${render.source}`,
            `Draw Calls ${this.formatCount(render.drawCalls ?? 0)} / Batches ${this.formatCount(render.batches ?? 0)} / Instances ${this.formatCount(render.instances ?? 0)}`,
            `Triangles ${this.formatCount(render.triangles ?? 0)} / Vertices ${this.formatCount(render.vertices ?? 0)}`,
            `Nodes ${this.formatCount(render.nodeCount ?? 0)} / Materials ${this.formatCount(render.materialCount ?? 0)} / Shaders ${this.formatCount(render.shaderCount ?? 0)}`,
            `CPU Frame ${this.formatInspectorValue(render.cpuFrameMs ?? null, "ms")} / GPU Frame ${this.formatInspectorValue(render.gpuFrameMs ?? null, "ms")}`,
            `Renderer ${render.renderer ?? "-"} / Vendor ${render.vendor ?? "-"} / API ${String(render.gfxAPI ?? "-")}`,
            "图例：FPS 曲线越高越好；Frame ms 曲线越高代表单帧越慢，超过慢帧阈值会转成告警。"
        ];
        if (render.counters?.length) {
            lines.push("", "Counters");
            lines.push(...render.counters.slice(0, 12).map((counter) => `- ${counter.label ?? counter.name}: ${this.formatInspectorValue(counter.value, counter.unit)}`));
        }
        if (render.notes?.length) {
            lines.push("", "Notes", ...render.notes.map((note) => `- ${note}`));
        }
        return this.createInspectorPanel({
            actions: this.createDefaultInspectorActions("performance"),
            alertCount: snapshot.health.alerts.filter((alert) => alert.source === "Frame" || alert.source === "Render").length,
            entries,
            id: "performance",
            issueCount: 0,
            lines,
            options,
            severity: this.resolveInspectorSeverityFromAlerts(snapshot.health.alerts.filter((alert) => alert.source === "Frame" || alert.source === "Render")),
            source: "profiler",
            summary: `FPS ${frame.currentFps.toFixed(0)}, frame ${frame.currentFrameMs.toFixed(1)}ms, DC ${this.formatCount(render.drawCalls ?? 0)}`,
            title: "Performance",
            visuals: this.buildPerformanceVisuals(snapshot)
        });
    }
    buildMemoryInspectorPanel(snapshot, options) {
        const memory = snapshot.memory;
        const entries = [
            { label: "Used", name: "usedMemory", value: this.formatBytes(memory.usedMemoryBytes) },
            { label: "Total", name: "totalMemory", value: this.formatBytes(memory.totalMemoryBytes) },
            { label: "JS", name: "jsMemory", value: this.formatBytes(memory.usedJSHeapSize ?? memory.heapUsed) },
            { label: "GPU", name: "gpuMemory", value: this.formatBytes(memory.gpuMemoryBytes) },
            { label: "Texture", name: "textureMemory", value: this.formatBytes(memory.textureMemoryBytes) },
            { label: "Buffer", name: "bufferMemory", value: this.formatBytes(memory.bufferMemoryBytes) }
        ];
        const lines = [
            `Source ${memory.source} / supported=${memory.supported}`,
            `Used ${this.formatBytes(memory.usedMemoryBytes)} / Total ${this.formatBytes(memory.totalMemoryBytes)} / Free ${this.formatBytes(memory.freeMemoryBytes)}`,
            `JS Heap ${this.formatBytes(memory.usedJSHeapSize ?? memory.heapUsed)} / Limit ${this.formatBytes(memory.jsHeapSizeLimit)}`,
            `Native ${this.formatBytes(memory.nativeMemoryBytes)} / Managed ${this.formatBytes(memory.managedMemoryBytes)} / Audio ${this.formatBytes(memory.audioMemoryBytes)}`,
            `GPU ${this.formatBytes(memory.gpuMemoryBytes)} / Texture ${this.formatBytes(memory.textureMemoryBytes)} / Buffer ${this.formatBytes(memory.bufferMemoryBytes)}`,
            "图例：绿=Used/运行时总已用，青=JS/进程，蓝=Texture 贴图显存，黄=Buffer 缓冲显存；GPU 总量通常等于 Texture + Buffer。"
        ];
        if (memory.metrics?.length) {
            lines.push("", "Metrics");
            lines.push(...memory.metrics.slice(0, 12).map((metric) => `- ${metric.label ?? metric.name}: ${this.formatInspectorValue(metric.value, metric.unit)}`));
        }
        if (memory.notes?.length) {
            lines.push("", "Notes", ...memory.notes.map((note) => `- ${note}`));
        }
        return this.createInspectorPanel({
            actions: this.createDefaultInspectorActions("memory"),
            alertCount: snapshot.health.alerts.filter((alert) => alert.source === "Memory" || alert.source === "GPU").length,
            entries,
            id: "memory",
            issueCount: 0,
            lines,
            options,
            severity: this.resolveInspectorSeverityFromAlerts(snapshot.health.alerts.filter((alert) => alert.source === "Memory" || alert.source === "GPU")),
            source: "profiler.memory",
            summary: `Used ${this.formatBytes(memory.usedMemoryBytes)}, GPU ${this.formatBytes(memory.gpuMemoryBytes)}`,
            title: "Memory",
            visuals: this.buildMemoryVisuals(snapshot)
        });
    }
    buildResourcesInspectorPanel(snapshot, options) {
        const maxResourceLines = this.resolvePositiveInteger(options?.maxResourceLines, 12);
        const summary = snapshot.resourceSummary;
        const entries = [
            { label: "Records", name: "resourceCount", value: summary.totalCount },
            { label: "Visible", name: "visibleCount", value: summary.visibleCount },
            { label: "CPU", name: "cpuMemory", value: this.formatBytes(summary.totalSizeBytes) },
            { label: "GPU", name: "gpuMemory", value: this.formatBytes(summary.totalGpuMemoryBytes) },
            { label: "Deps", name: "dependencyCount", value: summary.dependencyCount }
        ];
        const lines = [
            `Records ${summary.visibleCount}/${summary.totalCount} / CPU ${this.formatBytes(summary.totalSizeBytes)} / GPU ${this.formatBytes(summary.totalGpuMemoryBytes)} / deps ${summary.dependencyCount}`,
            "图例：黄=资源归属，绿=资源记录，蓝=依赖节点；线表示拥有或依赖关系。"
        ];
        if (summary.byKind.length > 0) {
            lines.push("", "By Kind");
            lines.push(...summary.byKind.slice(0, maxResourceLines).map((group) => `- ${group.key}: ${group.count}, CPU ${this.formatBytes(group.sizeBytes)}, GPU ${this.formatBytes(group.gpuMemoryBytes)}`));
        }
        if (snapshot.resources.length > 0) {
            lines.push("", "Records");
            lines.push(...snapshot.resources.slice(0, maxResourceLines).map((resource) => {
                const owner = resource.ownerType ? `${resource.ownerType}:${resource.ownerId ?? resource.ownerName ?? "-"}` : "owner:-";
                return `- ${resource.id}: ${resource.kind} ${resource.key}, ${owner}, CPU ${this.formatBytes(resource.sizeBytes)}, GPU ${this.formatBytes(resource.gpuMemoryBytes)}`;
            }));
        }
        return this.createInspectorPanel({
            actions: this.createDefaultInspectorActions("resources"),
            alertCount: 0,
            entries,
            filterHints: ["all", ...summary.byKind.slice(0, 5).map((group) => group.key), ...summary.byOwnerType.slice(0, 5).map((group) => `owner:${group.key}`)],
            id: "resources",
            issueCount: 0,
            lines,
            options,
            searchHints: snapshot.resources.slice(0, 6).map((resource) => resource.key),
            severity: "ok",
            source: "profiler.resources",
            summary: `Resources ${summary.totalCount}, CPU ${this.formatBytes(summary.totalSizeBytes)}, GPU ${this.formatBytes(summary.totalGpuMemoryBytes)}`,
            title: "Resources",
            visuals: [this.buildResourceGraphVisual(snapshot, maxResourceLines), this.buildResourceTableVisual(snapshot, maxResourceLines)]
        });
    }
    buildTimelineInspectorPanel(snapshot, options) {
        const maxTimelineLines = this.resolvePositiveInteger(options?.maxTimelineLines, 12);
        const summary = snapshot.timelineSummary;
        const entries = [
            { label: "Events", name: "timelineCount", value: summary.totalCount },
            { label: "Visible", name: "visibleCount", value: summary.visibleCount },
            { label: "Warn", name: "warningCount", severity: summary.warningCount > 0 ? "warning" : "ok", value: summary.warningCount },
            { label: "Error", name: "errorCount", severity: summary.errorCount > 0 ? "error" : "ok", value: summary.errorCount }
        ];
        const lines = [`Events ${summary.visibleCount}/${summary.totalCount} / W${summary.warningCount} / E${summary.errorCount}`];
        lines.push("时间线记录 UI、资源、流程、网络、日志等事件，用于还原玩家运行路径。");
        if (summary.categories.length > 0) {
            lines.push("", "Categories");
            lines.push(...summary.categories.slice(0, maxTimelineLines).map((category) => `- ${category.category}: ${category.count} (W${category.warningCount}/E${category.errorCount})`));
        }
        if (snapshot.timeline.length > 0) {
            lines.push("", "Events");
            lines.push(...snapshot.timeline.slice(-maxTimelineLines).map((event) => `- #${event.sequence} [${event.severity}] ${event.category}:${event.name} ${event.source ?? "-"} ${event.ownerType ?? ""}${event.ownerId ? `/${event.ownerId}` : ""}`));
        }
        return this.createInspectorPanel({
            actions: this.createDefaultInspectorActions("timeline"),
            alertCount: 0,
            entries,
            filterHints: ["all", ...summary.categories.slice(0, 8).map((category) => category.category), "warning", "error"],
            id: "timeline",
            issueCount: summary.warningCount + summary.errorCount,
            lines,
            options,
            searchHints: snapshot.timeline.slice(0, 6).map((event) => `${event.category}:${event.name}`),
            severity: summary.errorCount > 0 ? "error" : summary.warningCount > 0 ? "warning" : "ok",
            source: "profiler.timeline",
            summary: `Timeline ${summary.totalCount}, W${summary.warningCount}, E${summary.errorCount}`,
            title: "Timeline",
            visuals: [this.buildTimelineTableVisual(snapshot, maxTimelineLines)]
        });
    }
    buildLogsInspectorPanel(snapshot, options) {
        const maxLogLines = this.resolvePositiveInteger(options?.maxLogLines, 16);
        const summary = snapshot.logSummary;
        const entries = [
            { label: "Logs", name: "logCount", value: summary.totalCount },
            { label: "Visible", name: "visibleCount", value: summary.visibleCount },
            { label: "Warn", name: "warnCount", severity: summary.warnCount > 0 ? "warning" : "ok", value: summary.warnCount },
            { label: "Error", name: "errorCount", severity: summary.errorCount > 0 ? "error" : "ok", value: summary.errorCount }
        ];
        const lines = [
            `Logs ${summary.visibleCount}/${summary.totalCount} / debug ${summary.debugCount} / info ${summary.infoCount} / warn ${summary.warnCount} / error ${summary.errorCount}`,
            "日志窗口用于移动端现场排查；导出诊断包时默认会脱敏 token、密码、邮箱等敏感片段。"
        ];
        if (snapshot.logs.length > 0) {
            lines.push("", "Recent");
            lines.push(...snapshot.logs.slice(-maxLogLines).map((entry) => `- #${entry.sequence} [${entry.level}] ${entry.text}`));
        }
        return this.createInspectorPanel({
            actions: [
                ...this.createDefaultInspectorActions("logs"),
                { enabled: true, id: "clearLogs", kind: "clearLogs", label: "Clear Logs" }
            ],
            alertCount: snapshot.health.alerts.filter((alert) => alert.source === "Log").length,
            entries,
            filterHints: ["latest", "warn", "error", "debug", "info"],
            id: "logs",
            issueCount: summary.warnCount + summary.errorCount,
            lines,
            options,
            searchHints: this.buildLogSearchHints(snapshot),
            severity: summary.errorCount > 0 ? "error" : summary.warnCount > 0 ? "warning" : "ok",
            source: "profiler.logs",
            summary: `Logs ${summary.totalCount}, W${summary.warnCount}, E${summary.errorCount}`,
            title: "Logs",
            visuals: [this.buildLogListVisual(snapshot, maxLogLines)]
        });
    }
    buildDiagnosticsInspectorPanel(section, options) {
        const issueCount = section.issues?.filter((issue) => issue.severity !== "info").length ?? 0;
        const entries = (section.metrics ?? []).slice(0, 12).map((metric) => ({
            label: metric.label ?? metric.name,
            name: metric.name,
            value: metric.value,
            unit: metric.unit
        }));
        const lines = [
            `${section.title} / ${new Date(section.capturedAt).toISOString()}`,
            ""
        ];
        if (section.metrics?.length) {
            lines.push("Metrics");
            lines.push(...section.metrics.map((metric) => `- ${metric.label ?? metric.name}: ${this.formatInspectorValue(metric.value, metric.unit)}`));
            lines.push("");
        }
        lines.push("Details");
        lines.push(...this.summarizeInspectorData(section.id, section.data));
        if (section.issues?.length) {
            lines.push("", "Issues");
            lines.push(...section.issues.slice(0, 8).map((issue) => `- [${issue.severity}] ${issue.id}: ${issue.message}`));
        }
        return this.createInspectorPanel({
            actions: this.createDefaultInspectorActions(section.id),
            alertCount: 0,
            entries,
            id: section.id,
            issueCount,
            lines,
            options,
            severity: this.resolveIssueSeverity(section.issues ?? []),
            source: `diagnostics.${section.id}`,
            summary: entries.length > 0
                ? entries.slice(0, 3).map((entry) => `${entry.label}=${this.formatInspectorValue(entry.value, entry.unit)}`).join(", ")
                : `${section.title} diagnostics`,
            title: section.title
        });
    }
    buildIssuesInspectorPanel(snapshot, options) {
        const diagnosticsIssues = snapshot.diagnostics?.issues ?? [];
        const entries = [
            { label: "Health", name: "health", severity: snapshot.health.severity, value: snapshot.health.severity },
            { label: "Alerts", name: "alertCount", severity: snapshot.health.severity, value: snapshot.health.alerts.length },
            { label: "Issues", name: "issueCount", severity: diagnosticsIssues.length > 0 ? this.resolveIssueSeverity(diagnosticsIssues) : "ok", value: diagnosticsIssues.length }
        ];
        const lines = [];
        if (snapshot.health.alerts.length > 0) {
            lines.push("Health Alerts");
            lines.push(...snapshot.health.alerts.map((alert) => `- [${alert.severity}] ${alert.source}: ${alert.message}`));
        }
        if (diagnosticsIssues.length > 0) {
            if (lines.length > 0) {
                lines.push("");
            }
            lines.push("Diagnostics Issues");
            lines.push(...diagnosticsIssues.map((issue) => `- [${issue.severity}] ${issue.source}/${issue.id}: ${issue.message}`));
        }
        if (lines.length === 0) {
            lines.push("No runtime alerts or diagnostics issues.");
        }
        return this.createInspectorPanel({
            actions: this.createDefaultInspectorActions("issues"),
            alertCount: snapshot.health.alerts.length,
            entries,
            id: "issues",
            issueCount: diagnosticsIssues.length,
            lines,
            options,
            severity: this.resolveInspectorSeverity(snapshot.health.severity, []),
            source: "profiler.health",
            summary: `Alerts ${snapshot.health.alerts.length}, issues ${diagnosticsIssues.length}`,
            title: "Issues"
        });
    }
    createDefaultInspectorActions(panelId) {
        return [
            { enabled: true, id: `${panelId}.filter`, kind: "filter", label: "Filter" },
            { enabled: true, id: `${panelId}.search`, kind: "search", label: "Search" },
            { enabled: true, id: `${panelId}.page`, kind: "page", label: "Page" },
            { enabled: true, id: `${panelId}.copyReport`, kind: "copyReport", label: "Copy Report" },
            { enabled: true, id: `${panelId}.copyBundle`, kind: "copyBundle", label: "Copy Bundle" },
            {
                enabled: this._settings.monitor.remoteUploadEnabled && this._diagnosticBundleSinks.size > 0,
                id: `${panelId}.dispatchBundle`,
                kind: "dispatchBundle",
                label: "Dispatch Bundle"
            }
        ];
    }
    createControlItem(key, label, category, value, type, defaultValue, description, unit) {
        return {
            category,
            defaultValue,
            description,
            editable: type !== "readonly",
            key,
            label,
            type,
            unit,
            value
        };
    }
    buildRulesTableVisual(ruleResults) {
        return {
            columns: ["scope", "id", "severity", "value", "threshold", "trend"],
            description: "规则表格用于解释每条告警规则的命中值、阈值和趋势证据；Cocos/Godot UI 可用文本列表展示，不需要绘制假曲线。",
            id: "rules.table",
            kind: "table",
            legend: [
                { description: "规则结果已在文本区展示，warning/error 会进入归因面板。", label: "规则结果", name: "rules" }
            ],
            rows: ruleResults.map((result) => [
                result.scope,
                result.id,
                result.severity,
                this.formatInspectorValue(result.value ?? null, result.unit),
                result.threshold == null ? "-" : this.formatInspectorValue(result.threshold, result.unit),
                result.trend ? this.formatRuleTrendEvidence(result.trend) : "-"
            ]),
            summary: `Rules ${ruleResults.length}`,
            title: "Rule Results"
        };
    }
    buildPerformanceVisuals(snapshot) {
        const samples = snapshot.frame.samples.slice(-40);
        const fpsSeries = this.createChartSeries("fps", "FPS", samples.map((sample) => this.createChartPoint(sample.timestamp, sample.fps, sample.fps < this._settings.healthThresholds.errorAverageFps ? "error" : sample.fps < this._settings.healthThresholds.warnAverageFps ? "warning" : "ok")), {
            minValue: 0,
            targetValue: 60,
            unit: "fps",
            warningValue: this._settings.healthThresholds.warnAverageFps,
            errorValue: this._settings.healthThresholds.errorAverageFps
        });
        const frameSeries = this.createChartSeries("frameMs", "Frame ms", samples.map((sample) => this.createChartPoint(sample.timestamp, sample.deltaMs, sample.deltaMs >= this._settings.slowFrameThresholdMs * 2 ? "error" : sample.deltaMs >= this._settings.slowFrameThresholdMs ? "warning" : "ok")), {
            minValue: 0,
            targetValue: 16.67,
            unit: "ms",
            warningValue: this._settings.slowFrameThresholdMs,
            errorValue: this._settings.slowFrameThresholdMs * 2
        });
        return [
            {
                description: "最近帧的 FPS 柱形趋势，柱越高表示帧率越高；低于阈值的点会带 warning/error severity。",
                id: "performance.fps",
                kind: "sparkline",
                legend: [
                    { color: "#66e793", description: "FPS 越高越好，低于平均 FPS 阈值会标记为告警。", label: "FPS", name: "fps" }
                ],
                series: [fpsSeries],
                summary: `FPS ${snapshot.frame.currentFps.toFixed(0)} avg ${snapshot.frame.averageFps.toFixed(0)}`,
                title: "FPS"
            },
            {
                description: "最近帧的单帧耗时趋势，柱越高表示越慢；超过慢帧阈值时会进入性能告警。",
                id: "performance.frame",
                kind: "barChart",
                legend: [
                    { color: "#66e793", description: "单帧耗时越低越好，超过慢帧阈值会标记为告警。", label: "Frame ms", name: "frameMs" }
                ],
                series: [frameSeries],
                summary: `Frame ${snapshot.frame.currentFrameMs.toFixed(1)}ms slow ${snapshot.frame.slowFrameCount}/${snapshot.frame.sampleCount}`,
                title: "Frame Time"
            }
        ];
    }
    buildMemoryVisuals(snapshot) {
        const trends = snapshot.trends.slice(-40);
        const series = [
            this.createChartSeries("used", "Used", trends.map((sample) => this.createChartPoint(sample.timestamp, sample.usedMemoryBytes)), { unit: "bytes" }),
            this.createChartSeries("js", "JS / Process", trends.map((sample) => this.createChartPoint(sample.timestamp, sample.jsMemoryBytes)), { unit: "bytes" }),
            this.createChartSeries("texture", "Texture", trends.map((sample) => this.createChartPoint(sample.timestamp, sample.textureMemoryBytes)), { unit: "bytes" }),
            this.createChartSeries("buffer", "Buffer", trends.map((sample) => this.createChartPoint(sample.timestamp, sample.bufferMemoryBytes)), { unit: "bytes" })
        ].filter((item) => item.points.length > 0);
        return [
            {
                description: "内存拆分趋势：总已用、JS/进程、贴图显存和 Buffer 显存使用不同颜色并排展示，便于判断增长来自运行时还是渲染资源。",
                id: "memory.trend",
                kind: "sparkline",
                legend: [
                    { color: "#66e793", description: "运行时总已用内存，通常由 JS/进程内存与宿主渲染内存合并得到。", label: "Used", name: "used" },
                    { color: "#70f0d0", description: "JavaScript 堆或进程内存，浏览器优先使用 performance.memory，Node 使用 process.memoryUsage。", label: "JS / Process", name: "js" },
                    { color: "#66d4f5", description: "贴图显存或纹理内存，Cocos 适配器优先读取 cc.profiler.stats / device.memoryStatus。", label: "Texture", name: "texture" },
                    { color: "#ffc760", description: "Buffer 显存或缓冲内存，通常包含顶点、索引和渲染缓冲。", label: "Buffer", name: "buffer" }
                ],
                series,
                summary: `Used ${this.formatBytes(snapshot.memory.usedMemoryBytes)} / GPU ${this.formatBytes(snapshot.memory.gpuMemoryBytes)} / Texture ${this.formatBytes(snapshot.memory.textureMemoryBytes)} / Buffer ${this.formatBytes(snapshot.memory.bufferMemoryBytes)}`,
                title: "Memory Breakdown"
            }
        ];
    }
    buildResourceGraphVisual(snapshot, limit) {
        const nodes = new Map();
        const edges = [];
        const resources = snapshot.resources.slice(0, limit);
        for (const resource of resources) {
            const ownerNodeId = resource.ownerType
                ? `owner:${resource.ownerType}:${resource.ownerId ?? resource.ownerName ?? "unknown"}`
                : "owner:unknown";
            if (!nodes.has(ownerNodeId)) {
                nodes.set(ownerNodeId, {
                    id: ownerNodeId,
                    kind: "owner",
                    label: resource.ownerName ?? resource.ownerId ?? resource.ownerType ?? "owner",
                    ownerId: resource.ownerId,
                    ownerType: resource.ownerType,
                    severity: "ok"
                });
            }
            const resourceNodeId = `resource:${resource.id}`;
            nodes.set(resourceNodeId, {
                gpuMemoryBytes: resource.gpuMemoryBytes,
                id: resourceNodeId,
                kind: resource.kind,
                label: resource.key,
                ownerId: resource.ownerId,
                ownerType: resource.ownerType,
                severity: this.resolveResourceNodeSeverity(resource),
                sizeBytes: resource.sizeBytes
            });
            edges.push({
                from: ownerNodeId,
                kind: "owns",
                label: "owns",
                to: resourceNodeId
            });
            for (const dependency of resource.dependencies ?? []) {
                const dependencyNodeId = `dependency:${dependency}`;
                if (!nodes.has(dependencyNodeId)) {
                    nodes.set(dependencyNodeId, {
                        id: dependencyNodeId,
                        kind: "dependency",
                        label: dependency,
                        severity: "ok"
                    });
                }
                edges.push({
                    from: resourceNodeId,
                    kind: "dependsOn",
                    label: "depends",
                    to: dependencyNodeId
                });
            }
        }
        return {
            edges,
            description: "资源依赖图按左=归属、中=资源、右=依赖三列展示。节点标签来自 owner/resource/dependency，线表示 owns 或 dependsOn。",
            id: "resources.graph",
            kind: "resourceGraph",
            legend: [
                { color: "#ffc760", description: "拥有资源的 UI、流程、实体、系统或业务对象。", label: "归属", name: "owner" },
                { color: "#66e793", description: "被框架归因记录到的资源，例如 prefab、texture、buffer、asset。", label: "资源", name: "resource" },
                { color: "#70c4f0", description: "资源声明的依赖项，通常用于排查引用链和释放阻塞。", label: "依赖", name: "dependency" }
            ],
            nodes: [...nodes.values()],
            summary: `Nodes ${nodes.size} / Edges ${edges.length}`,
            title: "Resource Dependency Graph"
        };
    }
    buildResourceTableVisual(snapshot, limit) {
        return {
            columns: ["kind", "key", "owner", "cpu", "gpu", "deps"],
            description: "资源表格是资源归因的文本明细，包含类型、key、owner、CPU/GPU 估算和依赖数量。",
            id: "resources.table",
            kind: "table",
            legend: [
                { description: "资源列表已在文本区展示；图形面板可选择资源依赖图。", label: "文本列表", name: "table" }
            ],
            rows: snapshot.resources.slice(0, limit).map((resource) => [
                resource.kind,
                resource.key,
                resource.ownerType ? `${resource.ownerType}:${resource.ownerId ?? resource.ownerName ?? "-"}` : "-",
                this.formatBytes(resource.sizeBytes),
                this.formatBytes(resource.gpuMemoryBytes),
                resource.dependencies?.length ?? 0
            ]),
            summary: `Resources ${snapshot.resourceSummary.visibleCount}/${snapshot.resourceSummary.totalCount}`,
            title: "Resource Records"
        };
    }
    buildTimelineTableVisual(snapshot, limit) {
        return {
            columns: ["seq", "severity", "category", "name", "source"],
            description: "时间线表格用于还原玩家运行路径和框架事件顺序，按 sequence、severity、category、name 展示。",
            id: "timeline.table",
            kind: "table",
            legend: [
                { description: "时间线用于还原玩家运行路径，详细事件已在文本区展示。", label: "时间线事件", name: "timeline" }
            ],
            rows: snapshot.timeline.slice(0, limit).map((event) => [
                event.sequence,
                event.severity,
                event.category,
                event.name,
                event.source ?? "-"
            ]),
            summary: `Timeline ${snapshot.timelineSummary.visibleCount}/${snapshot.timelineSummary.totalCount}`,
            title: "Timeline Events"
        };
    }
    buildLogListVisual(snapshot, limit) {
        return {
            columns: ["seq", "level", "time", "text"],
            description: "日志列表用于移动端现场排查，日志文本已按 profiler 配置做敏感字段脱敏。",
            id: "logs.list",
            kind: "logList",
            legend: [
                { description: "日志记录已在文本区展示，支持过滤 warning/error 和搜索关键字。", label: "日志列表", name: "logs" }
            ],
            rows: snapshot.logs.slice(0, limit).map((entry) => [
                entry.sequence,
                entry.level,
                new Date(entry.timestamp).toISOString(),
                entry.text
            ]),
            summary: `Logs ${snapshot.logSummary.visibleCount}/${snapshot.logSummary.totalCount}`,
            title: "Log Console"
        };
    }
    buildLogSearchHints(snapshot) {
        const hints = new Set(["error", "warn", "asset", "ui", "network"]);
        for (const entry of snapshot.logs.slice(0, 10)) {
            const word = entry.text
                .split(/\s+/)
                .map((item) => item.replace(/[^a-zA-Z0-9_.:-]/g, ""))
                .find((item) => item.length >= 4 && item.length <= 32);
            if (word) {
                hints.add(word);
            }
            if (hints.size >= 8) {
                break;
            }
        }
        return [...hints];
    }
    createChartSeries(name, label, points, options) {
        return {
            errorValue: options?.errorValue,
            label,
            maxValue: options?.maxValue,
            minValue: options?.minValue,
            name,
            points: points.filter((point) => point != null),
            targetValue: options?.targetValue,
            unit: options?.unit,
            warningValue: options?.warningValue
        };
    }
    createChartPoint(timestamp, value, severity = "ok") {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            return null;
        }
        return {
            severity,
            timestamp,
            value
        };
    }
    resolveResourceNodeSeverity(resource) {
        const gpuBytes = resource.gpuMemoryBytes ?? 0;
        const cpuBytes = resource.sizeBytes ?? 0;
        const rules = this._settings.monitor.rules;
        if (gpuBytes >= rules.errorResourceGpuMemoryBytes || cpuBytes >= rules.errorResourceMemoryBytes) {
            return "error";
        }
        if (gpuBytes >= rules.warnResourceGpuMemoryBytes || cpuBytes >= rules.warnResourceMemoryBytes) {
            return "warning";
        }
        return "ok";
    }
    createInspectorPanel(input) {
        const maxPanelLines = this.resolvePositiveInteger(input.options?.maxPanelLines, 48);
        return {
            actions: input.actions?.map((action) => ({ ...action })),
            alertCount: input.alertCount,
            entries: input.entries.map((entry) => ({ ...entry })),
            filterHints: input.filterHints ? [...input.filterHints] : undefined,
            id: input.id,
            issueCount: input.issueCount,
            lines: input.lines.slice(0, maxPanelLines),
            searchHints: input.searchHints ? [...input.searchHints] : undefined,
            severity: input.severity,
            source: input.source,
            summary: input.summary,
            title: input.title,
            visuals: input.visuals?.map((visual) => this.cloneInspectorVisual(visual))
        };
    }
    cloneInspectorVisual(visual) {
        return {
            ...visual,
            columns: visual.columns ? [...visual.columns] : undefined,
            description: visual.description,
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
    formatInspectorText(title, capturedAt, severity, panels) {
        const lines = [
            title,
            `Generated: ${new Date(capturedAt).toISOString()}`,
            `Severity: ${severity}`,
            `Panels: ${panels.length}`,
            ""
        ];
        for (const panel of panels) {
            lines.push(`[${panel.severity}] ${panel.title} (${panel.id})`);
            lines.push(panel.summary);
            if (panel.entries.length > 0) {
                lines.push(panel.entries.map((entry) => `${entry.label}=${this.formatInspectorValue(entry.value, entry.unit)}`).join(" / "));
            }
            if (panel.lines.length > 0) {
                lines.push(...panel.lines.map((line) => `  ${line}`));
            }
            lines.push("");
        }
        return lines.join("\n").trimEnd();
    }
    summarizeInspectorData(sectionId, data) {
        const record = this.asRecord(data);
        if (!record) {
            return [this.truncateText(this.stringifyCompact(data), 240)];
        }
        if (record.initialized === false) {
            return [`模块未初始化：${String(record.moduleName ?? sectionId)}`];
        }
        switch (sectionId) {
            case "framework":
                return this.summarizeFrameworkInspectorData(record);
            case "asset":
                return this.summarizeAssetInspectorData(record);
            case "ui":
                return this.summarizeUIInspectorData(record);
            case "entity":
                return this.summarizeEntityInspectorData(record);
            case "procedure":
                return this.summarizeProcedureInspectorData(record);
            case "network":
                return this.summarizeNetworkInspectorData(record);
            case "objectPool":
                return this.summarizeObjectPoolInspectorData(record);
            default:
                return this.summarizeGenericInspectorData(record);
        }
    }
    summarizeFrameworkInspectorData(record) {
        const modules = this.readRecordArray(record, "modules");
        const lines = [
            `模块链路：${this.readNumber(record, "moduleCount", modules.length)} 个模块，按优先级和链表顺序参与 update / shutdown。`
        ];
        if (modules.length > 0) {
            lines.push("", "模块顺序");
            lines.push(...modules.slice(0, 14).map((module) => {
                const order = this.readNumber(module, "order", 0);
                const name = this.readText(module, "name", "unknown");
                const priority = this.readNumber(module, "priority", 0);
                return `- #${order} ${name}  priority=${priority}`;
            }));
        }
        return lines;
    }
    summarizeAssetInspectorData(record) {
        const summary = this.asRecord(record.summary) ?? {};
        const assetGraph = this.readRecordArray(record, "assetGraph");
        const bundleGraph = this.readRecordArray(record, "bundleGraph");
        const scopeInfos = this.readRecordArray(record, "scopeInfos");
        const backendRetainedIdleAssetKeys = this.readTextArray(record, "backendRetainedIdleAssetKeys");
        const unloadBlockedBundleNames = this.readTextArray(record, "unloadBlockedBundleNames");
        const lines = [
            `资源大盘：记录 ${this.readNumber(summary, "assetCount", assetGraph.length)} / 当前 ${this.readNumber(summary, "currentRecordCount")} / 历史 ${this.readNumber(summary, "historyRecordCount")} / 活跃 ${this.readNumber(summary, "activeAssetCount")}`,
            `持有关系：逻辑持有 ${this.readNumber(summary, "retainedAssetCount")} / 空闲 ${this.readNumber(summary, "idleAssetCount")} / 后端保留 ${this.readNumber(summary, "backendRetainedAssetCount")} / 空闲后端保留 ${backendRetainedIdleAssetKeys.length}`,
            `Bundle：总数 ${this.readNumber(summary, "bundleCount", bundleGraph.length)} / 已加载 ${this.readNumber(summary, "loadedBundleCount")} / 可卸载 ${this.readNumber(summary, "unloadableBundleCount")} / 卸载阻塞 ${unloadBlockedBundleNames.length}`,
            `作用域：${this.readNumber(summary, "scopeCount", scopeInfos.length)} 个 scope，用于定位 UI、实体、流程或业务系统仍持有哪些资源。`
        ];
        if (unloadBlockedBundleNames.length > 0) {
            lines.push("", "卸载阻塞 Bundle");
            lines.push(...unloadBlockedBundleNames.slice(0, 8).map((bundleName) => `- ${bundleName}`));
        }
        if (backendRetainedIdleAssetKeys.length > 0) {
            lines.push("", "逻辑空闲但底层仍保留");
            lines.push(...backendRetainedIdleAssetKeys.slice(0, 8).map((assetKey) => `- ${assetKey}`));
        }
        if (assetGraph.length > 0) {
            lines.push("", "资源明细 Top");
            lines.push(...assetGraph
                .slice()
                .sort((left, right) => this.readNumber(right, "refCount") - this.readNumber(left, "refCount"))
                .slice(0, 10)
                .map((asset) => {
                const ownerCount = this.readTextArray(asset, "ownerScopeIds").length;
                const parentCount = this.readTextArray(asset, "parentAssetKeys").length;
                return `- ${this.readText(asset, "assetKey")}  bundle=${this.readText(asset, "bundleName")}  state=${this.readText(asset, "state")}  ref=${this.readNumber(asset, "refCount")}  owners=${ownerCount}  deps=${parentCount}  backend=${this.formatBoolean(asset.isBackendRetained)}`;
            }));
        }
        if (scopeInfos.length > 0) {
            lines.push("", "作用域 Top");
            lines.push(...scopeInfos
                .slice()
                .sort((left, right) => this.readTextArray(right, "assetKeys").length - this.readTextArray(left, "assetKeys").length)
                .slice(0, 8)
                .map((scope) => `- ${this.readText(scope, "name", this.readText(scope, "id"))}  id=${this.readText(scope, "id")}  assets=${this.readTextArray(scope, "assetKeys").length}  disposed=${this.formatBoolean(scope.isDisposed)}`));
        }
        lines.push("", "排查建议：先看阻塞 Bundle 和空闲后端保留；再按作用域反查是谁仍持有资源。");
        return lines;
    }
    summarizeUIInspectorData(record) {
        const groups = this.readRecordArray(record, "groups");
        const controls = this.readRecordArray(record, "loadedUICtrls");
        const loadingIds = this.readTextArray(record, "loadingUIIds");
        const releaseIds = this.readTextArray(record, "releaseOnLoadUIIds");
        const lines = [
            `UI 状态：分组 ${this.readNumber(record, "uiGroupCount", groups.length)} / 已加载 ${this.readNumber(record, "loadedUICtrlCount", controls.length)} / 加载中 ${this.readNumber(record, "loadingUICtrlCount", loadingIds.length)} / 待加载后关闭 ${this.readNumber(record, "releaseOnLoadUICtrlCount", releaseIds.length)}`,
            `Freeze 后端：${this.formatBoolean(record.freezeBackendReady)}，用于被遮挡 UI 的重特效暂停与恢复。`
        ];
        if (groups.length > 0) {
            lines.push("", "分组栈");
            lines.push(...groups
                .slice()
                .sort((left, right) => this.readNumber(left, "depth") - this.readNumber(right, "depth"))
                .slice(0, 10)
                .map((group) => `- ${this.readText(group, "name")}  depth=${this.readNumber(group, "depth")}  count=${this.readNumber(group, "uiCtrlCount")}  pause=${this.formatBoolean(group.pause)}  top=${this.readText(group, "currentAssetName", "-")}`));
        }
        if (controls.length > 0) {
            lines.push("", "已加载 UI");
            lines.push(...controls
                .slice()
                .sort((left, right) => this.readNumber(left, "depthInGroup") - this.readNumber(right, "depthInGroup"))
                .slice(0, 12)
                .map((ctrl) => {
                const flags = [
                    this.readBoolean(ctrl, "covered") ? "covered" : "visible",
                    this.readBoolean(ctrl, "paused") ? "paused" : "active",
                    this.readBoolean(ctrl, "coveredByModal") ? "modal" : "",
                    this.readBoolean(ctrl, "heavyEffectsSuspended") ? "fx-paused" : ""
                ].filter(Boolean).join(",");
                return `- #${this.readNumber(ctrl, "uiId")} ${this.readText(ctrl, "assetName")}  group=${this.readText(ctrl, "groupName")}  depth=${this.readNumber(ctrl, "depthInGroup")}  ${flags}`;
            }));
        }
        if (loadingIds.length > 0) {
            lines.push("", `加载中 UI：${loadingIds.slice(0, 12).join(", ")}`);
        }
        if (releaseIds.length > 0) {
            lines.push(`待加载后关闭 UI：${releaseIds.slice(0, 12).join(", ")}`);
        }
        lines.push("", "排查建议：确认顶层组、modal 覆盖、freeze 状态是否与预期一致；异常留存通常从 loadedUICtrls 和 releaseOnLoadUIIds 开始看。");
        return lines;
    }
    summarizeEntityInspectorData(record) {
        const groups = this.readRecordArray(record, "groups");
        const entities = this.readRecordArray(record, "entities");
        const loadingIds = this.readTextArray(record, "loadingEntityIds");
        const releaseIds = this.readTextArray(record, "releaseOnLoadEntityIds");
        const lines = [
            `实体状态：分组 ${this.readNumber(record, "entityGroupCount", groups.length)} / 已加载 ${this.readNumber(record, "entityCount", entities.length)} / 加载中 ${this.readNumber(record, "loadingEntityCount", loadingIds.length)} / 待加载后隐藏 ${this.readNumber(record, "releaseOnLoadEntityCount", releaseIds.length)}`
        ];
        if (groups.length > 0) {
            lines.push("", "实体分组");
            lines.push(...groups.slice(0, 10).map((group) => `- ${this.readText(group, "name")}  entities=${this.readNumber(group, "entityCount")}  pool=${this.readNumber(group, "instanceCapacity")}  expire=${this.readNumber(group, "instanceExpireTime")}s  priority=${this.readNumber(group, "instancePriority")}`));
        }
        if (entities.length > 0) {
            lines.push("", "已加载实体");
            lines.push(...entities.slice(0, 12).map((entity) => {
                const children = this.readTextArray(entity, "childEntityIds");
                return `- #${this.readNumber(entity, "entityId")} ${this.readText(entity, "assetName")}  group=${this.readText(entity, "groupName")}  status=${this.readText(entity, "status")}  parent=${this.readText(entity, "parentEntityId", "-")}  children=${children.length}`;
            }));
        }
        if (loadingIds.length > 0) {
            lines.push("", `加载中实体：${loadingIds.slice(0, 12).join(", ")}`);
        }
        if (releaseIds.length > 0) {
            lines.push(`待加载后隐藏实体：${releaseIds.slice(0, 12).join(", ")}`);
        }
        lines.push("", "排查建议：实体泄漏优先检查分组容量、父子关系和 releaseOnLoadEntityIds。");
        return lines;
    }
    summarizeProcedureInspectorData(record) {
        const procedures = this.readRecordArray(record, "procedures");
        const lines = [
            `流程状态：initialized=${this.formatBoolean(record.initialized)} / running=${this.formatBoolean(record.running)} / count=${this.readNumber(record, "procedureCount", procedures.length)}`,
            `当前流程：${this.readText(record, "currentProcedureName", "-")} / 停留 ${this.formatSeconds(this.readNumber(record, "currentProcedureStayTime"))}`
        ];
        if (procedures.length > 0) {
            lines.push("", "流程列表");
            lines.push(...procedures.slice(0, 12).map((procedure) => `- ${this.readBoolean(procedure, "current") ? "*" : " "} ${this.readText(procedure, "name")}`));
        }
        lines.push("", "排查建议：卡流程时先确认 running/currentProcedureName，再查时间线里的 procedure 事件。");
        return lines;
    }
    summarizeNetworkInspectorData(record) {
        const channels = this.readRecordArray(record, "channels");
        const reconnects = this.readRecordArray(record, "pendingReconnects");
        const lines = [
            `网络状态：通道 ${this.readNumber(record, "channelCount", channels.length)} / 待重连 ${this.readNumber(record, "pendingReconnectCount", reconnects.length)} / 自动重连 ${this.formatBoolean(record.reconnectPolicyEnabled)}`
        ];
        if (channels.length > 0) {
            lines.push("", "通道明细");
            lines.push(...channels.slice(0, 12).map((channel) => {
                const reconnect = this.asRecord(channel.pendingReconnect);
                const reconnectText = reconnect
                    ? `reconnect#${this.readNumber(reconnect, "attempt")} ${this.readNumber(reconnect, "remainingDelaySeconds").toFixed(1)}s`
                    : "reconnect=-";
                const errorText = channel.lastErrorCode == null ? "" : ` error=${this.readText(channel, "lastErrorCode")} ${this.readText(channel, "lastErrorMessage", "")}`;
                return `- #${this.readNumber(channel, "channelId")} state=${this.readText(channel, "state")} active=${this.formatBoolean(channel.active)} connected=${this.formatBoolean(channel.isConnected)} connecting=${this.formatBoolean(channel.isConnecting)} send=${this.readNumber(channel, "sendMsgCount")} recv=${this.readNumber(channel, "receiveMsgCount")} pending=${this.readNumber(channel, "pendingSendMsgCount")} hbMiss=${this.readNumber(channel, "missedHeartBeatCount")} ${reconnectText}${errorText}`;
            }));
        }
        if (reconnects.length > 0) {
            lines.push("", "待重连队列");
            lines.push(...reconnects.slice(0, 8).map((reconnect) => `- channel=${this.readNumber(reconnect, "channelId")} attempt=${this.readNumber(reconnect, "attempt")} generation=${this.readNumber(reconnect, "generation")} delay=${this.readNumber(reconnect, "remainingDelaySeconds").toFixed(1)}s connecting=${this.formatBoolean(reconnect.isConnecting)}`));
        }
        lines.push("", "排查建议：活跃但未连接且没有 pendingReconnect 的通道，应优先检查业务断线处理和重连策略。");
        return lines;
    }
    summarizeObjectPoolInspectorData(record) {
        const pools = this.readRecordArray(record, "pools");
        const lines = [
            `对象池状态：池 ${this.readNumber(record, "poolCount", pools.length)} / 对象 ${this.readNumber(record, "objectCount")} / 可释放 ${this.readNumber(record, "canReleaseObjectCount")}`
        ];
        if (pools.length > 0) {
            lines.push("", "池明细 Top");
            lines.push(...pools
                .slice()
                .sort((left, right) => this.readNumber(right, "count") - this.readNumber(left, "count"))
                .slice(0, 12)
                .map((pool) => {
                const capacity = this.readNumber(pool, "capacity");
                const count = this.readNumber(pool, "count");
                const pressure = capacity > 0 ? `${Math.round((count / capacity) * 100)}%` : "unlimited";
                return `- ${this.readText(pool, "fullName", this.readText(pool, "name"))}  type=${this.readText(pool, "objectTypeName")}  count=${count}  releasable=${this.readNumber(pool, "canReleaseCount")}  capacity=${capacity}  pressure=${pressure}  multi=${this.formatBoolean(pool.allowMultiSpawn)}`;
            }));
        }
        lines.push("", "排查建议：count 长期上涨但 canRelease 低，通常是业务持有未还；超过 capacity 则检查释放策略和池容量。");
        return lines;
    }
    summarizeGenericInspectorData(record) {
        const lines = [];
        const primitiveEntries = Object.entries(record)
            .filter(([, value]) => value == null || typeof value === "string" || typeof value === "number" || typeof value === "boolean")
            .slice(0, 10);
        if (primitiveEntries.length > 0) {
            lines.push(...primitiveEntries.map(([key, value]) => `- ${key}: ${String(value)}`));
        }
        const arrayEntries = Object.entries(record)
            .filter(([, value]) => Array.isArray(value))
            .slice(0, 8);
        for (const [key, values] of arrayEntries) {
            lines.push("", `${key} (${values.length})`);
            lines.push(...values.slice(0, 6).map((value, index) => `- ${index + 1}. ${this.summarizeInspectorArrayItem(value)}`));
        }
        if (lines.length === 0) {
            lines.push(this.truncateText(this.stringifyCompact(record), 320));
        }
        return lines;
    }
    summarizeInspectorArrayItem(value) {
        const record = this.asRecord(value);
        if (!record) {
            return this.truncateText(this.stringifyCompact(value), 160);
        }
        const preferredKeys = ["id", "name", "fullName", "assetName", "assetKey", "bundleName", "uiId", "entityId", "channelId", "state", "status", "count", "refCount", "priority"];
        const parts = [];
        for (const key of preferredKeys) {
            const entryValue = record[key];
            if (entryValue == null || (typeof entryValue !== "string" && typeof entryValue !== "number" && typeof entryValue !== "boolean")) {
                continue;
            }
            parts.push(`${key}=${String(entryValue)}`);
            if (parts.length >= 5) {
                break;
            }
        }
        return parts.length > 0 ? parts.join(", ") : this.truncateText(this.stringifyCompact(record), 160);
    }
    readRecordArray(record, key) {
        const value = record[key];
        return Array.isArray(value)
            ? value.map((item) => this.asRecord(item)).filter((item) => item != null)
            : [];
    }
    readTextArray(record, key) {
        const value = record[key];
        return Array.isArray(value)
            ? value.map((item) => String(item))
            : [];
    }
    readNumber(record, key, fallback = 0) {
        const value = record[key];
        return typeof value === "number" && Number.isFinite(value) ? value : fallback;
    }
    readText(record, key, fallback = "-") {
        const value = record[key];
        return value == null ? fallback : String(value);
    }
    readBoolean(record, key) {
        return record[key] === true;
    }
    formatBoolean(value) {
        if (value === true) {
            return "是";
        }
        if (value === false) {
            return "否";
        }
        return "-";
    }
    formatSeconds(value) {
        return `${Number.isFinite(value) ? value.toFixed(2) : "0.00"}s`;
    }
    buildDiagnosticBundleSummaryLines(input) {
        const snapshot = input.inspector.snapshot;
        const render = snapshot.render;
        const memory = snapshot.memory;
        const environment = input.environment;
        const environmentParts = [
            environment.engine,
            environment.engineVersion,
            environment.runtime,
            environment.platform,
            environment.os
        ].filter((item) => item != null && String(item).length > 0);
        const lines = [
            `Bundle: ${input.bundleId}`,
            `Severity: ${input.inspector.severity} / alerts ${input.inspector.alertCount} / issues ${input.inspector.issueCount}`,
            `Profiler: sequence ${snapshot.sequence} / uptime ${this.formatDuration(snapshot.uptimeMs)} / panels ${input.inspector.panelCount}`,
            `Environment: ${environmentParts.length > 0 ? environmentParts.join(" / ") : "-"}`,
            `Render: source=${render.source} / supported=${String(render.supported)} / DC ${this.formatCount(render.drawCalls ?? 0)} / Tri ${this.formatCount(render.triangles ?? 0)} / Vtx ${this.formatCount(render.vertices ?? 0)}`,
            `Memory: used ${this.formatBytes(memory.usedMemoryBytes)} / total ${this.formatBytes(memory.totalMemoryBytes)} / GPU ${this.formatBytes(memory.gpuMemoryBytes)} / texture ${this.formatBytes(memory.textureMemoryBytes)} / buffer ${this.formatBytes(memory.bufferMemoryBytes)}`,
            `Logs: total ${snapshot.logSummary.totalCount} / warn ${snapshot.logSummary.warnCount} / error ${snapshot.logSummary.errorCount}`,
            `Resources: total ${snapshot.resourceSummary.totalCount} / CPU ${this.formatBytes(snapshot.resourceSummary.totalSizeBytes)} / GPU ${this.formatBytes(snapshot.resourceSummary.totalGpuMemoryBytes)}`,
            `Profiler Self: snapshot ${snapshot.self.lastSnapshotCaptureMs.toFixed(3)}ms / avg ${snapshot.self.averageSnapshotCaptureMs.toFixed(3)}ms / throttled ${snapshot.self.frameSamplesThrottled}`,
            `Controls: monitor=${String(input.controls.settings.monitor.enabled)} / remote=${String(input.controls.settings.monitor.remoteUploadEnabled)} / sampling=${input.controls.settings.monitor.samplingIntervalMs}ms`,
            `Report lines: ${input.report.summaryLines.length}`
        ];
        if (environment.notes?.length) {
            lines.push("", "Environment Notes:", ...environment.notes.map((note) => `- ${note}`));
        }
        return lines;
    }
    normalizeOptionalText(value) {
        const normalized = value?.trim();
        return normalized ? normalized : undefined;
    }
    normalizeTags(tags) {
        if (!tags) {
            return [];
        }
        return [...new Set(tags.map((tag) => tag.trim()).filter((tag) => tag.length > 0))];
    }
    cloneMetadata(metadata) {
        if (!metadata) {
            return {};
        }
        const result = {};
        for (const [key, value] of Object.entries(metadata)) {
            if (!key) {
                continue;
            }
            if (value == null || typeof value === "string" || typeof value === "boolean") {
                result[key] = value;
                continue;
            }
            if (typeof value === "number" && Number.isFinite(value)) {
                result[key] = value;
            }
        }
        return result;
    }
    evaluateHighValueRule(input) {
        if (input.value == null || !Number.isFinite(input.value)) {
            return this.createRuleResult({
                detail: input.detail,
                id: input.id,
                label: input.label,
                message: `${input.label} is not available in the current snapshot.`,
                scope: input.scope,
                severity: "ok",
                trend: input.trend,
                unit: input.unit,
                value: null
            });
        }
        if (input.errorThreshold != null && input.value >= input.errorThreshold) {
            return this.createRuleResult({
                detail: input.detail,
                id: input.id,
                label: input.label,
                message: input.errorMessage ?? input.warningMessage,
                scope: input.scope,
                severity: "error",
                threshold: input.errorThreshold,
                trend: input.trend,
                unit: input.unit,
                value: input.value
            });
        }
        if (input.value >= input.warnThreshold) {
            return this.createRuleResult({
                detail: input.detail,
                id: input.id,
                label: input.label,
                message: input.warningMessage,
                scope: input.scope,
                severity: "warning",
                threshold: input.warnThreshold,
                trend: input.trend,
                unit: input.unit,
                value: input.value
            });
        }
        return this.createRuleResult({
            detail: input.detail,
            id: input.id,
            label: input.label,
            message: input.message,
            scope: input.scope,
            severity: "ok",
            threshold: input.warnThreshold,
            trend: input.trend,
            unit: input.unit,
            value: input.value
        });
    }
    evaluateLowValueRule(input) {
        if (input.value == null || !Number.isFinite(input.value) || input.value <= 0) {
            return this.createRuleResult({
                detail: input.detail,
                id: input.id,
                label: input.label,
                message: `${input.label} is not available in the current snapshot.`,
                scope: input.scope,
                severity: "ok",
                trend: input.trend,
                unit: input.unit,
                value: input.value ?? null
            });
        }
        if (input.errorThreshold != null && input.value <= input.errorThreshold) {
            return this.createRuleResult({
                detail: input.detail,
                id: input.id,
                label: input.label,
                message: input.errorMessage ?? input.warningMessage,
                scope: input.scope,
                severity: "error",
                threshold: input.errorThreshold,
                trend: input.trend,
                unit: input.unit,
                value: input.value
            });
        }
        if (input.value <= input.warnThreshold) {
            return this.createRuleResult({
                detail: input.detail,
                id: input.id,
                label: input.label,
                message: input.warningMessage,
                scope: input.scope,
                severity: "warning",
                threshold: input.warnThreshold,
                trend: input.trend,
                unit: input.unit,
                value: input.value
            });
        }
        return this.createRuleResult({
            detail: input.detail,
            id: input.id,
            label: input.label,
            message: input.message,
            scope: input.scope,
            severity: "ok",
            threshold: input.warnThreshold,
            trend: input.trend,
            unit: input.unit,
            value: input.value
        });
    }
    createRuleResult(input) {
        return { ...input };
    }
    countSectionIssues(snapshot, sectionId) {
        return this.countDiagnosticsSectionIssues(snapshot.diagnostics, sectionId);
    }
    countDiagnosticsSectionIssues(diagnostics, sectionId) {
        const section = this.findDiagnosticsSectionById(diagnostics, sectionId);
        return section?.issues?.filter((issue) => issue.severity !== "info").length ?? 0;
    }
    resolveRuleGrowth(key, currentValue) {
        if (currentValue == null || !Number.isFinite(currentValue)) {
            return 0;
        }
        const previousValue = this._ruleTrendValues.get(key);
        this._ruleTrendValues.set(key, currentValue);
        return previousValue == null ? 0 : Math.max(0, currentValue - previousValue);
    }
    resolveTrendEvidence(selector, unit) {
        const values = this._trendSamples
            .map((sample) => ({
            timestamp: sample.timestamp,
            value: selector(sample)
        }))
            .filter((sample) => sample.value != null && Number.isFinite(sample.value));
        if (values.length < MIN_TREND_SAMPLES_FOR_SUSTAINED_RULE) {
            return null;
        }
        const baseline = values[0];
        const current = values[values.length - 1];
        const windowMs = Math.max(0, current.timestamp - baseline.timestamp);
        if (windowMs < this._settings.monitor.minSustainedTrendWindowMs) {
            return null;
        }
        return {
            baseline: baseline.value,
            current: current.value,
            delta: Math.max(0, current.value - baseline.value),
            sampleCount: values.length,
            unit,
            windowMs
        };
    }
    getSustainedTrendWarmupDetail() {
        return `Need at least ${MIN_TREND_SAMPLES_FOR_SUSTAINED_RULE} samples and ${this.formatDuration(this._settings.monitor.minSustainedTrendWindowMs)} trend window before sustained-growth rules become active.`;
    }
    formatRuleTrendEvidence(trend) {
        const baselineText = this.formatInspectorValue(trend.baseline, trend.unit);
        const currentText = this.formatInspectorValue(trend.current, trend.unit);
        const deltaText = this.formatInspectorValue(trend.delta, trend.unit);
        return `${baselineText} -> ${currentText} (delta ${deltaText}, ${trend.sampleCount} samples / ${this.formatDuration(trend.windowMs)})`;
    }
    readSectionNumber(snapshot, sectionId, names) {
        return this.readDiagnosticsSectionNumber(snapshot.diagnostics, sectionId, names);
    }
    readDiagnosticsSectionNumber(diagnostics, sectionId, names) {
        const section = this.findDiagnosticsSectionById(diagnostics, sectionId);
        if (!section) {
            return null;
        }
        const normalizedNames = new Set(names.map((name) => this.normalizeMetricName(name)));
        for (const metric of section.metrics ?? []) {
            const metricNames = [metric.name, metric.label ?? ""].map((name) => this.normalizeMetricName(name));
            if (metricNames.some((name) => normalizedNames.has(name))) {
                const value = this.toFiniteNumber(metric.value);
                if (value != null) {
                    return value;
                }
            }
        }
        return this.readNumberFromData(section.data, normalizedNames, 0);
    }
    findDiagnosticsSection(snapshot, sectionId) {
        return this.findDiagnosticsSectionById(snapshot.diagnostics, sectionId);
    }
    findDiagnosticsSectionById(diagnostics, sectionId) {
        return diagnostics?.sections.find((section) => section.id === sectionId) ?? null;
    }
    readNumberFromData(value, normalizedNames, depth) {
        if (depth > 3) {
            return null;
        }
        const record = this.asRecord(value);
        if (!record) {
            return null;
        }
        for (const [key, entryValue] of Object.entries(record)) {
            if (!normalizedNames.has(this.normalizeMetricName(key))) {
                continue;
            }
            const numberValue = this.toFiniteNumber(entryValue);
            if (numberValue != null) {
                return numberValue;
            }
        }
        for (const entryValue of Object.values(record)) {
            if (Array.isArray(entryValue)) {
                continue;
            }
            const nestedValue = this.readNumberFromData(entryValue, normalizedNames, depth + 1);
            if (nestedValue != null) {
                return nestedValue;
            }
        }
        return null;
    }
    normalizeMetricName(value) {
        return value.toLowerCase().replace(/[^a-z0-9]/g, "");
    }
    toFiniteNumber(value) {
        if (typeof value === "number" && Number.isFinite(value)) {
            return value;
        }
        if (typeof value === "string" && value.trim() !== "") {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : null;
        }
        return null;
    }
    resolveInspectorSeverity(current, panels) {
        let severity = current;
        for (const panel of panels) {
            severity = this.mergeSeverity(severity, panel.severity);
        }
        return severity;
    }
    resolveInspectorSeverityFromAlerts(alerts) {
        return alerts.reduce((severity, alert) => this.mergeSeverity(severity, alert.severity), "ok");
    }
    resolveIssueSeverity(issues) {
        return issues.reduce((severity, issue) => {
            if (issue.severity === "error") {
                return "error";
            }
            if (issue.severity === "warning") {
                return this.mergeSeverity(severity, "warning");
            }
            return severity;
        }, "ok");
    }
    compareSeverityRank(left, right) {
        return this.getSeverityRank(left) - this.getSeverityRank(right);
    }
    getSeverityRank(severity) {
        switch (severity) {
            case "error":
                return 2;
            case "warning":
                return 1;
            default:
                return 0;
        }
    }
    mergeSeverity(left, right) {
        if (left === "error" || right === "error") {
            return "error";
        }
        if (left === "warning" || right === "warning") {
            return "warning";
        }
        return "ok";
    }
    formatInspectorValue(value, unit) {
        if (typeof value === "number") {
            if (unit === "bytes") {
                return this.formatBytes(value);
            }
            if (unit === "ratio") {
                return `${(value * 100).toFixed(1)}%`;
            }
            const formatted = Math.abs(value) >= 100 ? value.toFixed(0) : value.toFixed(2).replace(/\.?0+$/, "");
            return unit ? `${formatted}${unit}` : formatted;
        }
        if (typeof value === "boolean") {
            return value ? "true" : "false";
        }
        return value == null ? "-" : value;
    }
    asRecord(value) {
        return value != null && typeof value === "object" && !Array.isArray(value)
            ? value
            : null;
    }
    stringifyCompact(value) {
        try {
            return JSON.stringify(value);
        }
        catch (error) {
            return error instanceof Error ? error.message : String(error);
        }
    }
    truncateText(text, maxLength) {
        return text.length <= maxLength ? text : `${text.slice(0, Math.max(0, maxLength - 1))}…`;
    }
    buildReportSummaryLines(snapshot, options) {
        const maxLogLines = this.resolvePositiveInteger(options?.maxLogLines, 12);
        const maxResourceLines = this.resolvePositiveInteger(options?.maxResourceLines, 8);
        const maxTimelineCategoryLines = this.resolvePositiveInteger(options?.maxTimelineCategoryLines, 8);
        const lines = [
            `Health: ${snapshot.health.severity} (warnings=${snapshot.health.warningCount}, errors=${snapshot.health.errorCount})`,
            `Uptime: ${this.formatDuration(snapshot.uptimeMs)} | Snapshot: #${snapshot.sequence}`,
            `Frame: FPS ${snapshot.frame.currentFps.toFixed(0)} / AVG ${snapshot.frame.averageFps.toFixed(0)} / ${snapshot.frame.currentFrameMs.toFixed(1)}ms`,
            `Render: DC ${this.formatCount(snapshot.render.drawCalls ?? 0)} / Tri ${this.formatCount(snapshot.render.triangles ?? 0)} / Vtx ${this.formatCount(snapshot.render.vertices ?? 0)}`,
            `Memory: ${this.formatMemoryReportLine(snapshot.memory)}`,
            `Logs: total=${snapshot.logSummary.totalCount}, warn=${snapshot.logSummary.warnCount}, error=${snapshot.logSummary.errorCount}`,
            `Timeline: total=${snapshot.timelineSummary.totalCount}, warn=${snapshot.timelineSummary.warningCount}, error=${snapshot.timelineSummary.errorCount}`,
            `Resources: total=${snapshot.resourceSummary.totalCount}, CPU=${this.formatBytes(snapshot.resourceSummary.totalSizeBytes)}, GPU=${this.formatBytes(snapshot.resourceSummary.totalGpuMemoryBytes)}`,
            `Profiler Self: snapshot ${snapshot.self.lastSnapshotCaptureMs.toFixed(3)}ms / avg ${snapshot.self.averageSnapshotCaptureMs.toFixed(3)}ms / max ${snapshot.self.maxSnapshotCaptureMs.toFixed(3)}ms / throttled ${snapshot.self.frameSamplesThrottled}`
        ];
        if (snapshot.health.alerts.length > 0) {
            lines.push("", "Alerts:");
            for (const alert of snapshot.health.alerts) {
                lines.push(`- [${alert.severity}] ${alert.source}: ${alert.message}`);
            }
        }
        if (snapshot.timelineSummary.categories.length > 0) {
            lines.push("", "Timeline Categories:");
            for (const category of snapshot.timelineSummary.categories.slice(0, maxTimelineCategoryLines)) {
                lines.push(`- ${category.category}: ${category.count} (W${category.warningCount}/E${category.errorCount})`);
            }
        }
        if (snapshot.resourceSummary.byKind.length > 0) {
            lines.push("", "Resource By Kind:");
            for (const group of snapshot.resourceSummary.byKind.slice(0, maxResourceLines)) {
                lines.push(`- ${group.key}: ${group.count}, CPU ${this.formatBytes(group.sizeBytes)}, GPU ${this.formatBytes(group.gpuMemoryBytes)}`);
            }
        }
        if (snapshot.resources.length > 0) {
            lines.push("", "Resource Records:");
            for (const resource of snapshot.resources.slice(0, maxResourceLines)) {
                lines.push(`- ${resource.id}: ${resource.kind} ${resource.key}, CPU ${this.formatBytes(resource.sizeBytes)}, GPU ${this.formatBytes(resource.gpuMemoryBytes)}`);
            }
        }
        if (snapshot.logs.length > 0) {
            lines.push("", "Recent Logs:");
            for (const entry of snapshot.logs.slice(-maxLogLines)) {
                lines.push(`- ${new Date(entry.timestamp).toISOString()} [${entry.level}] ${entry.text}`);
            }
        }
        if (snapshot.memory.notes && snapshot.memory.notes.length > 0) {
            lines.push("", "Memory Notes:", ...snapshot.memory.notes.map((note) => `- ${note}`));
        }
        return lines;
    }
    formatMemoryReportLine(memory) {
        const parts = [
            `Used ${this.formatBytes(memory.usedMemoryBytes)}`,
            `Total ${this.formatBytes(memory.totalMemoryBytes)}`,
            `JS ${this.formatBytes(memory.usedJSHeapSize ?? memory.heapUsed)}`,
            `GPU ${this.formatBytes(memory.gpuMemoryBytes)}`,
            `Texture ${this.formatBytes(memory.textureMemoryBytes)}`,
            `Buffer ${this.formatBytes(memory.bufferMemoryBytes)}`
        ];
        return `${parts.join(" / ")} / source=${memory.source}`;
    }
    addResourceGroupSummary(target, key, sizeBytes, gpuMemoryBytes) {
        const current = target.get(key) ?? {
            count: 0,
            gpuMemoryBytes: 0,
            sizeBytes: 0
        };
        target.set(key, {
            count: current.count + 1,
            gpuMemoryBytes: current.gpuMemoryBytes + gpuMemoryBytes,
            key,
            sizeBytes: current.sizeBytes + sizeBytes
        });
    }
    timelineEventMatchesSearch(event, searchText) {
        const fields = [
            event.category,
            event.name,
            event.source,
            event.severity,
            event.ownerType,
            event.ownerId,
            event.correlationId,
            ...(event.tags ?? [])
        ];
        return fields.some((field) => field?.toLowerCase().includes(searchText));
    }
    resourceAttributionMatchesSearch(attribution, searchText) {
        const fields = [
            attribution.id,
            attribution.kind,
            attribution.key,
            attribution.source,
            attribution.ownerType,
            attribution.ownerId,
            attribution.ownerName,
            ...(attribution.dependencies ?? []),
            ...(attribution.tags ?? [])
        ];
        return fields.some((field) => field?.toLowerCase().includes(searchText));
    }
    recordTrendSample(capturedAt, memory, render, runtime) {
        const usedMemoryBytes = memory.usedMemoryBytes ?? memory.usedJSHeapSize ?? memory.heapUsed ?? memory.rss;
        const jsMemoryBytes = memory.usedJSHeapSize ?? memory.heapUsed ?? usedMemoryBytes;
        const gpuMemoryBytes = memory.gpuMemoryBytes ?? (render.supported ? this.resolveGpuMemoryBytes(render) : undefined);
        this._trendSamples.push({
            activeEntityCount: runtime.activeEntityCount ?? undefined,
            activeObjectPoolCount: runtime.activeObjectPoolCount ?? undefined,
            activeUiCount: runtime.activeUiCount ?? undefined,
            bufferMemoryBytes: memory.bufferMemoryBytes ?? render.bufferMemoryBytes,
            diagnosticsIssueCount: runtime.diagnosticsIssueCount,
            errorLogCount: runtime.errorLogCount,
            gpuMemoryBytes,
            jsMemoryBytes,
            networkIssueCount: runtime.networkIssueCount,
            resourceCount: runtime.resourceCount,
            resourceGpuMemoryBytes: runtime.resourceGpuMemoryBytes,
            resourceSizeBytes: runtime.resourceSizeBytes,
            textureMemoryBytes: memory.textureMemoryBytes ?? render.textureMemoryBytes,
            timestamp: capturedAt,
            usedMemoryBytes,
            warnLogCount: runtime.warnLogCount
        });
        this.trimTrendSamples();
    }
    buildHealthSummary(frame, render, memory, logSummary, self) {
        const thresholds = this._settings.healthThresholds;
        const alerts = [];
        if (frame.averageFps > 0 && frame.averageFps < thresholds.errorAverageFps) {
            alerts.push({
                severity: "error",
                source: "FPS",
                message: `Average FPS ${frame.averageFps.toFixed(0)} is below ${thresholds.errorAverageFps}.`
            });
        }
        else if (frame.averageFps > 0 && frame.averageFps < thresholds.warnAverageFps) {
            alerts.push({
                severity: "warning",
                source: "FPS",
                message: `Average FPS ${frame.averageFps.toFixed(0)} is below ${thresholds.warnAverageFps}.`
            });
        }
        if (frame.slowFrameRatio >= thresholds.errorSlowFrameRatio) {
            alerts.push({
                severity: "error",
                source: "Frame",
                message: `Slow frame ratio ${(frame.slowFrameRatio * 100).toFixed(0)}% exceeds ${(thresholds.errorSlowFrameRatio * 100).toFixed(0)}%.`
            });
        }
        else if (frame.slowFrameRatio >= thresholds.warnSlowFrameRatio) {
            alerts.push({
                severity: "warning",
                source: "Frame",
                message: `Slow frame ratio ${(frame.slowFrameRatio * 100).toFixed(0)}% exceeds ${(thresholds.warnSlowFrameRatio * 100).toFixed(0)}%.`
            });
        }
        if (render.supported || memory.gpuMemoryBytes != null) {
            const drawCalls = render.drawCalls ?? 0;
            const triangles = render.triangles ?? 0;
            const gpuMemoryBytes = memory.gpuMemoryBytes ?? this.resolveGpuMemoryBytes(render);
            if (drawCalls >= thresholds.warnDrawCalls) {
                alerts.push({
                    severity: "warning",
                    source: "Render",
                    message: `DrawCall ${this.formatCount(drawCalls)} exceeds ${this.formatCount(thresholds.warnDrawCalls)}.`
                });
            }
            if (triangles >= thresholds.warnTriangles) {
                alerts.push({
                    severity: "warning",
                    source: "Render",
                    message: `Triangles ${this.formatCount(triangles)} exceeds ${this.formatCount(thresholds.warnTriangles)}.`
                });
            }
            if (gpuMemoryBytes >= thresholds.errorGpuMemoryBytes) {
                alerts.push({
                    severity: "error",
                    source: "Memory",
                    message: `GPU memory ${this.formatBytes(gpuMemoryBytes)} exceeds ${this.formatBytes(thresholds.errorGpuMemoryBytes)}.`
                });
            }
            else if (gpuMemoryBytes >= thresholds.warnGpuMemoryBytes) {
                alerts.push({
                    severity: "warning",
                    source: "Memory",
                    message: `GPU memory ${this.formatBytes(gpuMemoryBytes)} exceeds ${this.formatBytes(thresholds.warnGpuMemoryBytes)}.`
                });
            }
        }
        const memoryGrowthBytes = this.resolveMemoryGrowthBytes();
        if (memoryGrowthBytes >= thresholds.errorMemoryGrowthBytes) {
            alerts.push({
                severity: "error",
                source: "MemoryTrend",
                message: `Recent memory trend increased by ${this.formatBytes(memoryGrowthBytes)}.`
            });
        }
        else if (memoryGrowthBytes >= thresholds.warnMemoryGrowthBytes) {
            alerts.push({
                severity: "warning",
                source: "MemoryTrend",
                message: `Recent memory trend increased by ${this.formatBytes(memoryGrowthBytes)}.`
            });
        }
        if (logSummary.errorCount > 0) {
            alerts.push({
                severity: "error",
                source: "Log",
                message: `${logSummary.errorCount} error logs captured.`
            });
        }
        else if (logSummary.warnCount > 0) {
            alerts.push({
                severity: "warning",
                source: "Log",
                message: `${logSummary.warnCount} warning logs captured.`
            });
        }
        const maxProfilerCaptureMs = Math.max(self.maxSnapshotCaptureMs, self.maxBundleBuildMs, self.maxBundleDispatchMs);
        if (maxProfilerCaptureMs >= DEFAULT_ERROR_PROFILER_CAPTURE_MS) {
            alerts.push({
                severity: "error",
                source: "Profiler",
                message: `Profiler self overhead ${maxProfilerCaptureMs.toFixed(1)}ms exceeds ${DEFAULT_ERROR_PROFILER_CAPTURE_MS}ms.`
            });
        }
        else if (maxProfilerCaptureMs >= DEFAULT_WARN_PROFILER_CAPTURE_MS) {
            alerts.push({
                severity: "warning",
                source: "Profiler",
                message: `Profiler self overhead ${maxProfilerCaptureMs.toFixed(1)}ms exceeds ${DEFAULT_WARN_PROFILER_CAPTURE_MS}ms.`
            });
        }
        const errorCount = alerts.filter((alert) => alert.severity === "error").length;
        const warningCount = alerts.filter((alert) => alert.severity === "warning").length;
        return {
            alerts,
            errorCount,
            severity: errorCount > 0 ? "error" : warningCount > 0 ? "warning" : "ok",
            warningCount
        };
    }
    resolveGpuMemoryBytes(render) {
        return (render.textureMemoryBytes ?? 0) + (render.bufferMemoryBytes ?? 0);
    }
    resolveMemoryGrowthBytes() {
        return this.resolveTrendEvidence((sample) => this.sumOptionalNumbers(sample.jsMemoryBytes, sample.gpuMemoryBytes) ?? sample.usedMemoryBytes ?? null, "bytes")?.delta ?? 0;
    }
    formatBytes(value) {
        if (value == null || !Number.isFinite(value)) {
            return "-";
        }
        if (value >= 1024 * 1024) {
            return `${(value / 1024 / 1024).toFixed(1)} MB`;
        }
        if (value >= 1024) {
            return `${(value / 1024).toFixed(1)} KB`;
        }
        return `${Math.round(value)} B`;
    }
    formatCount(value) {
        if (value >= 1000000) {
            return `${(value / 1000000).toFixed(2)}m`;
        }
        if (value >= 1000) {
            return `${(value / 1000).toFixed(1)}k`;
        }
        return String(Math.round(value));
    }
    formatDuration(valueMs) {
        if (valueMs < 1000) {
            return `${Math.max(0, Math.round(valueMs))}ms`;
        }
        const totalSeconds = Math.max(0, Math.floor(valueMs / 1000));
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        if (minutes <= 0) {
            return `${seconds}s`;
        }
        return `${minutes}m ${seconds}s`;
    }
    trimFrameSamples() {
        const overflow = this._frameSamples.length - this._settings.maxFrameSamples;
        if (overflow > 0) {
            this._frameSamples.splice(0, overflow);
        }
    }
    trimTrendSamples() {
        const overflow = this._trendSamples.length - this._settings.maxTrendSamples;
        if (overflow > 0) {
            this._trendSamples.splice(0, overflow);
        }
    }
    trimLogs() {
        const overflow = this._logs.length - this._settings.maxLogEntries;
        if (overflow > 0) {
            this._logs.splice(0, overflow);
        }
    }
    trimTimelineEvents() {
        const overflow = this._timelineEvents.length - this._settings.maxTimelineEvents;
        if (overflow > 0) {
            this._timelineEvents.splice(0, overflow);
        }
    }
    trimResourceAttributions() {
        while (this._resourceAttributions.size > this._settings.maxResourceAttributions) {
            const firstKey = this._resourceAttributions.keys().next().value;
            if (firstKey == null) {
                return;
            }
            this._resourceAttributions.delete(firstKey);
        }
    }
    cloneTimelineEvent(event) {
        return {
            ...event,
            data: event.data ? { ...event.data } : undefined,
            tags: event.tags ? [...event.tags] : undefined
        };
    }
    cloneResourceAttribution(attribution) {
        return {
            ...attribution,
            data: attribution.data ? { ...attribution.data } : undefined,
            dependencies: attribution.dependencies ? [...attribution.dependencies] : undefined,
            tags: attribution.tags ? [...attribution.tags] : undefined
        };
    }
    resolveTimestamp(value) {
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
            return Date.now();
        }
        return value;
    }
    resolveOptionalNonNegativeNumber(value) {
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
            return undefined;
        }
        return value;
    }
    sumOptionalNumbers(...values) {
        let total = 0;
        let hasValue = false;
        for (const value of values) {
            const normalized = this.resolveOptionalNonNegativeNumber(value);
            if (normalized == null) {
                continue;
            }
            total += normalized;
            hasValue = true;
        }
        return hasValue ? total : undefined;
    }
    resolvePositiveInteger(value, fallback) {
        if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
            return fallback;
        }
        return Math.max(1, Math.floor(value));
    }
    resolvePositiveNumber(value, fallback) {
        if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
            return fallback;
        }
        return value;
    }
    resolveNonNegativeNumber(value, fallback) {
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
            return fallback;
        }
        return value;
    }
    resolveHealthThresholds(value, fallback) {
        return {
            errorAverageFps: this.resolvePositiveNumber(value?.errorAverageFps, fallback.errorAverageFps),
            errorGpuMemoryBytes: this.resolvePositiveNumber(value?.errorGpuMemoryBytes, fallback.errorGpuMemoryBytes),
            errorMemoryGrowthBytes: this.resolvePositiveNumber(value?.errorMemoryGrowthBytes, fallback.errorMemoryGrowthBytes),
            errorSlowFrameRatio: this.resolvePositiveNumber(value?.errorSlowFrameRatio, fallback.errorSlowFrameRatio),
            warnAverageFps: this.resolvePositiveNumber(value?.warnAverageFps, fallback.warnAverageFps),
            warnDrawCalls: this.resolvePositiveNumber(value?.warnDrawCalls, fallback.warnDrawCalls),
            warnGpuMemoryBytes: this.resolvePositiveNumber(value?.warnGpuMemoryBytes, fallback.warnGpuMemoryBytes),
            warnMemoryGrowthBytes: this.resolvePositiveNumber(value?.warnMemoryGrowthBytes, fallback.warnMemoryGrowthBytes),
            warnSlowFrameRatio: this.resolvePositiveNumber(value?.warnSlowFrameRatio, fallback.warnSlowFrameRatio),
            warnTriangles: this.resolvePositiveNumber(value?.warnTriangles, fallback.warnTriangles)
        };
    }
    resolveMonitorSettings(value, fallback) {
        const hasBuildType = value ? Object.prototype.hasOwnProperty.call(value, "buildType") : false;
        return {
            allowInRelease: value?.allowInRelease ?? fallback.allowInRelease,
            buildType: hasBuildType ? this.normalizeOptionalText(value?.buildType) : fallback.buildType,
            captureLogPayloads: value?.captureLogPayloads ?? fallback.captureLogPayloads,
            enabled: value?.enabled ?? fallback.enabled,
            logRedactionPatterns: value?.logRedactionPatterns ? [...value.logRedactionPatterns] : [...fallback.logRedactionPatterns],
            maxLogLines: this.resolvePositiveInteger(value?.maxLogLines, fallback.maxLogLines),
            maxPanelLines: this.resolvePositiveInteger(value?.maxPanelLines, fallback.maxPanelLines),
            minSustainedTrendWindowMs: this.resolveNonNegativeNumber(value?.minSustainedTrendWindowMs, fallback.minSustainedTrendWindowMs),
            panelRefreshIntervalMs: this.resolvePositiveInteger(value?.panelRefreshIntervalMs, fallback.panelRefreshIntervalMs),
            redactLogText: value?.redactLogText ?? fallback.redactLogText,
            remoteUploadEnabled: value?.remoteUploadEnabled ?? fallback.remoteUploadEnabled,
            rules: this.resolveRuleThresholds(value?.rules, fallback.rules),
            samplingIntervalMs: this.resolvePositiveInteger(value?.samplingIntervalMs, fallback.samplingIntervalMs)
        };
    }
    resolveRuleThresholds(value, fallback) {
        return {
            errorActiveEntityGrowthCount: this.resolvePositiveInteger(value?.errorActiveEntityGrowthCount, fallback.errorActiveEntityGrowthCount),
            errorActiveObjectPoolGrowthCount: this.resolvePositiveInteger(value?.errorActiveObjectPoolGrowthCount, fallback.errorActiveObjectPoolGrowthCount),
            errorActiveUiGrowthCount: this.resolvePositiveInteger(value?.errorActiveUiGrowthCount, fallback.errorActiveUiGrowthCount),
            errorDiagnosticsIssueCount: this.resolvePositiveInteger(value?.errorDiagnosticsIssueCount, fallback.errorDiagnosticsIssueCount),
            errorLogCount: this.resolvePositiveInteger(value?.errorLogCount, fallback.errorLogCount),
            errorResourceCount: this.resolvePositiveInteger(value?.errorResourceCount, fallback.errorResourceCount),
            errorResourceGrowthCount: this.resolvePositiveInteger(value?.errorResourceGrowthCount, fallback.errorResourceGrowthCount),
            errorResourceGpuMemoryBytes: this.resolvePositiveNumber(value?.errorResourceGpuMemoryBytes, fallback.errorResourceGpuMemoryBytes),
            errorResourceMemoryBytes: this.resolvePositiveNumber(value?.errorResourceMemoryBytes, fallback.errorResourceMemoryBytes),
            errorSustainedActiveEntityGrowthCount: this.resolvePositiveInteger(value?.errorSustainedActiveEntityGrowthCount, fallback.errorSustainedActiveEntityGrowthCount),
            errorSustainedActiveObjectPoolGrowthCount: this.resolvePositiveInteger(value?.errorSustainedActiveObjectPoolGrowthCount, fallback.errorSustainedActiveObjectPoolGrowthCount),
            errorSustainedActiveUiGrowthCount: this.resolvePositiveInteger(value?.errorSustainedActiveUiGrowthCount, fallback.errorSustainedActiveUiGrowthCount),
            errorSustainedMemoryGrowthBytes: this.resolvePositiveNumber(value?.errorSustainedMemoryGrowthBytes, fallback.errorSustainedMemoryGrowthBytes),
            errorSustainedResourceGpuMemoryGrowthBytes: this.resolvePositiveNumber(value?.errorSustainedResourceGpuMemoryGrowthBytes, fallback.errorSustainedResourceGpuMemoryGrowthBytes),
            errorSustainedResourceGrowthCount: this.resolvePositiveInteger(value?.errorSustainedResourceGrowthCount, fallback.errorSustainedResourceGrowthCount),
            errorSustainedResourceMemoryGrowthBytes: this.resolvePositiveNumber(value?.errorSustainedResourceMemoryGrowthBytes, fallback.errorSustainedResourceMemoryGrowthBytes),
            warnActiveEntityCount: this.resolvePositiveInteger(value?.warnActiveEntityCount, fallback.warnActiveEntityCount),
            warnActiveEntityGrowthCount: this.resolvePositiveInteger(value?.warnActiveEntityGrowthCount, fallback.warnActiveEntityGrowthCount),
            warnActiveObjectPoolCount: this.resolvePositiveInteger(value?.warnActiveObjectPoolCount, fallback.warnActiveObjectPoolCount),
            warnActiveObjectPoolGrowthCount: this.resolvePositiveInteger(value?.warnActiveObjectPoolGrowthCount, fallback.warnActiveObjectPoolGrowthCount),
            warnActiveUiCount: this.resolvePositiveInteger(value?.warnActiveUiCount, fallback.warnActiveUiCount),
            warnActiveUiGrowthCount: this.resolvePositiveInteger(value?.warnActiveUiGrowthCount, fallback.warnActiveUiGrowthCount),
            warnDiagnosticsIssueCount: this.resolvePositiveInteger(value?.warnDiagnosticsIssueCount, fallback.warnDiagnosticsIssueCount),
            warnLogCount: this.resolvePositiveInteger(value?.warnLogCount, fallback.warnLogCount),
            warnNetworkIssueCount: this.resolvePositiveInteger(value?.warnNetworkIssueCount, fallback.warnNetworkIssueCount),
            warnResourceCount: this.resolvePositiveInteger(value?.warnResourceCount, fallback.warnResourceCount),
            warnResourceGrowthCount: this.resolvePositiveInteger(value?.warnResourceGrowthCount, fallback.warnResourceGrowthCount),
            warnResourceGpuMemoryBytes: this.resolvePositiveNumber(value?.warnResourceGpuMemoryBytes, fallback.warnResourceGpuMemoryBytes),
            warnResourceMemoryBytes: this.resolvePositiveNumber(value?.warnResourceMemoryBytes, fallback.warnResourceMemoryBytes),
            warnSustainedActiveEntityGrowthCount: this.resolvePositiveInteger(value?.warnSustainedActiveEntityGrowthCount, fallback.warnSustainedActiveEntityGrowthCount),
            warnSustainedActiveObjectPoolGrowthCount: this.resolvePositiveInteger(value?.warnSustainedActiveObjectPoolGrowthCount, fallback.warnSustainedActiveObjectPoolGrowthCount),
            warnSustainedActiveUiGrowthCount: this.resolvePositiveInteger(value?.warnSustainedActiveUiGrowthCount, fallback.warnSustainedActiveUiGrowthCount),
            warnSustainedMemoryGrowthBytes: this.resolvePositiveNumber(value?.warnSustainedMemoryGrowthBytes, fallback.warnSustainedMemoryGrowthBytes),
            warnSustainedResourceGpuMemoryGrowthBytes: this.resolvePositiveNumber(value?.warnSustainedResourceGpuMemoryGrowthBytes, fallback.warnSustainedResourceGpuMemoryGrowthBytes),
            warnSustainedResourceGrowthCount: this.resolvePositiveInteger(value?.warnSustainedResourceGrowthCount, fallback.warnSustainedResourceGrowthCount),
            warnSustainedResourceMemoryGrowthBytes: this.resolvePositiveNumber(value?.warnSustainedResourceMemoryGrowthBytes, fallback.warnSustainedResourceMemoryGrowthBytes)
        };
    }
    createSettingsSnapshot() {
        return {
            ...this._settings,
            healthThresholds: { ...this._settings.healthThresholds },
            monitor: this.cloneMonitorSettings(this._settings.monitor)
        };
    }
    cloneMonitorSettings(value) {
        return {
            ...value,
            logRedactionPatterns: [...value.logRedactionPatterns],
            rules: { ...value.rules }
        };
    }
    static createDefaultSettings() {
        return {
            healthThresholds: RuntimeProfilerModule.createDefaultHealthThresholds(),
            maxFrameSamples: DEFAULT_MAX_FRAME_SAMPLES,
            maxLogEntries: DEFAULT_MAX_LOG_ENTRIES,
            maxResourceAttributions: DEFAULT_MAX_RESOURCE_ATTRIBUTIONS,
            maxTimelineEvents: DEFAULT_MAX_TIMELINE_EVENTS,
            maxTrendSamples: DEFAULT_MAX_TREND_SAMPLES,
            monitor: RuntimeProfilerModule.createDefaultMonitorSettings(),
            slowFrameThresholdMs: DEFAULT_SLOW_FRAME_THRESHOLD_MS
        };
    }
    static createDefaultHealthThresholds() {
        return {
            errorAverageFps: DEFAULT_ERROR_AVERAGE_FPS,
            errorGpuMemoryBytes: DEFAULT_ERROR_GPU_MEMORY_BYTES,
            errorMemoryGrowthBytes: DEFAULT_ERROR_MEMORY_GROWTH_BYTES,
            errorSlowFrameRatio: DEFAULT_ERROR_SLOW_FRAME_RATIO,
            warnAverageFps: DEFAULT_WARN_AVERAGE_FPS,
            warnDrawCalls: DEFAULT_WARN_DRAW_CALLS,
            warnGpuMemoryBytes: DEFAULT_WARN_GPU_MEMORY_BYTES,
            warnMemoryGrowthBytes: DEFAULT_WARN_MEMORY_GROWTH_BYTES,
            warnSlowFrameRatio: DEFAULT_WARN_SLOW_FRAME_RATIO,
            warnTriangles: DEFAULT_WARN_TRIANGLES
        };
    }
    static createDefaultMonitorSettings() {
        return {
            allowInRelease: DEFAULT_ALLOW_IN_RELEASE,
            buildType: undefined,
            captureLogPayloads: DEFAULT_CAPTURE_LOG_PAYLOADS,
            enabled: DEFAULT_MONITOR_ENABLED,
            logRedactionPatterns: [...DEFAULT_LOG_REDACTION_PATTERNS],
            maxLogLines: DEFAULT_MONITOR_MAX_LOG_LINES,
            maxPanelLines: DEFAULT_MONITOR_MAX_PANEL_LINES,
            minSustainedTrendWindowMs: DEFAULT_MIN_SUSTAINED_TREND_WINDOW_MS,
            panelRefreshIntervalMs: DEFAULT_PANEL_REFRESH_INTERVAL_MS,
            redactLogText: DEFAULT_REDACT_LOG_TEXT,
            remoteUploadEnabled: DEFAULT_REMOTE_UPLOAD_ENABLED,
            rules: RuntimeProfilerModule.createDefaultRuleThresholds(),
            samplingIntervalMs: DEFAULT_SAMPLING_INTERVAL_MS
        };
    }
    static createDefaultRuleThresholds() {
        return {
            errorActiveEntityGrowthCount: DEFAULT_ERROR_ACTIVE_ENTITY_GROWTH_COUNT,
            errorActiveObjectPoolGrowthCount: DEFAULT_ERROR_ACTIVE_OBJECT_POOL_GROWTH_COUNT,
            errorActiveUiGrowthCount: DEFAULT_ERROR_ACTIVE_UI_GROWTH_COUNT,
            errorDiagnosticsIssueCount: DEFAULT_ERROR_DIAGNOSTICS_ISSUE_COUNT,
            errorLogCount: DEFAULT_ERROR_LOG_COUNT,
            errorResourceCount: DEFAULT_ERROR_RESOURCE_COUNT,
            errorResourceGrowthCount: DEFAULT_ERROR_RESOURCE_GROWTH_COUNT,
            errorResourceGpuMemoryBytes: DEFAULT_ERROR_RESOURCE_GPU_MEMORY_BYTES,
            errorResourceMemoryBytes: DEFAULT_ERROR_RESOURCE_MEMORY_BYTES,
            errorSustainedActiveEntityGrowthCount: DEFAULT_ERROR_SUSTAINED_ACTIVE_ENTITY_GROWTH_COUNT,
            errorSustainedActiveObjectPoolGrowthCount: DEFAULT_ERROR_SUSTAINED_ACTIVE_OBJECT_POOL_GROWTH_COUNT,
            errorSustainedActiveUiGrowthCount: DEFAULT_ERROR_SUSTAINED_ACTIVE_UI_GROWTH_COUNT,
            errorSustainedMemoryGrowthBytes: DEFAULT_ERROR_SUSTAINED_MEMORY_GROWTH_BYTES,
            errorSustainedResourceGpuMemoryGrowthBytes: DEFAULT_ERROR_SUSTAINED_RESOURCE_GPU_MEMORY_GROWTH_BYTES,
            errorSustainedResourceGrowthCount: DEFAULT_ERROR_SUSTAINED_RESOURCE_GROWTH_COUNT,
            errorSustainedResourceMemoryGrowthBytes: DEFAULT_ERROR_SUSTAINED_RESOURCE_MEMORY_GROWTH_BYTES,
            warnActiveEntityCount: DEFAULT_WARN_ACTIVE_ENTITY_COUNT,
            warnActiveEntityGrowthCount: DEFAULT_WARN_ACTIVE_ENTITY_GROWTH_COUNT,
            warnActiveObjectPoolCount: DEFAULT_WARN_ACTIVE_OBJECT_POOL_COUNT,
            warnActiveObjectPoolGrowthCount: DEFAULT_WARN_ACTIVE_OBJECT_POOL_GROWTH_COUNT,
            warnActiveUiCount: DEFAULT_WARN_ACTIVE_UI_COUNT,
            warnActiveUiGrowthCount: DEFAULT_WARN_ACTIVE_UI_GROWTH_COUNT,
            warnDiagnosticsIssueCount: DEFAULT_WARN_DIAGNOSTICS_ISSUE_COUNT,
            warnLogCount: DEFAULT_WARN_LOG_COUNT,
            warnNetworkIssueCount: DEFAULT_WARN_NETWORK_ISSUE_COUNT,
            warnResourceCount: DEFAULT_WARN_RESOURCE_COUNT,
            warnResourceGrowthCount: DEFAULT_WARN_RESOURCE_GROWTH_COUNT,
            warnResourceGpuMemoryBytes: DEFAULT_WARN_RESOURCE_GPU_MEMORY_BYTES,
            warnResourceMemoryBytes: DEFAULT_WARN_RESOURCE_MEMORY_BYTES,
            warnSustainedActiveEntityGrowthCount: DEFAULT_WARN_SUSTAINED_ACTIVE_ENTITY_GROWTH_COUNT,
            warnSustainedActiveObjectPoolGrowthCount: DEFAULT_WARN_SUSTAINED_ACTIVE_OBJECT_POOL_GROWTH_COUNT,
            warnSustainedActiveUiGrowthCount: DEFAULT_WARN_SUSTAINED_ACTIVE_UI_GROWTH_COUNT,
            warnSustainedMemoryGrowthBytes: DEFAULT_WARN_SUSTAINED_MEMORY_GROWTH_BYTES,
            warnSustainedResourceGpuMemoryGrowthBytes: DEFAULT_WARN_SUSTAINED_RESOURCE_GPU_MEMORY_GROWTH_BYTES,
            warnSustainedResourceGrowthCount: DEFAULT_WARN_SUSTAINED_RESOURCE_GROWTH_COUNT,
            warnSustainedResourceMemoryGrowthBytes: DEFAULT_WARN_SUSTAINED_RESOURCE_MEMORY_GROWTH_BYTES
        };
    }
}

const DEFAULT_MEMORY_SINK_ID = "profiler.memory";
const DEFAULT_FILE_SINK_ID = "profiler.file";
const DEFAULT_REMOTE_QUEUE_SINK_ID = "profiler.remoteQueue";
const DEFAULT_MAX_MEMORY_BUNDLES = 8;
const DEFAULT_MAX_FILE_PAYLOADS = 8;
const DEFAULT_MAX_REMOTE_QUEUE_SIZE = 20;
const DEFAULT_FILE_PREFIX = "fl-profiler";
const DEFAULT_FILE_EXTENSION = "json";
const DEFAULT_JSON_MIME_TYPE = "application/json";
/** Runtime Profiler 内存诊断包 sink。 */
class RuntimeProfilerMemoryDiagnosticBundleSink {
    id;
    kind = "memory";
    enabled;
    _maxBundles;
    _bundles = [];
    constructor(options) {
        this.id = normalizeText(options?.id, DEFAULT_MEMORY_SINK_ID);
        this.enabled = options?.enabled ?? true;
        this._maxBundles = normalizePositiveInteger(options?.maxBundles, DEFAULT_MAX_MEMORY_BUNDLES);
    }
    dispatchDiagnosticBundle(bundle) {
        this._bundles.push(bundle);
        trimArrayHead(this._bundles, this._maxBundles);
        return {
            handled: true,
            kind: this.kind,
            message: "Stored diagnostic bundle in memory.",
            metadata: {
                maxBundles: this._maxBundles,
                storedCount: this._bundles.length
            },
            sinkId: this.id,
            success: true,
            text: bundle.bundleId
        };
    }
    getBundles() {
        return [...this._bundles];
    }
    getLatestBundle() {
        return this._bundles[this._bundles.length - 1] ?? null;
    }
    getBundle(bundleId) {
        return this._bundles.find((bundle) => bundle.bundleId === bundleId) ?? null;
    }
    getBundleCount() {
        return this._bundles.length;
    }
    clearBundles() {
        this._bundles.length = 0;
    }
}
/** Runtime Profiler 文件载荷诊断包 sink。 */
class RuntimeProfilerFileDiagnosticBundleSink {
    id;
    kind = "file";
    enabled;
    _maxPayloads;
    _filenamePrefix;
    _extension;
    _mimeType;
    _prettyJson;
    _clock;
    _filenameFactory;
    _payloads = [];
    constructor(options) {
        this.id = normalizeText(options?.id, DEFAULT_FILE_SINK_ID);
        this.enabled = options?.enabled ?? true;
        this._maxPayloads = normalizePositiveInteger(options?.maxPayloads, DEFAULT_MAX_FILE_PAYLOADS);
        this._filenamePrefix = normalizeText(options?.filenamePrefix, DEFAULT_FILE_PREFIX);
        this._extension = normalizeExtension(options?.extension, DEFAULT_FILE_EXTENSION);
        this._mimeType = normalizeText(options?.mimeType, DEFAULT_JSON_MIME_TYPE);
        this._prettyJson = options?.prettyJson ?? true;
        this._clock = options?.clock ?? Date.now;
        this._filenameFactory = options?.filenameFactory;
    }
    dispatchDiagnosticBundle(bundle) {
        const payload = this.createPayload(bundle);
        this._payloads.push(payload);
        trimArrayHead(this._payloads, this._maxPayloads);
        return {
            handled: true,
            kind: this.kind,
            message: "Prepared diagnostic bundle file payload.",
            metadata: {
                filename: payload.filename,
                maxPayloads: this._maxPayloads,
                mimeType: payload.mimeType,
                payloadCount: this._payloads.length,
                sizeBytes: payload.sizeBytes
            },
            sinkId: this.id,
            success: true,
            text: payload.text
        };
    }
    createPayload(bundle) {
        const createdAt = this._clock();
        const text = stringifyBundle(bundle, this._prettyJson);
        const filename = sanitizeFilename(this._filenameFactory?.(bundle, createdAt) ?? this.createDefaultFilename(bundle, createdAt));
        return {
            bundleId: bundle.bundleId,
            createdAt,
            filename,
            mimeType: this._mimeType,
            sizeBytes: getUtf8ByteLength(text),
            text
        };
    }
    getPayloads() {
        return [...this._payloads];
    }
    getLatestPayload() {
        return this._payloads[this._payloads.length - 1] ?? null;
    }
    getPayloadCount() {
        return this._payloads.length;
    }
    clearPayloads() {
        this._payloads.length = 0;
    }
    createDefaultFilename(bundle, createdAt) {
        const timestamp = new Date(createdAt).toISOString().replace(/[:.]/g, "-");
        return `${this._filenamePrefix}-${bundle.bundleId}-${timestamp}.${this._extension}`;
    }
}
/** Runtime Profiler 远程队列诊断包 sink。 */
class RuntimeProfilerRemoteQueuedDiagnosticBundleSink {
    id;
    kind = "remote";
    enabled;
    _endpoint;
    _maxQueueSize;
    _prettyJson;
    _clock;
    _metadata;
    _queue = [];
    _sequence = 0;
    constructor(options) {
        this.id = normalizeText(options?.id, DEFAULT_REMOTE_QUEUE_SINK_ID);
        this.enabled = options?.enabled ?? true;
        this._endpoint = normalizeOptionalText(options?.endpoint);
        this._maxQueueSize = normalizePositiveInteger(options?.maxQueueSize, DEFAULT_MAX_REMOTE_QUEUE_SIZE);
        this._prettyJson = options?.prettyJson ?? false;
        this._clock = options?.clock ?? Date.now;
        this._metadata = cloneMetadata(options?.metadata);
    }
    dispatchDiagnosticBundle(bundle) {
        const text = stringifyBundle(bundle, this._prettyJson);
        const item = {
            bundle,
            endpoint: this._endpoint,
            metadata: this._metadata,
            queuedAt: this._clock(),
            sequence: ++this._sequence,
            sizeBytes: getUtf8ByteLength(text),
            text
        };
        this._queue.push(item);
        trimArrayHead(this._queue, this._maxQueueSize);
        return {
            handled: true,
            kind: this.kind,
            message: "Queued diagnostic bundle for remote upload.",
            metadata: {
                endpoint: this._endpoint ?? null,
                maxQueueSize: this._maxQueueSize,
                queueLength: this._queue.length,
                sequence: item.sequence,
                sizeBytes: item.sizeBytes
            },
            sinkId: this.id,
            success: true,
            text: bundle.bundleId,
            url: this._endpoint
        };
    }
    getQueue() {
        return this._queue.map((item) => cloneQueuedBundle(item));
    }
    peekQueue() {
        const item = this._queue[0];
        return item ? cloneQueuedBundle(item) : null;
    }
    dequeue() {
        const item = this._queue.shift();
        return item ? cloneQueuedBundle(item) : null;
    }
    removeQueuedItem(sequence) {
        const index = this._queue.findIndex((item) => item.sequence === sequence);
        if (index < 0) {
            return false;
        }
        this._queue.splice(index, 1);
        return true;
    }
    getQueueLength() {
        return this._queue.length;
    }
    clearQueue() {
        this._queue.length = 0;
    }
}
/**
 * 创建默认诊断包 sink 套件。
 * @param options 默认 sink 套件配置。
 * @returns 默认诊断包 sink 套件。
 */
function createRuntimeProfilerDefaultDiagnosticBundleSinks(options) {
    const all = [];
    const memory = options?.memory === false ? undefined : new RuntimeProfilerMemoryDiagnosticBundleSink(options?.memory);
    const file = options?.file === false ? undefined : new RuntimeProfilerFileDiagnosticBundleSink(options?.file);
    const remoteQueue = options?.remoteQueue === false ? undefined : new RuntimeProfilerRemoteQueuedDiagnosticBundleSink(options?.remoteQueue);
    if (memory) {
        all.push(memory);
    }
    if (file) {
        all.push(file);
    }
    if (remoteQueue) {
        all.push(remoteQueue);
    }
    return {
        all,
        file,
        memory,
        remoteQueue
    };
}
/**
 * 创建并注册默认诊断包 sink 套件。
 * @param registry 可注册诊断包 sink 的对象，通常是 RuntimeProfilerModule。
 * @param options 默认 sink 套件配置。
 * @returns 已创建并注册的默认诊断包 sink 套件。
 */
function registerRuntimeProfilerDefaultDiagnosticBundleSinks(registry, options) {
    const sinks = createRuntimeProfilerDefaultDiagnosticBundleSinks(options);
    for (const sink of sinks.all) {
        registry.addDiagnosticBundleSink(sink);
    }
    return sinks;
}
function stringifyBundle(bundle, prettyJson) {
    return JSON.stringify(bundle, null, prettyJson ? 2 : 0);
}
function normalizeText(value, fallback) {
    const normalized = value?.trim();
    return normalized && normalized.length > 0 ? normalized : fallback;
}
function normalizeOptionalText(value) {
    const normalized = value?.trim();
    return normalized && normalized.length > 0 ? normalized : undefined;
}
function normalizePositiveInteger(value, fallback) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
        return fallback;
    }
    return Math.max(1, Math.floor(value));
}
function normalizeExtension(value, fallback) {
    const normalized = normalizeText(value, fallback).replace(/^\.+/, "");
    return normalized.length > 0 ? normalized : fallback;
}
function sanitizeFilename(value) {
    const sanitized = value.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_");
    return sanitized.length > 0 ? sanitized : `${DEFAULT_FILE_PREFIX}.${DEFAULT_FILE_EXTENSION}`;
}
function getUtf8ByteLength(text) {
    return utf8ByteLength(text);
}
function trimArrayHead(items, maxLength) {
    const overflow = items.length - maxLength;
    if (overflow > 0) {
        items.splice(0, overflow);
    }
}
function cloneMetadata(metadata) {
    if (!metadata) {
        return {};
    }
    const result = {};
    for (const [key, value] of Object.entries(metadata)) {
        if (!key) {
            continue;
        }
        if (value == null || typeof value === "string" || typeof value === "boolean") {
            result[key] = value;
            continue;
        }
        if (typeof value === "number" && Number.isFinite(value)) {
            result[key] = value;
        }
    }
    return result;
}
function cloneQueuedBundle(item) {
    return {
        ...item,
        metadata: { ...item.metadata }
    };
}

/**
 * 按需获取或安装 `RuntimeProfilerModule` 单例。
 * 可直接传入 `bootstrapCocosFramework({ profilerModule: installRuntimeProfiler })` 或 `bootstrapGodotFramework({ profilerModule: installRuntimeProfiler })`。
 * @returns `RuntimeProfilerModule` 实例。
 */
function installRuntimeProfiler() {
    return FLFrameworkLaunch.getModule(RuntimeProfilerModule);
}
/**
 * 启用或关闭全局默认 RuntimeProfiler 启动挂载钩子。
 * 开启后，`bootstrapCocosFramework` 与 `bootstrapGodotFramework` 在未显式传 `profilerModule: null` 时会自动挂载 `RuntimeProfilerModule`。
 * @param enabled 是否启用，默认 `true`。
 */
function enableRuntimeProfilerBootstrap(enabled = true) {
    setDefaultRuntimeProfilerBootstrapResolver(enabled ? installRuntimeProfiler : null);
}

export { RuntimeCommandRegistry, RuntimeProfilerFileDiagnosticBundleSink, RuntimeProfilerMemoryDiagnosticBundleSink, RuntimeProfilerModule, RuntimeProfilerRemoteQueuedDiagnosticBundleSink, createRuntimeProfilerDefaultDiagnosticBundleSinks, createRuntimeProfilerInspectorView, enableRuntimeProfilerBootstrap, findRuntimeProfilerInspectorPanel, installRuntimeProfiler, parseRuntimeCommandLine, registerRuntimeProfilerDefaultDiagnosticBundleSinks };
