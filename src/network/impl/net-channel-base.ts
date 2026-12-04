import { FlFrameworkException } from "../../base/framework/core/fl-framework-exception";
import { FLFrameworkLinkedList } from "../../base/framework/core/fl-framework-linkedlist";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { FLLogger } from "../../base/fl-logger";

import { Queue } from "../../util/queue";

import { AddressFamily } from "../enum/address-family";
import { NetChannelCloseSource } from "../enum/net-channel-close-source";
import { NetChannelState } from "../enum/net-channel-state";
import { MessageHandlerType } from "../enum/net-enum";
import { NetMessageType } from "../enum/net-message-type";
import { NetworkErrorCodeEnum } from "../enum/network-error-code-enum";

import { IMessageCompressHandler } from "../interface/handler/i-message-compress-handler";
import { IMessageDecompressHandler } from "../interface/handler/i-message-decompress-handler";
import { IMessageHeartbeatHandler } from "../interface/handler/i-message-heartbeat-handler";
import { IMessageReceiveBodyHandler } from "../interface/handler/i-message-receive-body-handler";
import { IMessageReceiveHeaderHandler } from "../interface/handler/i-message-receive-header-handler";
import { IMessageSendBodyHandler } from "../interface/handler/i-message-send-body-handler";
import { IMessageSendHandler } from "../interface/handler/i-message-send-handler";

import { INetChannel } from "../interface/i-net-channel";
import { INetChannelHelper } from "../interface/i-net-channel-helper";
import { INetRpcRequest } from "../interface/i-net-rpc-request";
import { INetSocket } from "../interface/i-net-socket";
import { IMessage } from "../interface/message/i-message";
import { IResponseMessage } from "../interface/message/i-response-message";
import { NetSendStream } from "../stream/net-send-stream";
import { NetMessageCMDHandler } from "./net-message-cmd-handler";
import { NetMessageHandler } from "./net-message-handler";
import { NetRpcRequest } from "./net-rpc-request";
import { NetRpcResponseError } from "./net-rpc-response-error";
import { NetRequestObject } from "./net-request-object";

import { NetResponseObject } from "./net-response-object";

/*
 * @Author: Feeling
 * @Date: 2025-06-21 17:57:19
 * @LastEditTime: 2025-06-21 18:02:11
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\net-channel-base.ts
 * @Description:
 */

/**
 * 网络频道基类。
 * 负责管理连接状态、发送队列、接收分发、心跳检测以及 RPC 等待请求。
 */
export abstract class NetChannelBase implements INetChannel {
    private readonly _rpcTimeout: number;
    private _state: NetChannelState;
    private _lastConnectAddress: string | null = null;
    private _lastConnectProtocols: string | string[] | null = null;
    private _lastCloseSource: NetChannelCloseSource = NetChannelCloseSource.None;

    /**
     * 已丢失的心跳次数。
     */
    missedHeartBeatCount: number;

    /**
     * 心跳发送间隔，单位为秒。
     */
    heartBeatIntervalSeconds: number;

    /**
     * 心跳超时时长，单位为秒。
     */
    heartBeatTimeoutSeconds: number;
    private _messageHeartbeatHandler: IMessageHeartbeatHandler | null;
    private _heartBeatElapseSeconds: number;
    private _lastReceiveElapseSeconds: number;

    /**
     * 注册心跳处理器。
     * @param handler 心跳处理器实例。
     */
    registerHeartBeatHandler(handler: IMessageHeartbeatHandler): void {
        this._messageHeartbeatHandler = handler;
        if (!handler) {
            return;
        }

        this.heartBeatIntervalSeconds = handler.heartBeatIntervalSeconds;
        if (this.heartBeatTimeoutSeconds <= 0) {
            this.heartBeatTimeoutSeconds = handler.heartBeatIntervalSeconds;
        }
        this.missHeartBeatCountByClose = handler.missHeartBeatCountByClose;
    }

    /**
     * 注册发送方向的心跳处理器。
     * @param handler 心跳处理器实例。
     */
    registerSendHeartHandler(handler: IMessageHeartbeatHandler): void {
        this.registerHeartBeatHandler(handler);
    }

