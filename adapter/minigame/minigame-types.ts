import { FlFrameworkException } from "../../src/base/framework/core/fl-framework-exception";

/**
 * 小游戏 HTTP 请求成功回调载荷。
 */
export interface MiniGameRequestSuccessResult {
    /** 响应数据（文本、JSON 对象或 `ArrayBuffer`）。 */
    data: unknown;
    /** HTTP 状态码（如 200、404、500）。 */
    statusCode: number;
    /** 响应头键值表。 */
    header?: Record<string, unknown>;
    /** 错误或状态描述文本。 */
    errMsg?: string;
}

/**
 * 小游戏通用失败回调载荷。
 */
export interface MiniGameFailResult {
    /** 平台错误描述文本。 */
    errMsg?: string;
    /** 可选平台错误码。 */
    errno?: number;
}

/**
 * 小游戏 HTTP 请求参数契约（兼容 `wx.request` / `tt.request`）。
 */
export interface MiniGameRequestOptions {
    /** 请求 URL。 */
    url: string;
    /** 请求方法。 */
    method?: string;
    /** 请求负载数据。 */
    data?: unknown;
    /** 请求头键值表。 */
    header?: Record<string, string>;
    /** 超时时间（毫秒）。 */
    timeout?: number;
    /** 响应文本解析格式（`"json"` 或 `"其他"`）。 */
    dataType?: string;
    /** 响应内容载体类型（`"text"` 或 `"arraybuffer"`）。 */
    responseType?: "text" | "arraybuffer";
    /** 请求完成成功回调。 */
    success?: (res: MiniGameRequestSuccessResult) => void;
    /** 请求失败回调。 */
    fail?: (err: MiniGameFailResult) => void;
}

/**
 * 小游戏在途 HTTP 请求任务句柄。
 */
export interface MiniGameRequestTask {
    /**
     * 中止当前在途请求。
     */
    abort?(): void;
}

/**
 * 小游戏 `connectSocket` 参数契约。
 */
export interface MiniGameSocketConnectOptions {
    /** WebSocket 目标地址（`wss://...`）。 */
    url: string;
    /** 可选子协议数组。 */
    protocols?: string[];
    /** 显式要求创建独立多实例 `SocketTask`（兼容支付宝/部分宿主多连接开关）。 */
    multiple?: boolean;
    /** 接口调用失败回调。 */
    fail?: (err: MiniGameFailResult) => void;
}

/**
 * 小游戏 `SocketTask.send` 参数契约。
 */
export interface MiniGameSocketSendOptions {
    /** 待发送的字符串或 `ArrayBuffer`。 */
    data: string | ArrayBuffer;
    /** 发送失败回调。 */
    fail?: (err: MiniGameFailResult) => void;
}

/**
 * 小游戏 `SocketTask.close` 参数契约。
 */
export interface MiniGameSocketCloseOptions {
    /** WebSocket 标准关闭码，默认 `1000`。 */
    code?: number;
    /** 关闭原因描述。 */
    reason?: string;
}

/**
 * 小游戏独立 WebSocket 连接句柄契约（`wx.connectSocket` 返回值）。
 */
export interface MiniGameSocketTask {
    /**
     * 发送帧数据。
     * @param options 发送参数。
     */
    send(options: MiniGameSocketSendOptions): void;

    /**
     * 关闭当前连接。
     * @param options 可选关闭码与原因。
     */
    close(options?: MiniGameSocketCloseOptions): void;

    /**
     * 监听连接握手完成事件。
     * @param listener 连接打开回调。
     */
    onOpen(listener: (res?: unknown) => void): void;

    /**
     * 监听下行数据包到达事件。
     * @param listener 消息接收回调。
     */
    onMessage(listener: (res: { data: string | ArrayBuffer }) => void): void;

    /**
     * 监听连接关闭事件。
     * @param listener 连接关闭回调。
     */
    onClose(listener: (res?: { code?: number; reason?: string }) => void): void;

    /**
     * 监听连接错误事件。
     * @param listener 错误回调。
     */
    onError(listener: (err?: MiniGameFailResult) => void): void;
}

/**
 * 小游戏同步存储元信息（`getStorageInfoSync` 返回值）。
 */
export interface MiniGameStorageInfo {
    /** 当前已持久化的全部键名列表。 */
    keys: string[];
    /** 当前已占用空间（KB）。 */
    currentSize?: number;
    /** 存储容量上限（KB）。 */
    limitSize?: number;
}

/**
 * 小游戏系统内存告警载荷（`onMemoryWarning` 回调参数）。
 */
