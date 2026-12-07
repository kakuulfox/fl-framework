import { FLFrameworkLaunch } from "../base/fl-framework-launch";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLLowMemoryLevel } from "../base/framework/fl-framework-module";

/**
 * 调试命令执行上下文。
 */
export interface RuntimeCommandContext {
    /**
     * 原始命令行输入字符串。
     */
    readonly rawInput: string;

    /**
     * 解析出的主命令名（小写归一化前后的实际注册名）。
     */
    readonly commandName: string;

    /**
     * 解析出的参数列表（已剥离引号与转义字符）。
     */
    readonly args: readonly string[];

    /**
     * 向调试命令输出缓冲区追加一行文本。
     * @param line 输出文本。
     */
    print(line: string): void;
}

/**
 * 调试命令处理函数类型（支持同步或异步返回可选摘要行）。
 */
export type RuntimeCommandHandler = (
    args: readonly string[],
    context: RuntimeCommandContext
) => string | void | Promise<string | void>;

/**
 * 调试命令注册定义。
 */
export interface RuntimeCommandDefinition {
    /**
     * 命令主键名（忽略大小写匹配，不可包含空白字符）。
     */
    readonly name: string;

    /**
     * 可选命令短别名列表。
     */
    readonly aliases?: readonly string[];

    /**
     * 命令用途简述。
     */
    readonly description?: string;

    /**
     * 命令参数用法示例（如 `"add_item <itemId> [count]"`）。
     */
    readonly usage?: string;

    /**
     * 可选真机面板快捷一键触发预设命令列表（例如 `["add_item 1001 10"]`）。
     */
    readonly presets?: readonly string[];

    /**
     * 命令执行回调。
     */
    readonly handler: RuntimeCommandHandler;
}

/**
 * 调试命令执行结果快照。
 */
export interface RuntimeCommandExecutionResult {
    /**
     * 是否找到并执行了对应命令。
     */
    readonly handled: boolean;

    /**
     * 命令是否执行成功（未抛出异常）。
     */
    readonly success: boolean;

    /**
     * 解析出的命令名称。
     */
    readonly commandName: string;

    /**
     * 原始输入文本。
     */
    readonly rawInput: string;

    /**
     * 本次执行产生的全部输出行。
     */
    readonly outputLines: readonly string[];

    /**
     * 单行状态摘要消息。
     */
    readonly message: string;
}

/**
 * 命令注册表配置项。
 */
export interface RuntimeCommandRegistryOptions {
    /**
     * 最大保留输入历史条数（默认 `50`）。
     */
    readonly maxHistory?: number;

    /**
     * 最大保留输出日志行数（默认 `200`）。
     */
    readonly maxOutputLines?: number;

    /**
     * 是否注册框架基础诊断指令（`help` / `clear` / `modules` / `lowmem`，默认 `true`）。
     */
    readonly registerBuiltIns?: boolean;
}

/**
 * 解析命令行字符串为词元数组（支持双引号 `"..."`、单引号 `'...'` 与反斜杠 `\` 转义）。
 * @param input 原始命令行文本。
 * @returns 词元数组。
 */