    /**
     * 注册接收方向的心跳处理器。
     * @param handler 心跳处理器实例。
     */
    registerReceiveHeartHandler(handler: IMessageHeartbeatHandler): void {
        this.registerHeartBeatHandler(handler);
    }

    /**
     * 发起连接流程。
     * 子类通常会在 `super.connect` 成功后执行具体的连接实现。
     * @param address 目标地址。
     * @param protocols 可选子协议。
     * @returns 是否允许继续连接。
     */
    connect(address: string, protocols?: string | string[]): Promise<boolean> {
        if (this.socket) {
            this._cleanupSocketBeforeReconnect();
        }
        return new Promise<boolean>((resolve) => {
            if (!address) {
                this.setState(NetChannelState.Disconnected);
                resolve(false);
            } else {
                this._lastConnectAddress = address;
                this._lastConnectProtocols = protocols ?? null;
                this._lastCloseSource = NetChannelCloseSource.None;
                this.setState(NetChannelState.Connecting);
                resolve(true);
            }

        });
    }

    /**
     * 在发起新一轮连接前静默清理残留 socket，避免误标记为 Manual 关闭从而打断自动重连记录。
     */
    protected _cleanupSocketBeforeReconnect(): void {
        const previousSocket = this.socket;
        const wasActive = this.active;
        this.active = false;
        this.socket = null;
        if (previousSocket) {
            try {
                previousSocket.shutDown();
            } catch (error) {
                FLLogger.error("[framework][network] socket shutdown failed", error);
            }
            try {
                previousSocket.close();
            } catch (error) {
                FLLogger.error("[framework][network] socket close failed", error);
            }
        }
        this._resetChannelRuntimeState();
        this._releasePendingSendRequests();
        this._clearWaitRequests();
        this._releasePendingReceiveMessages();
        if (wasActive) {
            this._lastCloseSource = NetChannelCloseSource.Internal;
            this.setState(NetChannelState.Disconnected);
            this.onNetChannelClosed?.(this);
        }
    }

    /**
     * 关闭当前网络频道。
     */
    close(): void {
        this._closeChannel(NetChannelCloseSource.Manual);
    }

    /**
     * 按指定来源关闭当前网络频道。
     * @param closeSource 关闭来源。
     */
    protected _closeChannel(closeSource: NetChannelCloseSource): void {
        this._lastCloseSource = closeSource;
        if (!this.socket) {
            if (this._state !== NetChannelState.Destroyed) {
                this.setState(NetChannelState.Disconnected);
            }
            return;
        }
        this.setState(NetChannelState.Closing);
        this.active = false;
        this.isConnecting = false;
        try {
            this.socket.shutDown();
        } catch (error) {
            FLLogger.error("[framework][network] socket shutdown failed", error);
        }
        try {
            this.socket.close();
        } catch (error) {
            FLLogger.error("[framework][network] socket close failed", error);
        } finally {
            this.socket = null;
        }
        this._resetChannelRuntimeState();
        this._releasePendingSendRequests();
        this._clearWaitRequests();
        this._releasePendingReceiveMessages();
        this.setState(NetChannelState.Disconnected);
        this.onNetChannelClosed?.(this);
    }

    /**
     * 发送消息。
     * @param message 要发送的消息对象。
     */
    send<T extends IMessage>(message: T): void {
        this._enqueueMessage(message, NetMessageType.Notify, 0);
    }

    /**
     * 发送消息并等待响应。
     * @param messageObject 请求消息。
     * @param rpcTimeout RPC 超时时间，单位为毫秒。
     * @returns 响应结果。
     */
    sendAsync<T extends IMessage, TResult extends IResponseMessage>(messageObject: T, rpcTimeout?: number): Promise<TResult> {
        return this.sendCancelableAsync<T, TResult>(messageObject, rpcTimeout).task;
    }