export interface MiniGameMemoryWarningResult {
    /** 告警等级（Android 常见 `5` / `10` / `15`；iOS 无等级时为 `undefined`）。 */
    level?: number;
}

/**
 * 微信 / 抖音 / 快手 / 渠道小游戏跨宿主最小 API 契约（零外部平台 d.ts 依赖）。
 */
export interface MiniGameHost {
    /**
     * 发起 HTTPS 网络请求。
     * @param options 请求配置。
     * @returns 可取消的请求任务句柄。
     */
    request?(options: MiniGameRequestOptions): MiniGameRequestTask | void;

    /**
     * 创建独立 WebSocket 连接实例。
     * @param options 连接参数。
     * @returns 独立 `SocketTask` 实例。
     */
    connectSocket?(options: MiniGameSocketConnectOptions): MiniGameSocketTask;

    /**
     * 同步读取本地存储键值。
     * @param key 键名。
     * @returns 存储值（不存在时通常返回 `""` 或 `undefined`）。
     */
    getStorageSync?(key: string): unknown;

    /**
     * 同步写入本地存储键值。
     * @param key 键名。
     * @param data 待存储数据。
     */
    setStorageSync?(key: string, data: unknown): void;

    /**
     * 同步移除单个本地存储键。
     * @param key 键名。
     */
    removeStorageSync?(key: string): void;

    /**
     * 同步清空全部本地存储。
     */
    clearStorageSync?(): void;

    /**
     * 同步读取本地存储全量键列表与容量信息。
     * @returns 存储统计信息。
     */
    getStorageInfoSync?(): MiniGameStorageInfo;

    /**
     * 监听小游戏切回前台事件。
     * @param listener 前台恢复回调。
     */
    onShow?(listener: (res?: unknown) => void): void;

    /**
     * 取消监听小游戏切回前台事件。
     * @param listener 前台恢复回调。
     */
    offShow?(listener: (res?: unknown) => void): void;

    /**
     * 监听小游戏退至后台事件。
     * @param listener 后台挂起回调。
     */
    onHide?(listener: () => void): void;

    /**
     * 取消监听小游戏退至后台事件。
     * @param listener 后台挂起回调。
     */
    offHide?(listener: () => void): void;

    /**
     * 监听系统音频中断开始（如来电、闹钟、激励视频广告弹出）。
     * @param listener 中断开始回调。
     */
    onAudioInterruptionBegin?(listener: () => void): void;

    /**
     * 取消监听系统音频中断开始。
     * @param listener 中断开始回调。
     */
    offAudioInterruptionBegin?(listener: () => void): void;

    /**
     * 监听系统音频中断结束。
     * @param listener 中断结束回调。
     */
    onAudioInterruptionEnd?(listener: () => void): void;

    /**
     * 取消监听系统音频中断结束。
     * @param listener 中断结束回调。
     */
    offAudioInterruptionEnd?(listener: () => void): void;

    /**
     * 监听系统低内存告警事件。
     * @param listener 内存告警回调。
     */
    onMemoryWarning?(listener: (res?: MiniGameMemoryWarningResult) => void): void;

    /**
     * 取消监听系统低内存告警事件。
     * @param listener 内存告警回调。
     */
    offMemoryWarning?(listener: (res?: MiniGameMemoryWarningResult) => void): void;
}

/**
 * 按“显式注入 > `globalThis.wx` > `globalThis.tt` > `globalThis.ks` > `globalThis.qg`”顺序解析小游戏全局宿主对象。
 * @param explicit 可选显式传入的小游戏宿主对象。
 * @returns 小游戏宿主对象；未检测到时返回 `null`。
 */
export function tryResolveMiniGameHost(explicit?: MiniGameHost | null): MiniGameHost | null {
    if (explicit && typeof explicit === "object") {
        return explicit;
    }

    const g = globalThis as Record<string, unknown>;
    for (const candidateKey of ["wx", "tt", "ks", "qg", "my"]) {
        const candidate = g[candidateKey];
        if (candidate && typeof candidate === "object") {
            return candidate as MiniGameHost;
        }
    }

    return null;
}

/**
 * 解析小游戏宿主对象，若当前环境不存在任何小游戏宿主则抛出明确异常。
 * @param explicit 可选显式传入的小游戏宿主对象。
 * @returns 可用的小游戏宿主对象。
 */
export function resolveMiniGameHost(explicit?: MiniGameHost | null): MiniGameHost {
    const host = tryResolveMiniGameHost(explicit);
    if (!host) {
        throw new FlFrameworkException(
            "MiniGame host (wx / tt / ks / qg) is not available. Pass host explicitly in adapter options."
        );
    }
    return host;
}
