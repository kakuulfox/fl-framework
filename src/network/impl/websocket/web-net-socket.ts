/*
 * @Author: Feeling
 * @Date: 2025-06-27 16:01:44
 * @LastEditTime: 2026-11-24
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\network\impl\websocket\web-net-socket.ts
 * @Description: 默认宿主 WebSocket 封装实现
 */

import { FLAsyncTask } from "../../../base/fl-async-task-queue/fl-async-task";
import { FlFrameworkException } from "../../../base/framework/core/fl-framework-exception";
import { ReferencePool } from "../../../base/reference-pool/reference-pool";
import { NetBinaryType, NetCloseEventLike, NetDataType } from "../../enum/net-enum";
import { INetSocket } from "../../interface/i-net-socket";

export class WebNetSocket implements INetSocket {
    private _isConnecting: boolean = false;
    private _socket: any;
    private _connectTask: FLAsyncTask<boolean> | null = null;
    private _address: string;
    private _protocols?: string | string[];
    private _isConnected: boolean = false;
    private _binaryType: NetBinaryType = "arraybuffer";

    private _onMessage?: (data: any) => void;
    private _onClose?: (data: any) => void;
    private _onError?: (data: any) => void;
    private _onOpen?: (data: any) => void;

    constructor(address: string, protocols?: string | string[]) {
        this._address = address;
        this._protocols = protocols;
    }

    initHandler(onOpen?: (data: any) => void, onMessage?: (data: any) => void, onClose?: (data: any) => void, onError?: (data: any) => void): void {
        this._onOpen = onOpen;
        this._onMessage = onMessage;
        this._onClose = onClose;
        this._onError = onError;
    }

    initBinaryType(binaryType?: NetBinaryType): void {
        if (binaryType) {
            this._binaryType = binaryType;
        }
    }

    close(): void {
        this._isConnecting = false;
        this._finishConnectTask(false);
        if (!this._socket) {
            this._isConnected = false;
            return;
        }

        try {
            this._socket.close();
        } finally {
            this._socket.onopen = null;
            this._socket.onmessage = null;
            this._socket.onerror = null;
            this._socket.onclose = null;
            this._socket = null;
            this._isConnected = false;
        }
    }

    shutDown(): void {
        this._isConnecting = false;
        this._finishConnectTask(false);
        if (!this._socket) {
            this._isConnected = false;
            return;
        }

        this._socket.onopen = null;
        this._socket.onmessage = null;
        this._socket.onerror = null;
        this._socket.onclose = null;
        this._isConnected = false;
    }

    async connectAsync(): Promise<boolean> {
        const WebSocketCtor = (globalThis as { WebSocket?: typeof WebSocket }).WebSocket;
        if (typeof WebSocketCtor !== "function") {
            throw new FlFrameworkException(
                "Global WebSocket is not available in current runtime. Configure NetworkModule.setSocketFactory() or pass socketFactory in createNetChannel options."
            );
        }

        this._isConnecting = true;
        this._connectTask = FLAsyncTask.create<boolean>(false);
        this._socket = this._protocols !== undefined
            ? new WebSocketCtor(this._address, this._protocols)
            : new WebSocketCtor(this._address);
        this._socket.onopen = this.onOpen.bind(this);
        this._socket.onmessage = this.onMessage.bind(this);
        this._socket.onerror = this.onError.bind(this);
        this._socket.onclose = this.onClose.bind(this);
        try {
            this._socket.binaryType = this._binaryType;
        } catch {
            // Ignore custom socket implementations with read-only binaryType.
        }
        return this._connectTask.task;
    }

    private onOpen(ev: unknown): void {
        this._isConnecting = false;
        this._isConnected = true;
        this._finishConnectTask(true);
        this._onOpen?.(ev);
    }

    private onError(ev: unknown): void {
        this._isConnecting = false;
        this._isConnected = false;
        this._finishConnectTask(false);
        this._onError?.(ev);
    }

    private onMessage(ev: { data?: unknown }): void {
        this._onMessage?.(ev.data);
    }

    private onClose(ev: NetCloseEventLike): void {
        const wasConnecting = this._isConnecting;
        this._isConnecting = false;
        this._isConnected = false;
        if (wasConnecting) {
            this._finishConnectTask(false);
        }
        if (this._socket) {
            this._socket.onopen = null;
            this._socket.onmessage = null;
            this._socket.onerror = null;
            this._socket.onclose = null;
            this._socket = null;
        }
        this._onClose?.(ev);
    }

    public send(data: NetDataType): void {
        this._socket?.send(data);
    }

    public get isConnected(): boolean {
        return this._isConnected;
    }

    private _finishConnectTask(result: boolean): void {
        if (!this._connectTask) {
            return;
        }

        this._connectTask.finish(true, result);
        ReferencePool.release(this._connectTask);
        this._connectTask = null;
    }
}
