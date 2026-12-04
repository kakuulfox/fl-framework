import * as fl from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import {
    MiniGameHost,
    MiniGameSocketTask,
    resolveMiniGameHost
} from "../minigame-types";

/**
 * 小游戏 WebSocket `SocketTask` 工厂配置。
 */
export interface MiniGameSocketOptions {
    /** 可选显式注入的小游戏宿主对象（如 `wx` 或 `tt`）。 */
    host?: MiniGameHost | null;
}

/**
 * 基于微信/抖音小游戏独立 `SocketTask` 的网络传输实现。
 * 支持多通道并发连接（不污染全局单连接回调），并自动将 `Uint8Array` 视图安全切片为紧凑 `ArrayBuffer`。
 */
export class MiniGameNetSocket implements fl.net.INetSocket {
    private _socketTask: MiniGameSocketTask | null = null;
    private _isConnected = false;
    private _isDisposed = false;

    private _onOpen: ((data?: unknown) => void) | null = null;
    private _onMessage: ((data: unknown) => void) | null = null;
    private _onClose: ((data?: unknown) => void) | null = null;
    private _onError: ((data?: unknown) => void) | null = null;

    constructor(
        private readonly _address: string,
        private readonly _protocols?: string | string[],
        private readonly _options: MiniGameSocketOptions = {}
    ) {
    }

    /** 当前底层连接是否处于已建立状态。 */
    public get isConnected(): boolean {
        return this._isConnected;
    }

    /**
     * 初始化底层事件回调。
     * @param onOpen 连接打开回调。
     * @param onMessage 消息接收回调。
     * @param onClose 连接关闭回调。
     * @param onError 连接错误回调。
     */
    public initHandler(
        onOpen?: (data: unknown) => void,
        onMessage?: (data: unknown) => void,
        onClose?: (data: unknown) => void,
        onError?: (data: unknown) => void
    ): void {
        this._onOpen = onOpen ?? null;
        this._onMessage = onMessage ?? null;
        this._onClose = onClose ?? null;
        this._onError = onError ?? null;
    }

    /**
     * 初始化二进制接收格式（小游戏 `SocketTask` 原生直接派发 `ArrayBuffer`）。
     * @param _binaryType 二进制类型提示。
     */
    public initBinaryType(_binaryType?: unknown): void {
    }

    /**
     * 发起异步 WebSocket 连接。
     * @returns 握手成功返回 `true`，失败返回 `false`。
     */
    public connectAsync(): Promise<boolean> {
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

        return new Promise<boolean>((resolve) => {
            let handshakeSettled = false;
            const settleHandshake = (ok: boolean): void => {
                if (handshakeSettled) {
                    return;
                }
                handshakeSettled = true;
                resolve(ok);
            };

            let task: MiniGameSocketTask;
            try {
                task = host.connectSocket!({
                    url: this._address,
                    protocols,
                    multiple: true,
                    fail: (err) => {
                        this._isConnected = false;
                        this._onError?.(err);
                        settleHandshake(false);
                    }
                });
            } catch (error) {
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
                    } catch {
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
    public send(data: fl.net.NetDataType): void {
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
    public close(): void {
        this._isConnected = false;
        const task = this._socketTask;
        if (!task) {
            return;
        }
        this._socketTask = null;
        try {
            task.close({ code: 1000, reason: "client-close" });
        } catch {
        }
    }

    /**
     * 销毁连接对象并解绑全部上层处理器。
     */
    public shutDown(): void {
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
export function createMiniGameSocketFactory(options?: MiniGameSocketOptions): fl.net.NetSocketFactory {
    return (address: string, protocols?: string | string[]) => new MiniGameNetSocket(address, protocols, options);
}

function toMiniGameSendPayload(data: fl.net.NetDataType): string | ArrayBuffer {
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
        return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    }
    return String(data);
}