    /**
     * 发送消息并返回可取消的 RPC 句柄。
     * @param messageObject 请求消息。
     * @param rpcTimeout RPC 超时时间，单位为毫秒。
     * @returns 可取消的 RPC 句柄。
     */
    sendCancelableAsync<T extends IMessage, TResult extends IResponseMessage>(messageObject: T, rpcTimeout?: number): INetRpcRequest<TResult> {
        const sequence = this._allocateRpcSequence();
        if (!this._enqueueMessage(messageObject, NetMessageType.Request, sequence)) {
            return this._createRejectedRpcRequest<TResult>(sequence, new FlFrameworkException("Send async message failure."));
        }
        return this._startWaitRequest<TResult>(sequence, rpcTimeout);
    }

    /**
     * 默认心跳间隔时长，单位为秒。
     * @default 30
    */
    private readonly defaultHeartBeatInterval = 30;
    /**
     * 默认丢失心跳后断开连接的次数。
     * @default 10
    */
    private readonly defaultMissHeartBeatCountByClose = 10;

    protected readonly _sendMessagePoolQueue: Queue<NetRequestObject> = new Queue();

    protected readonly _networkChannelHelper: INetChannelHelper;

    protected readonly _executionMessageLinkedList: FLFrameworkLinkedList<NetResponseObject> = new FLFrameworkLinkedList<NetResponseObject>();

    protected readonly _messageHandlerList: MessageHandlerType[] = [];


    private _messageSendHandler: IMessageSendHandler;
    private _messageReceiveHeaderHandler: IMessageReceiveHeaderHandler;
    private _messageReceiveBodyHandler: IMessageReceiveBodyHandler;

    private _messageDecompressHandler: IMessageDecompressHandler;
    private _messageCompressHandler: IMessageCompressHandler;



    /**
     * 网络地址类型。
    */
    addressFamily: AddressFamily;

    /**
     * 收到消息时是否重置心跳计时。
     */
    resetHeartBeatElapseSecondsWhenReceiveMsg: boolean;

    /**
     * 丢失心跳后断开连接的次数。
     */
    missHeartBeatCountByClose: number;

    /**
     * 忽略发送日志的消息 ID 列表。
    */
    ignoreSendIds: number[];

    /**
     * 忽略接收日志的消息 ID 列表。
    */
    ignoreReceiveIds: number[];

    /**
     * 当前频道使用的 socket。
    */
    socket: INetSocket | null;

    /**
     * 成功发送的消息数量。
     */
    sendMsgCount: number;

    /**
     * 当前发送队列中的待发送消息数量。
     */
    hasSendMsgCount: number;

    /**
     * 频道接收消息计数。
     */
    receiveMsgCount: number;

    /** 频道 ID。 */
    channelId: number;

    /**
     * 获取是否正在连接（当频道正在连接时为 `true`）。
     */
    isConnecting: boolean = false;


    protected _isDestroyed: boolean = false;

    private _isActive: boolean = false;

    /**
     * 数据发送流。
    */
    protected _sendStream: NetSendStream;

    /**
     * 当前通道分配到的下一个 RPC 序号。
    */
    private _nextRpcSequence: number;

    /** 异步等待请求列表，通过 RPC 异步调用发起的请求会在这里等待返回结果。 */
    private readonly _waitRequestMap: Map<number, NetRpcRequest<IResponseMessage>> = new Map();

    /**
     * 当 socket 连接成功时触发。
    */
    onNetChannelConnected?: (channel: NetChannelBase, userData?: Object) => void;
    /**
     * 当 socket 连接关闭时触发。
    */
    onNetChannelClosed?: (channel: NetChannelBase) => void;
    /**
     * 当 socket 频道激活状态变化时触发。
    */
    onNetChannelActiveChanged?: (channel: NetChannelBase, isActive: boolean) => void;
    /**
     * 当 socket 频道丢失心跳消息时触发。
    */
    onNetChannelMissedHeartBeat?: (channel: NetChannelBase, count: number) => void;
    /**
     * 当 socket 频道报错时触发。
    */
    onNetChannelError?: (channel: NetChannelBase, errorCode: NetworkErrorCodeEnum, msg: string) => void;

    /**
     * 获取是否已激活。
    */
    public get active(): boolean {
        return this._isActive;
    }
    public set active(value: boolean) {
        if (this._isActive === value) {
            return;
        }
        this._isActive = value;
        this.onNetChannelActiveChanged?.(this, value);
    }

