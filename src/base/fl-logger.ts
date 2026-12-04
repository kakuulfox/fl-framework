export type FLLogLevel = "debug" | "info" | "warn" | "error" | "group" | "groupEnd";

/**
 * 框架日志分发给运行时工具的标准条目。
 */
export interface FLLogEntry {
    /** 日志序号，按进程内输出顺序递增。 */
    readonly sequence: number;
    /** 日志产生时间戳，单位毫秒。 */
    readonly timestamp: number;
    /** 日志等级。 */
    readonly level: FLLogLevel;
    /** 原始主消息。 */
    readonly message?: any;
    /** 原始附加参数。 */
    readonly optionalParams: readonly any[];
    /** 已格式化文本，便于移动端调试面板直接展示或搜索。 */
    readonly text: string;
}

/**
 * 日志旁路接收器。
 * 用于 Profiler、移动端日志窗口或远程采样，不替换业务自定义 logger。
 */
export interface IFLLogSink {
    /**
     * 接收一条日志。
     * @param entry 日志条目。
     */
    log(entry: FLLogEntry): void;
}

/**
 * 框架日志接口。
 * 可由业务层注入自定义实现，以适配不同引擎或运行环境的日志系统。
 */
export interface IFLLogger {
    /**
     * 输出调试日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    debug(message?: any, ...optionalParams: any[]): void;
    /**
     * 输出信息日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    info(message?: any, ...optionalParams: any[]): void;
    /**
     * 输出警告日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    warn(message?: any, ...optionalParams: any[]): void;
    /**
     * 输出错误日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    error(message?: any, ...optionalParams: any[]): void;
    /**
     * 开始一个日志分组。
     * @param label 分组标题。
     * @param optionalParams 附加参数。
     */
    group(label?: string, ...optionalParams: any[]): void;
    /**
     * 结束当前日志分组。
     */
    groupEnd(): void;
}

class ConsoleFLLogger implements IFLLogger {
    private buildLogArgs(message?: any, ...optionalParams: any[]): any[] {
        const prefix = `[${new Date().toISOString()}]`;
        if (typeof message === "string") {
            return [`${prefix} ${message}`, ...optionalParams];
        }
        if (message === undefined) {
            return [prefix, ...optionalParams];
        }
        return [prefix, message, ...optionalParams];
    }

    debug(message?: any, ...optionalParams: any[]): void {
        const logger = globalThis.console as any;
        const args = this.buildLogArgs(message, ...optionalParams);
        if (logger?.debug) {
            logger.debug(...args);
            return;
        }
        if (logger?.log) {
            logger.log(...args);
        }
    }

    info(message?: any, ...optionalParams: any[]): void {
        const logger = globalThis.console as any;
        const args = this.buildLogArgs(message, ...optionalParams);
        if (logger?.info) {
            logger.info(...args);
            return;
        }
        if (logger?.log) {
            logger.log(...args);
        }
    }

    warn(message?: any, ...optionalParams: any[]): void {
        const logger = globalThis.console as any;
        const args = this.buildLogArgs(message, ...optionalParams);
        if (logger?.warn) {
            logger.warn(...args);
            return;
        }
        if (logger?.log) {
            logger.log(...args);
        }
    }

    error(message?: any, ...optionalParams: any[]): void {
        const logger = globalThis.console as any;
        const args = this.buildLogArgs(message, ...optionalParams);
        if (logger?.error) {
            logger.error(...args);
            return;
        }
        if (logger?.log) {
            logger.log(...args);
        }
    }

    group(label?: string, ...optionalParams: any[]): void {
        const logger = globalThis.console as any;
        const args = this.buildLogArgs(label, ...optionalParams);
        if (logger?.group) {
            logger.group(...args);
            return;
        }
        this.info(label, ...optionalParams);
    }

    groupEnd(): void {
        const logger = globalThis.console as any;
        if (logger?.groupEnd) {
            logger.groupEnd();
        }
    }
}

/**
 * 框架日志门面。
 * 默认使用控制台输出，可在启动阶段替换为业务侧实现。
 */
export class FLLogger {
    private static _loggerInstance: IFLLogger | null = null;
    private static _logSinksCache: Set<IFLLogSink> | null = null;
    private static _logSequence = 0;

