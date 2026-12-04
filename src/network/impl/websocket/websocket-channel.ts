/*
 * @Author: Feeling
 * @Date: 2025-06-27 16:15:23
 * @LastEditTime: 2026-11-24
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\network\impl\websocket\websocket-channel.ts
 * @Description: 面向完整数据帧（WebSocket / 小游戏 SocketTask 等）的网络通道实现。
 */

import { FlFrameworkException } from "../../../base/framework/core/fl-framework-exception";
import { ReferencePool } from "../../../base/reference-pool/reference-pool";
import { NetChannelCloseSource } from "../../enum/net-channel-close-source";
import { NetChannelState } from "../../enum/net-channel-state";
import { NetCloseEventLike, NetDataType } from "../../enum/net-enum";
import { NetworkErrorCodeEnum } from "../../enum/network-error-code-enum";
import { INetChannelHelper } from "../../interface/i-net-channel-helper";
import { INetSocket, NetSocketFactory } from "../../interface/i-net-socket";
import { NetChannelBase } from "../net-channel-base";
import { NetRequestObject } from "../net-request-object";
import { NetResponseObject } from "../net-response-object";
import { WebNetSocket } from "./web-net-socket";

/**
 * 面向完整消息边界的数据包网络通道实现。
 * 默认使用 `WebNetSocket`，也可通过 `socketFactory` 注入微信/抖音小游戏 `SocketTask` 或自定义跨引擎传输层。
 */
export class WebSocketChannel extends NetChannelBase {
    protected readonly _socketFactory: NetSocketFactory;

    constructor(
        channelId: number,
        networkChannelHelper: INetChannelHelper,
        rpcTimeout = 5000,
        socketFactory?: NetSocketFactory
    ) {
        super(channelId, networkChannelHelper, rpcTimeout);
        this._socketFactory = socketFactory ?? ((address, protocols) => new WebNetSocket(address, protocols));
    }

    /**
     * 连接到目标地址。
     * @param address 网络地址。
     * @param protocols 可选子协议。
     * @returns 连接是否成功建立。
     */
    override async connect(address: string, protocols?: string | string[]): Promise<boolean> {
        if (this.isConnecting) {
            return false;
        }
        this.isConnecting = true;
        const canConnect = await super.connect(address, protocols);
        if (this._isDestroyed || this.state === NetChannelState.Destroyed) {
            this.isConnecting = false;
            return false;
        }
        if (!canConnect) {
            this.isConnecting = false;
            this.setState(NetChannelState.Disconnected);
            return false;
        }

        try {
            this.socket = this._socketFactory(address, protocols);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.setState(NetChannelState.Disconnected);
            this.isConnecting = false;
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SocketError, errorMessage);
                return false;
            }
            throw error;
        }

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
        this.socket.initHandler?.(undefined, this._onMessage.bind(this), this._onClose.bind(this));
        this._networkChannelHelper.prepareConnect();
        return this._connectAsync();
    }

    /**
     * 执行实际的异步连接流程。
     * @param userData 可选的连接附加数据。
     * @returns 连接是否成功。
     */
    private async _connectAsync(userData?: Object): Promise<boolean> {
        const socket = this.socket!;
        try {
            const connected = await socket.connectAsync();
            if (this._isDestroyed || this.state === NetChannelState.Destroyed) {
                this.isConnecting = false;
                if (socket) {
                    try {
                        socket.shutDown();
                    } catch {
                    }
                    try {
                        socket.close();
                    } catch {
                    }
                }
                if (this.socket === socket) {
                    this.socket = null;
                }
                return false;
            }
            if (!connected) {
                this.isConnecting = false;
                this.setState(NetChannelState.Disconnected);
                const isStillCurrentSocket = this.socket === socket;
                if (isStillCurrentSocket && socket) {
                    try {
                        socket.shutDown();
                    } catch {
                    }
                    try {
                        socket.close();
                    } catch {
                    }
                    this.socket = null;
                    this.onNetChannelError?.(this, NetworkErrorCodeEnum.ConnectError, "Connect failure.");
                }
                return false;
            }
            return this._onConnected(userData);
        } catch (error) {
            this.isConnecting = false;
            if (!this._isDestroyed && this.state !== NetChannelState.Destroyed) {
                this.setState(NetChannelState.Disconnected);
            }
            if (socket && (this.socket === socket || this._isDestroyed || this.state === NetChannelState.Destroyed)) {
                try {
                    socket.shutDown();
                } catch {
                }
                try {
                    socket.close();
                } catch {
                }
                if (this.socket === socket) {
                    this.socket = null;
                }
            }
            if (this._isDestroyed || this.state === NetChannelState.Destroyed) {
                return false;
            }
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
    protected _onConnected(userData?: Object): boolean {
        this.isConnecting = false;
        const socket = this.socket;
        if (!socket || !socket.isConnected) {
            this.active = false;
            this.setState(NetChannelState.Disconnected);
            return false;
        }

        this.sendMsgCount = 0;
        this.receiveMsgCount = 0;
        this._releasePendingSendRequests();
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
            const data = this._transformOutgoingPacket(this._sendStream.getNetData()!);
            this.socket!.send(data);
            return serializeResult;
        } finally {
            this._sendStream.reset();
        }
    }

    /**
     * 对序列化完成的单条逻辑包做传输层封装（子类如 `StreamNetChannel` 可在此添加长度包头）。
     * @param packetData 逻辑数据包。
     * @returns 交给底层 Socket 发送的数据。
     */
    protected _transformOutgoingPacket(packetData: NetDataType): NetDataType {
        return packetData;
    }

    /**
     * 接收底层 Socket 回调的原始数据（子类如 `StreamNetChannel` 可覆写做粘包/半包拆帧）。
     * @param rawData 原始网络数据。
     */
    protected _onMessage(rawData: NetDataType): void {
        this._dispatchCompletePacket(rawData);
    }

    /**
     * 处理一条已具备完整边界的逻辑数据包。
     * @param data 完整数据包字节或文本。
     */
    protected _dispatchCompletePacket(data: NetDataType): void {
        let messageObject: NetResponseObject | null = null;
        let enqueued = false;
        try {
            this.receiveMsgCount++;
            let processSuccess = this._networkChannelHelper.deserializeMessageHeader(data);
            if (processSuccess) {
                let payloadData: NetDataType | null = data;
                if (this.messageReceiveHeaderHandler) {
                    payloadData = this.messageReceiveHeaderHandler.bodyData;
                    if (!this.messageReceiveHeaderHandler.errorCode && this.messageReceiveHeaderHandler.isCompressed && this.messageDecompressHandler) {
                        payloadData = this.messageDecompressHandler.handler(payloadData as NetDataType);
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
                    processSuccess = this._networkChannelHelper.deserializeMessageBody(payloadData as NetDataType, messageObject);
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
     * 处理底层连接关闭事件。
     * @param ev 关闭事件对象。
     */
    protected _onClose(ev?: NetCloseEventLike): void {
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

        if (wasConnecting || wasActive) {
            this.onNetChannelError?.(this, closeErrorCode, closeReason);
        }

        this.onNetChannelClosed?.(this);
    }

    /**
     * 获取通道是否已关闭。
     */
    protected get isClosed(): boolean {
        return !this.socket || !this.socket.isConnected;
    }
}