    public get state(): NetChannelState {
        return this._state;
    }

    /**
     * 获取最近一次显式发起连接时使用的地址。
     */
    public get lastConnectAddress(): string | null {
        return this._lastConnectAddress;
    }

    /**
     * 获取最近一次显式发起连接时使用的子协议。
     */
    public get lastConnectProtocols(): string | string[] | null {
        return this._lastConnectProtocols;
    }

    /**
     * 获取最近一次通道关闭来源。
     */
    public get lastCloseSource(): NetChannelCloseSource {
        return this._lastCloseSource;
    }

    /**
     * 构造函数。
     * @param channelId 频道 ID。
     * @param netChannelHelper 网络频道助手。
     * @param rpcTimeout RPC 超时时间，单位为毫秒。
    */
    constructor(channelId: number, netChannelHelper: INetChannelHelper, rpcTimeout: number) {
        this.channelId = channelId;
        this._networkChannelHelper = netChannelHelper;
        this.addressFamily = AddressFamily.Unknown;
        this.resetHeartBeatElapseSecondsWhenReceiveMsg = false;
        this.heartBeatIntervalSeconds = this.defaultHeartBeatInterval;
        this.heartBeatTimeoutSeconds = this.defaultHeartBeatInterval;
        this.socket = null;
        this.missHeartBeatCountByClose = this.defaultMissHeartBeatCountByClose;
        this.missedHeartBeatCount = 0;
        this.sendMsgCount = 0;
        this.hasSendMsgCount = 0;
        this.receiveMsgCount = 0;
        this._isActive = false;
        this._isDestroyed = false;
        this._state = NetChannelState.Disconnected;
        this.isConnecting = false;
        this._messageHeartbeatHandler = null;
        this._heartBeatElapseSeconds = 0;
        this._lastReceiveElapseSeconds = 0;
        this._sendStream = new NetSendStream();
        this._rpcTimeout = rpcTimeout;
        this._nextRpcSequence = 1;
        this._networkChannelHelper.init(this);
    }




    get messageHeartbeatHandler(): IMessageHeartbeatHandler {
        return this._messageHeartbeatHandler!;
    }
    get messageReceiveHeaderHandler(): IMessageReceiveHeaderHandler {
        return this._messageReceiveHeaderHandler;
    }
    get messageReceiveBodyHandler(): IMessageReceiveBodyHandler {
        return this._messageReceiveBodyHandler;
    }

    get messageSendHandler(): IMessageSendHandler {
        return this._messageSendHandler;
    }
    get messageCompressHandler(): IMessageCompressHandler {
        return this._messageCompressHandler;
    }
    get messageDecompressHandler(): IMessageDecompressHandler {
        return this._messageDecompressHandler;
    }

    registerSendHandler(handler: IMessageSendHandler): void {
        this._messageSendHandler = handler;
    }

    registerReceiveHeaderHandler(handler: IMessageReceiveHeaderHandler): void {
        this._messageReceiveHeaderHandler = handler;
    }

    registerReceiveBodyHandler(handler: IMessageReceiveBodyHandler): void {
        this._messageReceiveBodyHandler = handler;
    }

    registerMessageCompressHandler(handler: IMessageCompressHandler): void {
        this._messageCompressHandler = handler;
    }
    registerMessageDecompressHandler(handler: IMessageDecompressHandler): void {
        this._messageDecompressHandler = handler;
    }

    get isConnected(): boolean {
        if (this.socket) {
            return this.socket.isConnected;
        }
        return false;
    }

    /**
     * 更新网络频道。
     * @param elapseSeconds 逻辑流逝时间，单位为秒。
     * @param realElapseSeconds 真实流逝时间，单位为秒。
     * @returns 无返回值。
    */
    update(elapseSeconds: number, realElapseSeconds: number) {
        if (!this.socket || !this.active) {
            return;
        }
        this._processSendList();
        this._processReceiveList();

        if (!this.socket || !this.active) {
            return;
        }

        this._processHeartBeatMessage(realElapseSeconds);
    }

