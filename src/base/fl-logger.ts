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
        const logger = console as any;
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
        const logger = console as any;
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
        const logger = console as any;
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
        const logger = console as any;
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
        const logger = console as any;
        const args = this.buildLogArgs(label, ...optionalParams);
        if (logger?.group) {
            logger.group(...args);
            return;
        }
        this.info(label, ...optionalParams);
    }

    groupEnd(): void {
        const logger = console as any;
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
    private static _logger: IFLLogger = new ConsoleFLLogger();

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
     * 输出调试日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    public static debug(message?: any, ...optionalParams: any[]): void {
        this._logger.debug(message, ...optionalParams);
    }

    /**
     * 输出信息日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    public static info(message?: any, ...optionalParams: any[]): void {
        this._logger.info(message, ...optionalParams);
    }

    /**
     * 输出警告日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    public static warn(message?: any, ...optionalParams: any[]): void {
        this._logger.warn(message, ...optionalParams);
    }

    /**
     * 输出错误日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    public static error(message?: any, ...optionalParams: any[]): void {
        this._logger.error(message, ...optionalParams);
    }

    /**
     * 开始一个日志分组。
     * @param label 分组标题。
     * @param optionalParams 附加参数。
     */
    public static group(label?: string, ...optionalParams: any[]): void {
        this._logger.group(label, ...optionalParams);
    }

    /**
     * 结束当前日志分组。
     */
    public static groupEnd(): void {
        this._logger.groupEnd();
    }
}
