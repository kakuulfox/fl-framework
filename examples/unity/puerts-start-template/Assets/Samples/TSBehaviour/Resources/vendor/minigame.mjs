import './text-encoding-shim';
import { FlFrameworkException, http, storage, FLFrameworkLaunch, TimerModule, asset, AudioModule, net, StorageModule } from './fl-framework.mjs';

/**
 * 按“显式注入 > `globalThis.wx` > `globalThis.tt` > `globalThis.ks` > `globalThis.qg`”顺序解析小游戏全局宿主对象。
 * @param explicit 可选显式传入的小游戏宿主对象。
 * @returns 小游戏宿主对象；未检测到时返回 `null`。
 */
function tryResolveMiniGameHost(explicit) {
    if (explicit && typeof explicit === "object") {
        return explicit;
    }
    const g = globalThis;
    for (const candidateKey of ["wx", "tt", "ks", "qg", "my"]) {
        const candidate = g[candidateKey];
        if (candidate && typeof candidate === "object") {
            return candidate;
        }
    }
    return null;
}
/**
 * 解析小游戏宿主对象，若当前环境不存在任何小游戏宿主则抛出明确异常。
 * @param explicit 可选显式传入的小游戏宿主对象。
 * @returns 可用的小游戏宿主对象。
 */
function resolveMiniGameHost(explicit) {
    const host = tryResolveMiniGameHost(explicit);
    if (!host) {
        throw new FlFrameworkException("MiniGame host (wx / tt / ks / qg) is not available. Pass host explicitly in adapter options.");
    }
    return host;
}

/**
 * 基于微信/抖音小游戏 `wx.request` / `tt.request` 的 HTTP 传输后端实现。
 * 支持 `RequestTask.abort()` 取消在途请求、JSON 自动解析回退以及超时/中断错误码精确映射。
 */