export function parseRuntimeCommandLine(input: string): string[] {
    const tokens: string[] = [];
    if (!input) {
        return tokens;
    }

    let current = "";
    let quoteChar: "\"" | "'" | null = null;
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
            } else {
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
export class RuntimeCommandRegistry {
    private readonly _commands = new Map<string, RuntimeCommandDefinition>();
    private readonly _aliasToPrimary = new Map<string, string>();
    private readonly _history: string[] = [];
    private readonly _outputLines: string[] = [];
    private readonly _outputListeners = new Set<(line: string) => void>();
    private readonly _maxHistory: number;
    private readonly _maxOutputLines: number;
    private readonly _enableBuiltIns: boolean;

    /**
     * 创建调试命令注册表。
     * @param options 容量与内置命令开关配置。
     */
    public constructor(options: RuntimeCommandRegistryOptions = {}) {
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
    public get commandCount(): number {
        return this._commands.size;
    }

    /**
     * 获取已执行的命令输入历史（只读拷贝）。
     */
    public get history(): readonly string[] {
        return [...this._history];
    }

    /**
     * 获取当前命令台输出缓冲区行列表（只读拷贝）。
     */
    public get outputLines(): readonly string[] {
        return [...this._outputLines];
    }

    /**
     * 获取全部已注册命令定义列表（按名称升序排列）。
     */
    public listCommands(): readonly RuntimeCommandDefinition[] {
        return Array.from(this._commands.values()).sort((a, b) => a.name.localeCompare(b.name));
    }

    /**
     * 判断指定命令名或别名是否已注册。
     * @param nameOrAlias 命令名或别名。
     */
    public hasCommand(nameOrAlias: string): boolean {
        const key = this.normalizeName(nameOrAlias);
        return this._commands.has(key) || this._aliasToPrimary.has(key);
    }

    /**
     * 注册或覆盖一条调试命令，返回幂等取消注册函数。
     * @param definition 命令定义。
     * @returns 取消注册函数。
     */
    public register(definition: RuntimeCommandDefinition): () => void {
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

        const normalizedDef: RuntimeCommandDefinition = {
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
    public unregister(name: string): boolean {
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
    public getSuggestions(prefix = ""): readonly string[] {
        const normalizedPrefix = prefix.trim().toLowerCase();
        const candidates = new Set<string>();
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
    public onOutput(listener: (line: string) => void): () => void {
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
    public execute(input: string): RuntimeCommandExecutionResult {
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

        const capturedLines: string[] = [];
        const ctx: RuntimeCommandContext = {
            rawInput,
            commandName: def.name,
            args,
            print: (line: string) => {
                const text = String(line);
                capturedLines.push(text);
                this.appendOutput(text);
            }
        };

        try {
            const ret = def.handler(args, ctx);
            if (ret && typeof (ret as Promise<string | void>).then === "function") {
                void (ret as Promise<string | void>).then(
                    (asyncMsg) => {
                        if (typeof asyncMsg === "string" && asyncMsg.length > 0) {
                            this.appendOutput(asyncMsg);
                        }
                    },
                    (err) => {
                        this.appendOutput(`[error] ${def.name}: ${err instanceof Error ? err.message : String(err)}`);
                    }
                );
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
        } catch (error) {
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
    public async executeAsync(input: string): Promise<RuntimeCommandExecutionResult> {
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

        const capturedLines: string[] = [];
        const ctx: RuntimeCommandContext = {
            rawInput,
            commandName: def.name,
            args,
            print: (line: string) => {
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
        } catch (error) {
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
    public clearOutput(): void {
        this._outputLines.length = 0;
    }

    /**
     * 清空命令历史。
     */
    public clearHistory(): void {
        this._history.length = 0;
    }

    /**
     * 重置命令注册表至初始状态（清理业务命令、历史与输出，重新恢复基础内置命令）。
     */
    public reset(): void {
        this._commands.clear();
        this._aliasToPrimary.clear();
        this._history.length = 0;
        this._outputLines.length = 0;
        this._outputListeners.clear();
        if (this._enableBuiltIns) {
            this.installBuiltInCommands();
        }
    }

    private normalizeName(name: string | undefined): string {
        return (name ?? "").trim().toLowerCase();
    }

    private resolvePrimaryKey(nameOrAlias: string): string | null {
        const key = this.normalizeName(nameOrAlias);
        if (!key) {
            return null;
        }
        if (this._commands.has(key)) {
            return key;
        }
        return this._aliasToPrimary.get(key) ?? null;
    }

    private recordHistory(rawInput: string): void {
        if (this._history.length > 0 && this._history[this._history.length - 1] === rawInput) {
            return;
        }
        this._history.push(rawInput);
        while (this._history.length > this._maxHistory) {
            this._history.shift();
        }
    }

    private appendOutput(line: string): void {
        const subLines = String(line).split(/\r?\n/);
        for (const sub of subLines) {
            this._outputLines.push(sub);
            while (this._outputLines.length > this._maxOutputLines) {
                this._outputLines.shift();
            }
            for (const listener of this._outputListeners) {
                try {
                    listener(sub);
                } catch {
                    // Ignore output listener errors.
                }
            }
        }
    }

    private installBuiltInCommands(): void {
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
                const level: FLLowMemoryLevel = raw === "critical" ? "critical" : "warning";
                const res = FLFrameworkLaunch.notifyLowMemory(level);
                ctx.print(`LowMemory(${res.level}): handled=[${res.handledModules.join(", ") || "none"}], errors=${res.errorCount}`);
            }
        });
    }
}