    /**
     * 处理待发送消息。
    */
    private _processSendList() {
        if (!this._sendMessagePoolQueue || this._sendMessagePoolQueue.size <= 0) {
            return false;
        }
        while (this._sendMessagePoolQueue.size) {
            const msg = this._sendMessagePoolQueue.dequeue()!;
            let serializeResult: boolean = false;
            try {
                serializeResult = this._processSendMessage(msg);
                if (!serializeResult) {
                    const serializeError = new FlFrameworkException("Serialized message failure.");
                    this._rejectWaitRequestForSendFailure(msg, serializeError);
                    if (!this.active) {
                        return;
                    }
                    if (this.onNetChannelError) {
                        this.onNetChannelError(this, NetworkErrorCodeEnum.SerializeError, "Serialized message failure.");
                        return;
                    }
                    throw serializeError;
                }
            } catch (error) {
                this._rejectWaitRequestForSendFailure(msg, error);
                this.active = false;
                const errorMessage = error instanceof Error ? error.message : String(error);
                if (this.onNetChannelError) {
                    this.onNetChannelError(this, NetworkErrorCodeEnum.SerializeError, errorMessage);
                    return;
                }
                throw error;
            } finally {
                if (msg) {
                    ReferencePool.release(msg);
                }
            }
        }
    }

    /**
     * 处理接收到的消息。
    */
    private _processReceiveList() {
        while (this._executionMessageLinkedList.first) {
            let msg = this._executionMessageLinkedList.first.value;
            if (this.resetHeartBeatElapseSecondsWhenReceiveMsg) {
                this._lastReceiveElapseSeconds = 0;
                this.missedHeartBeatCount = 0;
            }
            try {
                // 执行等待中的 RPC 请求。
                let excuteState = this._exucteWaitRequest(msg);
                if (excuteState) {
                    this._executionMessageLinkedList.removeFirst();
                    ReferencePool.release(msg);
                    continue;
                }
                // 执行消息处理器回调。
                const handlers = NetMessageHandler.getHandlerList(msg.messageId, this._messageHandlerList);
                try {
                    for (let i = 0; i < handlers.length; i++) {
                        const handler = handlers[i];
                        try {
                            handler.func.call(handler.target, msg.messageData);
                        } catch (error) {
                            FLLogger.error(`_processReceive error:${handler.target.constructor.name}.${handler.func.name}`);
                        }
                    }
                } finally {
                    this._messageHandlerList.length = 0;
                }

                // 执行业务回调。
                // 已支持同步调用，这里不再额外提供回调包装形式，避免频繁创建匿名函数。
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                FLLogger.error(`_processReceive error:${errorMessage}`, error);
            }

            this._executionMessageLinkedList.removeFirst();
            ReferencePool.release(msg);
        }
    }

    /**
     * 处理心跳消息。
     * @param realElapseSeconds 真实流逝时间。
    */
    private _processHeartBeatMessage(realElapseSeconds: number) {
        if (!this._messageHeartbeatHandler) {
            return;
        }

        this._heartBeatElapseSeconds += realElapseSeconds;
        this._lastReceiveElapseSeconds += realElapseSeconds;

        if (this.heartBeatIntervalSeconds > 0 && this._heartBeatElapseSeconds >= this.heartBeatIntervalSeconds) {
            this._heartBeatElapseSeconds = 0;
            try {
                this._messageHeartbeatHandler.handle();
            } catch (error) {
                this.onNetChannelError?.(this, NetworkErrorCodeEnum.SendError, error instanceof Error ? error.message : String(error));
            }
        }

        if (this.heartBeatTimeoutSeconds > 0 && this._lastReceiveElapseSeconds >= this.heartBeatTimeoutSeconds) {
            this._lastReceiveElapseSeconds = 0;
            this.missedHeartBeatCount++;
            this.onNetChannelMissedHeartBeat?.(this, this.missedHeartBeatCount);
            if (this.missHeartBeatCountByClose > 0 && this.missedHeartBeatCount >= this.missHeartBeatCountByClose) {
                this._closeChannel(NetChannelCloseSource.Internal);
            }
        }
    }