class MiniGameHttpTransportBackend {
    _options;
    constructor(_options = {}) {
        this._options = _options;
    }
    /**
     * 发送单次小游戏 HTTP 请求。
     * @param request 归一化请求描述。
     * @returns 支持取消的传输执行句柄。
     */
    send(request) {
        const host = tryResolveMiniGameHost(this._options.host);
        if (!host || typeof host.request !== "function") {
            return {
                promise: Promise.resolve({
                    status: http.HttpCodeEnum.ResponseError,
                    httpStatus: 0,
                    statusText: "MiniGame host.request is not available in current runtime.",
                    headers: {},
                    data: null
                })
            };
        }
        let task;
        let settled = false;
        const promise = new Promise((resolve) => {
            const responseType = request.responseType || "json";
            const requestHeaders = { ...(request.headers || {}) };
            let payload = request.body;
            if (payload != null) {
                const isBinary = payload instanceof ArrayBuffer || ArrayBuffer.isView(payload);
                if (ArrayBuffer.isView(payload)) {
                    payload = payload.byteOffset === 0 && payload.byteLength === payload.buffer.byteLength
                        ? payload.buffer
                        : payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength);
                }
                if (isBinary) {
                    if (!hasHeaderCaseInsensitive(requestHeaders, "Content-Type")) {
                        requestHeaders["Content-Type"] = "application/octet-stream";
                    }
                }
                else if (typeof payload === "object") {
                    if (!hasHeaderCaseInsensitive(requestHeaders, "Content-Type")) {
                        requestHeaders["Content-Type"] = "application/json;charset=UTF-8";
                    }
                }
            }
            try {
                task = host.request({
                    url: request.url,
                    method: request.method || "GET",
                    data: payload,
                    header: requestHeaders,
                    timeout: request.timeoutMs > 0 ? request.timeoutMs : undefined,
                    dataType: responseType === "json" ? "json" : "其他",
                    responseType: responseType === "arraybuffer" ? "arraybuffer" : "text",
                    success: (res) => {
                        if (settled) {
                            return;
                        }
                        settled = true;
                        const statusCode = typeof res?.statusCode === "number" ? res.statusCode : 200;
                        const isOk = statusCode >= 200 && statusCode < 300;
                        let parsedData = res?.data ?? null;
                        let parseFailed = false;
                        if (responseType === "json" && typeof parsedData === "string") {
                            const trimmed = parsedData.trim();
                            if (trimmed.length === 0) {
                                parsedData = null;
                            }
                            else {
                                try {
                                    parsedData = JSON.parse(trimmed);
                                }
                                catch {
                                    parseFailed = true;
                                }
                            }
                        }
                        resolve({
                            status: !isOk
                                ? http.HttpCodeEnum.StatusError
                                : parseFailed
                                    ? http.HttpCodeEnum.ResponseError
                                    : http.HttpCodeEnum.SUCCESS,
                            httpStatus: statusCode,
                            statusText: parseFailed
                                ? "Invalid JSON response."
                                : (res?.errMsg ?? (isOk ? "OK" : `HTTP ${statusCode}`)),
                            headers: normalizeHeaders(res?.header),
                            data: parsedData
                        });
                    },
                    fail: (err) => {
                        if (settled) {
                            return;
                        }
                        settled = true;
                        const errMsg = err?.errMsg ?? "MiniGame request failed.";
                        const lower = errMsg.toLowerCase();
                        const status = lower.includes("abort")
                            ? http.HttpCodeEnum.AbortError
                            : lower.includes("timeout") || lower.includes("time out")
                                ? http.HttpCodeEnum.TimeOutError
                                : http.HttpCodeEnum.ResponseError;
                        resolve({
                            status,
                            httpStatus: 0,
                            statusText: errMsg,
                            headers: {},
                            data: null
                        });
                    }
                });
            }
            catch (error) {
                if (!settled) {
                    settled = true;
                    resolve({
                        status: http.HttpCodeEnum.ResponseError,
                        httpStatus: 0,
                        statusText: error instanceof Error ? error.message : String(error),
                        headers: {},
                        data: null
                    });
                }
            }
        });
        return {
            promise,
            abort: () => {
                if (task && typeof task.abort === "function") {
                    task.abort();
                }
            }
        };
    }
}
function hasHeaderCaseInsensitive(headers, targetKey) {
    const lowerTarget = targetKey.toLowerCase();
    return Object.keys(headers).some((key) => key.toLowerCase() === lowerTarget);
}
function normalizeHeaders(raw) {
    const result = {};
    if (!raw || typeof raw !== "object") {
        return result;
    }
    for (const [key, value] of Object.entries(raw)) {
        if (value != null) {
            result[key] = String(value);
        }
    }
    return result;
}

/**
 * 基于微信/抖音小游戏独立 `SocketTask` 的网络传输实现。
 * 支持多通道并发连接（不污染全局单连接回调），并自动将 `Uint8Array` 视图安全切片为紧凑 `ArrayBuffer`。
 */