    private static get _logger(): IFLLogger {
        return (this._loggerInstance ??= new ConsoleFLLogger());
    }

    private static set _logger(value: IFLLogger) {
        this._loggerInstance = value;
    }

    private static get _logSinks(): Set<IFLLogSink> {
        return (this._logSinksCache ??= new Set<IFLLogSink>());
    }

    /**
     * 获取当前日志实现。
     */
    public static get logger(): IFLLogger {
        return this._logger;
    }

    /**
     * 设置日志实现。传入空值时回退到默认控制台实现。
     * @param logger 日志实现实例。
     */
    public static setLogger(logger?: IFLLogger | null): void {
        this._logger = logger ?? new ConsoleFLLogger();
    }

    /**
     * 注册日志旁路接收器。
     * @param sink 日志接收器。
     * @returns 是否新增成功；重复注册返回 false。
     */
    public static addLogSink(sink: IFLLogSink): boolean {
        if (!sink || this._logSinks.has(sink)) {
            return false;
        }

        this._logSinks.add(sink);
        return true;
    }

    /**
     * 注销日志旁路接收器。
     * @param sink 日志接收器。
     * @returns 是否移除成功。
     */
    public static removeLogSink(sink: IFLLogSink): boolean {
        return this._logSinks.delete(sink);
    }

    /**
     * 清空所有日志旁路接收器。
     */
    public static clearLogSinks(): void {
        this._logSinks.clear();
    }

    /**
     * 获取当前日志旁路接收器数量。
     */
    public static getLogSinkCount(): number {
        return this._logSinks.size;
    }

    /**
     * 输出调试日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    public static debug(message?: any, ...optionalParams: any[]): void {
        this._logger.debug(message, ...optionalParams);
        this.notifyLogSinks("debug", message, optionalParams);
    }

    /**
     * 输出信息日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    public static info(message?: any, ...optionalParams: any[]): void {
        this._logger.info(message, ...optionalParams);
        this.notifyLogSinks("info", message, optionalParams);
    }

    /**
     * 输出警告日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    public static warn(message?: any, ...optionalParams: any[]): void {
        this._logger.warn(message, ...optionalParams);
        this.notifyLogSinks("warn", message, optionalParams);
    }

    /**
     * 输出错误日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    public static error(message?: any, ...optionalParams: any[]): void {
        this._logger.error(message, ...optionalParams);
        this.notifyLogSinks("error", message, optionalParams);
    }

    /**
     * 开始一个日志分组。
     * @param label 分组标题。
     * @param optionalParams 附加参数。
     */
    public static group(label?: string, ...optionalParams: any[]): void {
        this._logger.group(label, ...optionalParams);
        this.notifyLogSinks("group", label, optionalParams);
    }

    /**
     * 结束当前日志分组。
     */
    public static groupEnd(): void {
        this._logger.groupEnd();
        this.notifyLogSinks("groupEnd", undefined, []);
    }

    private static notifyLogSinks(level: FLLogLevel, message: any, optionalParams: readonly any[]): void {
        if (this._logSinks.size === 0) {
            return;
        }

        const entry: FLLogEntry = {
            level,
            message,
            optionalParams: [...optionalParams],
            sequence: ++this._logSequence,
            text: this.formatLogEntryText(level, message, optionalParams),
            timestamp: Date.now()
        };

        for (const sink of this._logSinks) {
            try {
                sink.log(entry);
            } catch (error) {
                const logger = console as any;
                logger?.warn?.("[framework] log sink failed", error);
            }
        }
    }

    private static formatLogEntryText(level: FLLogLevel, message: any, optionalParams: readonly any[]): string {
        const parts = [
            level === "groupEnd" ? "groupEnd" : this.formatLogValue(message),
            ...optionalParams.map((item) => this.formatLogValue(item))
        ].filter((item) => item.length > 0);
        return parts.join(" ");
    }

    private static formatLogValue(value: any): string {
        if (value == null) {
            return "";
        }

        if (typeof value === "string") {
            return value;
        }

        if (value instanceof Error) {
            return value.stack || value.message;
        }

        if (typeof value === "object") {
            try {
                return JSON.stringify(value);
            } catch {
                return String(value);
            }
        }

        return String(value);
    }
}