    protected _processSendMessage(request: NetRequestObject) {
        let serializeResult = this._networkChannelHelper.serializeMessage(this._sendStream, request);
        if (serializeResult) {
            this.sendMsgCount++;
            this.hasSendMsgCount = this._sendMessagePoolQueue.size;
        }
        return serializeResult;
    }

    protected _clearWaitRequests(): void {
        if (this._waitRequestMap.size <= 0) {
            return;
        }

        for (const request of this._waitRequestMap.values()) {
            request.reject(new FlFrameworkException("Network channel closed."));
        }

        this._waitRequestMap.clear();
    }

    protected _releasePendingSendRequests(): void {
        while (this._sendMessagePoolQueue.size > 0) {
            const request = this._sendMessagePoolQueue.dequeue();
            if (request) {
                ReferencePool.release(request);
            }
        }
        this.hasSendMsgCount = 0;
        this._sendStream?.reset();
    }

    protected _releasePendingReceiveMessages(): void {
        while (this._executionMessageLinkedList.first) {
            const msg = this._executionMessageLinkedList.first.value;
            this._executionMessageLinkedList.removeFirst();
            if (msg) {
                ReferencePool.release(msg);
            }
        }
    }

    private _exucteWaitRequest(msg: NetResponseObject): boolean {
        if (!this._shouldHandleAsRpcResponse(msg)) {
            return false;
        }

        const sequence = msg.getSequence();
        if (!sequence) {
            return false;
        }

        const request = this._waitRequestMap.get(sequence);
        if (!request) {
            return true;
        }

        const rpcErrorCode = this._resolveRpcResponseErrorCode(msg);
        if (rpcErrorCode !== 0) {
            request.reject(this._createRpcResponseError(msg, rpcErrorCode));
            return this._waitRequestMap.delete(sequence);
        }

        request.resolve(msg.messageData);
        const deleteResult = this._waitRequestMap.delete(sequence);
        return deleteResult;
    }

    /**
     * 设置忽略日志的网络 ID 列表。
     * @param ignoreSendIds 忽略发送的消息 ID 列表。
     * @param ignoreReceiveIds 忽略接收的消息 ID 列表。
    */
    public setIgnoreLogNetworkIds(ignoreSendIds: number[], ignoreReceiveIds: number[]) {
        this.ignoreSendIds = ignoreSendIds;
        this.ignoreReceiveIds = ignoreReceiveIds;
    }

    destroy(isDestroy = true) {
        if (this._isDestroyed) {
            return;
        }
        if (isDestroy) {
            this.close();
            this._releasePendingSendRequests();
            this._networkChannelHelper?.shutDown();
            this._isDestroyed = true;
            this.setState(NetChannelState.Destroyed);
        }
    }

    protected setState(value: NetChannelState): void {
        this._state = value;
    }

    /**
     * 标记最近一次通道关闭来源。
     * @param closeSource 关闭来源。
     */
    protected _setLastCloseSource(closeSource: NetChannelCloseSource): void {
        this._lastCloseSource = closeSource;
    }

    protected _resetChannelRuntimeState(): void {
        this.sendMsgCount = 0;
        this.hasSendMsgCount = 0;
        this.receiveMsgCount = 0;
        this.missedHeartBeatCount = 0;
        this._heartBeatElapseSeconds = 0;
        this._lastReceiveElapseSeconds = 0;
        this._nextRpcSequence = 1;
    }