class MiniGameNetSocket {
    _address;
    _protocols;
    _options;
    _socketTask = null;
    _isConnected = false;
    _isDisposed = false;
    _onOpen = null;
    _onMessage = null;
    _onClose = null;
    _onError = null;
    constructor(_address, _protocols, _options = {}) {
        this._address = _address;
        this._protocols = _protocols;
        this._options = _options;
    }
    /** 当前底层连接是否处于已建立状态。 */
    get isConnected() {
        return this._isConnected;
    }
    /**
     * 初始化底层事件回调。
     * @param onOpen 连接打开回调。
     * @param onMessage 消息接收回调。
     * @param onClose 连接关闭回调。
     * @param onError 连接错误回调。
     */
    initHandler(onOpen, onMessage, onClose, onError) {
        this._onOpen = onOpen ?? null;
        this._onMessage = onMessage ?? null;
        this._onClose = onClose ?? null;
        this._onError = onError ?? null;
    }
    /**
     * 初始化二进制接收格式（小游戏 `SocketTask` 原生直接派发 `ArrayBuffer`）。
     * @param _binaryType 二进制类型提示。
     */
    initBinaryType(_binaryType) {
    }
    /**
     * 发起异步 WebSocket 连接。
     * @returns 握手成功返回 `true`，失败返回 `false`。
     */
    connectAsync() {
        if (this._isDisposed) {
            return Promise.resolve(false);
        }
        const host = resolveMiniGameHost(this._options.host);
        if (typeof host.connectSocket !== "function") {
            throw new FlFrameworkException("MiniGame host.connectSocket is not available.");
        }
        const protocols = typeof this._protocols === "string"
            ? [this._protocols]
            : Array.isArray(this._protocols)
                ? [...this._protocols]
                : undefined;
        return new Promise((resolve) => {
            let handshakeSettled = false;
            const settleHandshake = (ok) => {
                if (handshakeSettled) {
                    return;
                }
                handshakeSettled = true;
                resolve(ok);
            };
            let task;
            try {
                task = host.connectSocket({
                    url: this._address,
                    protocols,
                    multiple: true,
                    fail: (err) => {
                        this._isConnected = false;
                        this._onError?.(err);
                        settleHandshake(false);
                    }
                });
            }
            catch (error) {
                this._isConnected = false;
                this._onError?.(error);
                settleHandshake(false);
                return;
            }
            if (!task) {
                settleHandshake(false);
                return;
            }
            this._socketTask = task;
            task.onOpen((res) => {
                if (this._isDisposed || this._socketTask !== task) {
                    try {
                        task.close({ code: 1000, reason: "disposed" });
                    }
                    catch {
                    }
                    settleHandshake(false);
                    return;
                }
                this._isConnected = true;
                this._onOpen?.(res);
                settleHandshake(true);
            });
            task.onMessage((res) => {
                if (this._isDisposed || this._socketTask !== task) {
                    return;
                }
                this._onMessage?.(res?.data);
            });
            task.onError((err) => {
                if (this._isDisposed || this._socketTask !== task) {
                    return;
                }
                this._isConnected = false;
                this._onError?.(err);
                if (!handshakeSettled) {
                    settleHandshake(false);
                }
            });
            task.onClose((res) => {
                if (this._isDisposed || this._socketTask !== task) {
                    return;
                }
                const wasConnected = this._isConnected;
                this._isConnected = false;
                if (!handshakeSettled) {
                    settleHandshake(false);
                    return;
                }
                if (wasConnected) {
                    this._onClose?.(res);
                }
            });
        });
    }
    /**
     * 发送字符串或二进制消息帧。
     * @param data 待发送数据。
     */
    send(data) {
        if (!this._socketTask || !this._isConnected) {
            throw new FlFrameworkException("MiniGameNetSocket is not connected.");
        }
        const normalizedPayload = toMiniGameSendPayload(data);
        this._socketTask.send({
            data: normalizedPayload,
            fail: (err) => {
                this._onError?.(err);
            }
        });
    }
    /**
     * 主动关闭当前 `SocketTask`。
     */
    close() {
        this._isConnected = false;
        const task = this._socketTask;
        if (!task) {
            return;
        }
        this._socketTask = null;
        try {
            task.close({ code: 1000, reason: "client-close" });
        }
        catch {
        }
    }
    /**
     * 销毁连接对象并解绑全部上层处理器。
     */
    shutDown() {
        this._isDisposed = true;
        this._onOpen = null;
        this._onMessage = null;
        this._onClose = null;
        this._onError = null;
        this.close();
    }
}
/**
 * 创建可直接注入 `NetworkModule.setSocketFactory` 的小游戏 `SocketTask` 工厂函数。
 * @param options 可选宿主配置。
 * @returns `NetSocketFactory` 工厂函数。
 */
function createMiniGameSocketFactory(options) {
    return (address, protocols) => new MiniGameNetSocket(address, protocols, options);
}
function toMiniGameSendPayload(data) {
    if (typeof data === "string") {
        return data;
    }
    if (data instanceof ArrayBuffer) {
        return data;
    }
    if (ArrayBuffer.isView(data)) {
        if (data.byteOffset === 0 && data.byteLength === data.buffer.byteLength && data.buffer instanceof ArrayBuffer) {
            return data.buffer;
        }
        return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
    }
    return String(data);
}

/**
 * 基于微信/抖音小游戏 `getStorageSync` / `setStorageSync` / `getStorageInfoSync().keys` 的存储后端。
 * 彻底解决小游戏模拟 `localStorage` 缺少 `key(i)` 导致 `StorageModule.clearScope()` 无法遍历键列表的问题。
 */
