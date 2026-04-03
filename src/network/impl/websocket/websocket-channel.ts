/*
 * @Author: Feeling
 * @Date: 2025-06-27 16:15:23
 * @LastEditTime: 2026-03-24 18:21:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\impl\websocket\websocket-channel.ts
 * @Description: WebSocket 通道实现。
 */

import { FlFrameworkException } from "../../../base/framework/core/fl-framework-exception";
import { ReferencePool } from "../../../base/reference-pool/reference-pool";
import { NetChannelCloseSource } from "../../enum/net-channel-close-source";
import { NetChannelState } from "../../enum/net-channel-state";
import { NetDataType } from "../../enum/net-enum";
import { NetworkErrorCodeEnum } from "../../enum/network-error-code-enum";
import { NetChannelBase } from "../net-channel-base";
import { NetRequestObject } from "../net-request-object";
import { NetResponseObject } from "../net-response-object";
import { WebNetSocket } from "./web-net-socket";

/**
 * WebSocket 网络通道实现。
 * 基于浏览器或运行时提供的 WebSocket 对象完成连接、收发包与关闭处理。
 */
export class WebSocketChannel extends NetChannelBase {
    /**
     * 连接到目标 WebSocket 地址。
     * @param address WebSocket 地址。
     * @param protocols 可选子协议。
     * @returns 连接是否成功建立。
     */
    override async connect(address: string, protocols?: string | string[]): Promise<boolean> {
        if (this.isConnecting) {
            return false;
        }
        this.isConnecting = true;
        const canConnect = await super.connect(address, protocols);
        if (!canConnect) {
            this.isConnecting = false;
            this.setState(NetChannelState.Disconnected);
            return false;
        }
        this.socket = new WebNetSocket(address, protocols);
        if (!this.socket) {
            const errorMessage = "Initialize network channel failure.";
            this.setState(NetChannelState.Disconnected);
            this.isConnecting = false;
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SocketError, errorMessage);
                return false;
            }
            throw new FlFrameworkException(errorMessage);
        }
        this.socket.initBinaryType(this._networkChannelHelper.binaryType);
        this.socket.initHandler(null, this._onMessage.bind(this), this._onClose.bind(this));
        this._networkChannelHelper.prepareConnect();
        return this._connectAsync();
    }

    /**
     * 执行实际的异步连接流程。
     * @param userData 可选的连接附加数据。
     * @returns 连接是否成功。
     */
    private async _connectAsync(userData?: Object): Promise<boolean> {
        try {
            const socket: WebNetSocket = this.socket as WebNetSocket;
            const connected = await socket.connectAsync();
            if (!connected) {
                this.isConnecting = false;
                this.setState(NetChannelState.Disconnected);
                if (this.socket) {
                    this.onNetChannelError?.(this, NetworkErrorCodeEnum.ConnectError, "Connect failure.");
                }
                return false;
            }
            return this._onConnected(userData);
        } catch (error) {
            this.isConnecting = false;
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.ConnectError, error instanceof Error ? error.message : String(error));
                return false;
            }
            throw error;
        }
    }

    /**
     * 处理连接成功后的状态初始化。
     * @param userData 可选的连接附加数据。
     * @returns 初始化是否成功。
     */
    private _onConnected(userData?: Object): boolean {
        this.isConnecting = false;
        const socket: WebNetSocket = this.socket as WebNetSocket;
        if (!socket || !socket.isConnected) {
            this.active = false;
            this.setState(NetChannelState.Disconnected);
            return false;
        }

        this.sendMsgCount = 0;
        this.receiveMsgCount = 0;
        this._sendMessagePoolQueue.clear();
        this._setLastCloseSource(NetChannelCloseSource.None);
        this.setState(NetChannelState.Connected);
        this.onNetChannelConnected?.(this, userData);
        this.active = true;
        return true;
    }

    /**
     * 处理单条发送请求。
     * @param request 待发送请求对象。
     * @returns 是否发送成功。
     */
    protected override _processSendMessage(request: NetRequestObject): boolean {
        if (this.isClosed) {
            this.active = false;
            this.onNetChannelError?.(this, NetworkErrorCodeEnum.SendError, "net channel is closed");
            return false;
        }

        try {
            const serializeResult = super._processSendMessage(request);
            if (!serializeResult) {
                throw new FlFrameworkException("serialize message error");
            }
            const socket: WebNetSocket = this.socket as WebNetSocket;
            const data = this._sendStream.getNetData();
            socket.send(data);
            return serializeResult;
        } finally {
            this._sendStream.reset();
        }
    }

    /**
     * 处理底层收到的网络数据。
     * @param data 原始网络数据。
     */
    private _onMessage(data: NetDataType): void {
        let messageObject: NetResponseObject = null;
        let enqueued = false;
        try {
            this.receiveMsgCount++;
            let processSuccess = this._networkChannelHelper.deserializeMessageHeader(data);
            if (processSuccess) {
                if (this.messageReceiveHeaderHandler) {
                    data = this.messageReceiveHeaderHandler.bodyData;
                    if (!this.messageReceiveHeaderHandler.errorCode && this.messageReceiveHeaderHandler.isCompressed && this.messageDecompressHandler) {
                        data = this.messageDecompressHandler.handler(data);
                    }
                }

                messageObject = NetResponseObject.create();
                let cmd = 0;
                if (this.messageReceiveHeaderHandler) {
                    cmd = this.messageReceiveHeaderHandler.id;
                    messageObject.setSequence(this.messageReceiveHeaderHandler.sequence);
                    messageObject.setRpcCallId(this.messageReceiveHeaderHandler.rpcCallId);
                    messageObject.setMessageType(this.messageReceiveHeaderHandler.messageType);
                    messageObject.setErrorCode(this.messageReceiveHeaderHandler.errorCode);
                    messageObject.setErrorMessage(this.messageReceiveHeaderHandler.errorMessage);
                }
                messageObject.messageId = cmd;
                if (!messageObject.getErrorCode()) {
                    processSuccess = this._networkChannelHelper.deserializeMessageBody(data, messageObject);
                    if (!processSuccess) {
                        this.onNetChannelError?.(this, NetworkErrorCodeEnum.DeserializeError, "message body is invalid.");
                        ReferencePool.release(messageObject);
                        return;
                    }
                }
                this._executionMessageLinkedList.addLast(messageObject);
                enqueued = true;
            } else {
                this.onNetChannelError?.(this, NetworkErrorCodeEnum.DeserializeError, "message header is invalid.");
            }
        } catch {
            if (messageObject && !enqueued) {
                ReferencePool.release(messageObject);
            }
            this.onNetChannelError?.(this, NetworkErrorCodeEnum.DeserializeError, "message body is invalid.");
        }
    }

    /**
     * 处理底层 WebSocket 关闭事件。
     * @param ev 关闭事件对象。
     */
    private _onClose(ev: CloseEvent): void {
        const wasConnecting = this.isConnecting;
        const wasActive = this.active;
        const closeReason = ev?.reason || (wasConnecting ? "Connection closed before connect completed." : "Network channel closed.");
        const closeErrorCode = wasConnecting ? NetworkErrorCodeEnum.ConnectClosed : NetworkErrorCodeEnum.ChannelClosed;

        this.isConnecting = false;
        this.active = false;
        this._setLastCloseSource(NetChannelCloseSource.Remote);
        this.setState(NetChannelState.Disconnected);
        this._resetChannelRuntimeState();
        this._clearWaitRequests();
        this._releasePendingSendRequests();
        this._releasePendingReceiveMessages();
        this.socket = null;

        if (wasConnecting) {
            this.onNetChannelError?.(this, closeErrorCode, closeReason);
        } else if (wasActive) {
            this.onNetChannelError?.(this, closeErrorCode, closeReason);
        }

        this.onNetChannelClosed?.(this);
    }

    /**
     * 获取通道是否已关闭。
     */
    private get isClosed(): boolean {
        return !this.socket || !this.socket.isConnected;
    }
}