    private _enqueueMessage<T extends IMessage>(message: T, messageType: NetMessageType, sequence: number): boolean {
        if (!this._ensureCanSend(message)) {
            return false;
        }
        if (!this._sendMessagePoolQueue) {
            return false;
        }

        const messageId = NetMessageCMDHandler.getMessageCMDByHandler(message);
        if (messageId == null) {
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SendError, `Message ${message.constructor.name} has not registered a network command id.`);
                return false;
            }
            throw new FlFrameworkException(`Message ${message.constructor.name} has not registered a network command id.`);
        }

        const request = NetRequestObject.create(message, messageId, messageType, sequence);
        this._sendMessagePoolQueue.enqueue(request);
        this.hasSendMsgCount = this._sendMessagePoolQueue.size;
        return true;
    }

    private _ensureCanSend<T extends IMessage>(message: T): boolean {
        if (!this.socket) {
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SendError, "You must connect socket first.");
                return false;
            }
            throw new FlFrameworkException("You must connect socket first.");
        }
        if (!this.active) {
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SendError, "Channel is not active.");
                return false;
            }
            throw new FlFrameworkException("Channel is not active.");
        }
        if (!message) {
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SendError, "Message object is null.");
                return false;
            }
            throw new FlFrameworkException("Message object is null.");
        }
        return true;
    }

    private _allocateRpcSequence(): number {
        const maxSequence = 0x7fffffff;
        const maxAttempts = this._waitRequestMap.size + 2;
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            const sequence = this._nextRpcSequence;
            this._nextRpcSequence++;
            if (this._nextRpcSequence <= 0 || this._nextRpcSequence > maxSequence) {
                this._nextRpcSequence = 1;
            }
            if (!this._waitRequestMap.has(sequence)) {
                return sequence;
            }
        }
        return this._nextRpcSequence++;
    }

    private _shouldHandleAsRpcResponse(msg: NetResponseObject): boolean {
        const sequence = msg.getSequence();
        if (!sequence) {
            return false;
        }

        if (msg.getMessageType() === NetMessageType.Response) {
            return true;
        }

        return msg.getMessageType() === NetMessageType.Unknown;
    }

    private _resolveRpcResponseErrorCode(msg: NetResponseObject): number {
        const headerErrorCode = msg.getErrorCode();
        if (headerErrorCode !== 0) {
            return headerErrorCode;
        }

        const responseMessage = this._tryGetResponseMessage(msg.messageData);
        if (responseMessage && typeof responseMessage.errorCode === "number") {
            return responseMessage.errorCode;
        }

        return 0;
    }

    private _createRpcResponseError(msg: NetResponseObject, errorCode: number): NetRpcResponseError {
        const responseMessage = this._tryGetResponseMessage(msg.messageData);
        const errorMessage = responseMessage?.errorMessage ?? msg.getErrorMessage() ?? null;
        return new NetRpcResponseError(
            errorCode,
            msg.getSequence(),
            msg.messageId,
            errorMessage,
            responseMessage
        );
    }

    private _tryGetResponseMessage(data: unknown): IResponseMessage | null {
        if (!data || typeof data !== "object") {
            return null;
        }

        const response = data as Partial<IResponseMessage>;
        if (typeof response.errorCode !== "number") {
            return null;
        }

        return response as IResponseMessage;
    }

    private _startWaitRequest<T extends IResponseMessage>(sequence: number, rpcTimeout?: number): INetRpcRequest<T> {
        if (!sequence) {
            return this._createRejectedRpcRequest<T>(sequence, new FlFrameworkException("rpc sequence parse error."));
        }

        const currentRequest = this._waitRequestMap.get(sequence);
        if (currentRequest) {
            return currentRequest as unknown as INetRpcRequest<T>;
        }

        const request = new NetRpcRequest<T>(sequence, rpcTimeout ?? this._rpcTimeout, () => {
            const storedRequest = this._waitRequestMap.get(sequence);
            if (storedRequest === request) {
                this._waitRequestMap.delete(sequence);
            }
        });
        this._waitRequestMap.set(sequence, request as unknown as NetRpcRequest<IResponseMessage>);
        return request;
    }

    private _rejectWaitRequestForSendFailure(request: NetRequestObject | null | undefined, reason: unknown): void {
        if (!request || request.getMessageType() !== NetMessageType.Request) {
            return;
        }

        const sequence = request.getSequence();
        if (!sequence) {
            return;
        }

        const waitRequest = this._waitRequestMap.get(sequence);
        if (!waitRequest) {
            return;
        }

        this._waitRequestMap.delete(sequence);
        waitRequest.reject(reason ?? new FlFrameworkException("Send async message failure."));
    }

    private _createRejectedRpcRequest<T extends IResponseMessage>(sequence: number, reason: unknown): INetRpcRequest<T> {
        const request = new NetRpcRequest<T>(sequence, 0, () => {
        });
        request.reject(reason);
        return request;
    }
}