class MiniGameStorageBackend {
    _options;
    _memoryFallback = new storage.MemoryStorageBackend();
    constructor(_options = {}) {
        this._options = _options;
    }
    /**
     * 读取指定键的字符串值。
     * @param key 完整存储键。
     * @returns 字符串值，不存在时返回 `null`。
     */
    getItem(key) {
        const host = this.resolveValidHost();
        if (!host) {
            return this.resolveMemory()?.getItem(key) ?? null;
        }
        try {
            const value = host.getStorageSync(key);
            if (value === undefined || value === null || value === "") {
                if (value === "") {
                    const keys = this.readHostKeys(host);
                    return keys.includes(key) ? "" : null;
                }
                return null;
            }
            return typeof value === "string" ? value : JSON.stringify(value);
        }
        catch {
            return null;
        }
    }
    /**
     * 写入指定键的字符串值。
     * @param key 完整存储键。
     * @param value 待存储文本。
     */
    setItem(key, value) {
        const host = this.resolveValidHost();
        if (!host) {
            this.resolveMemory()?.setItem(key, value);
            return;
        }
        host.setStorageSync(key, value);
    }
    /**
     * 删除指定键。
     * @param key 完整存储键。
     */
    removeItem(key) {
        const host = this.resolveValidHost();
        if (!host) {
            this.resolveMemory()?.removeItem(key);
            return;
        }
        host.removeStorageSync?.(key);
    }
    /**
     * 清空全部存储内容。
     */
    clear() {
        const host = this.resolveValidHost();
        if (!host) {
            this.resolveMemory()?.clear();
            return;
        }
        host.clearStorageSync?.();
    }
    /**
     * 获取当前小游戏存储中的全部键名列表。
     * @returns 全部键名数组。
     */
    getAllKeys() {
        const host = this.resolveValidHost();
        if (!host) {
            return this.resolveMemory()?.getAllKeys() ?? [];
        }
        return this.readHostKeys(host);
    }
    readHostKeys(host) {
        try {
            const info = host.getStorageInfoSync?.();
            if (Array.isArray(info?.keys)) {
                return [...info.keys];
            }
        }
        catch {
        }
        return [];
    }
    resolveValidHost() {
        const host = tryResolveMiniGameHost(this._options.host);
        if (host && typeof host.getStorageSync === "function" && typeof host.setStorageSync === "function") {
            return host;
        }
        return null;
    }
    resolveMemory() {
        return this._options.fallbackToMemory === false ? null : this._memoryFallback;
    }
}

/**
 * 将微信/抖音小游戏前后台切换、系统音频打断（来电/激励广告）及低内存告警自动桥接到框架模块。
 * @param options 生命周期桥接参数。
 * @returns 可解绑的订阅句柄。
 */
function bindMiniGameLifecycle(options = {}) {
    const host = tryResolveMiniGameHost(options.host);
    if (!host) {
        return {
            dispose() {
            }
        };
    }
    let disposed = false;
    let isVisible = true;
    let isAudioInterrupted = false;
    let pausedTimerByHide = false;
    const syncAudioFocus = () => {
        const audioMod = options.audioModule !== undefined
            ? options.audioModule
            : (FLFrameworkLaunch.hasModule(AudioModule) ? FLFrameworkLaunch.getModule(AudioModule) : null);
        audioMod?.setAppFocused(isVisible && !isAudioInterrupted);
    };
    const handleShow = (res) => {
        if (disposed) {
            return;
        }
        isVisible = true;
        isAudioInterrupted = false;
        syncAudioFocus();
        if (options.pauseTimersOnHide && pausedTimerByHide) {
            pausedTimerByHide = false;
            const timerMod = options.timerModule !== undefined
                ? options.timerModule
                : (FLFrameworkLaunch.hasModule(TimerModule) ? FLFrameworkLaunch.getModule(TimerModule) : null);
            timerMod?.resume();
        }
        options.onShow?.(res);
    };
    const handleHide = () => {
        if (disposed) {
            return;
        }
        isVisible = false;
        syncAudioFocus();
        if (options.pauseTimersOnHide) {
            const timerMod = options.timerModule !== undefined
                ? options.timerModule
                : (FLFrameworkLaunch.hasModule(TimerModule) ? FLFrameworkLaunch.getModule(TimerModule) : null);
            if (timerMod && !timerMod.isPaused) {
                pausedTimerByHide = true;
                timerMod.pause();
            }
        }
        options.onHide?.();
    };
    const handleAudioInterruptionBegin = () => {
        if (disposed) {
            return;
        }
        isAudioInterrupted = true;
        syncAudioFocus();
    };
    const handleAudioInterruptionEnd = () => {
        if (disposed) {
            return;
        }
        isAudioInterrupted = false;
        syncAudioFocus();
    };
    const handleMemoryWarning = (res) => {
        if (disposed) {
            return;
        }
        const rawLevel = typeof res?.level === "number" ? res.level : undefined;
        const criticalThreshold = options.criticalMemoryWarningLevel ?? 15;
        const cleanupLevel = rawLevel !== undefined && rawLevel >= criticalThreshold
            ? "critical"
            : "warning";
        if (options.cleanupAssetsOnMemoryWarning ?? true) {
            const assetMod = options.assetModule !== undefined
                ? options.assetModule
                : (FLFrameworkLaunch.hasModule(asset.FLAssetModule)
                    ? FLFrameworkLaunch.getModule(asset.FLAssetModule)
                    : null);
            try {
                assetMod?.runLowMemoryCleanup(cleanupLevel);
            }
            catch {
                // Keep lifecycle resilient even if asset module is tearing down.
            }
        }
        options.onMemoryWarning?.(cleanupLevel, rawLevel);
    };
    host.onShow?.(handleShow);
    host.onHide?.(handleHide);
    host.onAudioInterruptionBegin?.(handleAudioInterruptionBegin);
    host.onAudioInterruptionEnd?.(handleAudioInterruptionEnd);
    host.onMemoryWarning?.(handleMemoryWarning);
    return {
        dispose() {
            if (disposed) {
                return;
            }
            disposed = true;
            host.offShow?.(handleShow);
            host.offHide?.(handleHide);
            host.offAudioInterruptionBegin?.(handleAudioInterruptionBegin);
            host.offAudioInterruptionEnd?.(handleAudioInterruptionEnd);
            host.offMemoryWarning?.(handleMemoryWarning);
        }
    };
}

/**
 * 按需为当前进程安装微信/抖音小游戏传输、存储与生命周期适配（在非小游戏 H5/Native 环境下若未显式传入 `host` 则安全空转返回 `installed: false`）。
 * @param options 装配选项。
 * @returns 安装结果与生命周期解绑句柄。
 */
function installMiniGameAdapters(options = {}) {
    const host = tryResolveMiniGameHost(options.host);
    if (!host) {
        return {
            installed: false,
            host: null,
            lifecycle: null,
            dispose() {
            }
        };
    }
    if (options.bindHttp ?? true) {
        const httpModule = FLFrameworkLaunch.getModule(http.HttpModule);
        httpModule.setTransportBackend(new MiniGameHttpTransportBackend({ host }));
    }
    if (options.bindNetworkSocket ?? true) {
        const networkModule = FLFrameworkLaunch.getModule(net.NetworkModule);
        networkModule.setSocketFactory(createMiniGameSocketFactory({ host }));
    }
    if (options.bindStorage ?? true) {
        const storageModule = FLFrameworkLaunch.getModule(StorageModule);
        storageModule.setBackend(new MiniGameStorageBackend({ host }));
    }
    let lifecycle = null;
    if (options.bindLifecycle ?? true) {
        const lifecycleOpts = typeof options.bindLifecycle === "object" ? options.bindLifecycle : {};
        lifecycle = bindMiniGameLifecycle({
            ...lifecycleOpts,
            host
        });
    }
    return {
        installed: true,
        host,
        lifecycle,
        dispose() {
            lifecycle?.dispose();
        }
    };
}

export { MiniGameHttpTransportBackend, MiniGameNetSocket, MiniGameStorageBackend, bindMiniGameLifecycle, createMiniGameSocketFactory, installMiniGameAdapters, resolveMiniGameHost, tryResolveMiniGameHost };
