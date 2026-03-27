import { FLAsyncTask } from "../../base/fl-async-task-queue/fl-async-task";
import { FlFrameworkException } from "../../base/framework/core/fl-framework-exception";
import { FLFrameworkLinkedList } from "../../base/framework/core/fl-framework-linkedlist";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { FLLogger } from "../../base/fl-logger";

import { Queue } from "../../util/queue";

import { AddressFamily } from "../enum/address-family";
import { NetChannelState } from "../enum/net-channel-state";
import { MessageHandlerType } from "../enum/net-enum";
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
import { INetSocket } from "../interface/i-net-socket";
import { IMessage } from "../interface/message/i-message";
import { IResponseMessage } from "../interface/message/i-response-message";
import { NetSendStream } from "../stream/net-send-stream";
import { NetMessageCMDHandler } from "./net-message-cmd-handler";
import { NetMessageHandler } from "./net-message-handler";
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
    private _messageHeartbeatHandler: IMessageHeartbeatHandler;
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
            this.close();
            this.socket = null;
        }
        return new Promise<boolean>((resolve) => {
            if (!address) {
                this.setState(NetChannelState.Disconnected);
                resolve(false);
            } else {
                this.setState(NetChannelState.Connecting);
                resolve(true);
            }

        });
    }

    /**
     * 关闭当前网络频道。
     */
    close(): void {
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

        } finally {
            this.socket.close();
            this.socket = null;
        }
        this.sendMsgCount = 0;
        this.hasSendMsgCount = 0;
        this.receiveMsgCount = 0;
        this.missedHeartBeatCount = 0;
        this._heartBeatElapseSeconds = 0;
        this._lastReceiveElapseSeconds = 0;
        this._curTempRpcCallId = 0;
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
        if (!this.socket) {
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SendError, "You must connect socket first.");
                return;
            }
            throw new FlFrameworkException("You must connect socket first.");
        }
        if (!this.active) {
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SendError, "Channel is not active.");
                return;
            }
            throw new FlFrameworkException("Channel is not active.");
        }

        if (!message) {
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SendError, "Message object is null.");
                return;
            }
            throw new FlFrameworkException("Message object is null.");
        }
        if (this._sendMessagePoolQueue) {
            const messageId = NetMessageCMDHandler.getMessageCMDByHandler(message);
            if (messageId == null) {
                if (this.onNetChannelError) {
                    this.onNetChannelError(this, NetworkErrorCodeEnum.SendError, `Message ${message.constructor.name} has not registered a network command id.`);
                    return;
                }
                throw new FlFrameworkException(`Message ${message.constructor.name} has not registered a network command id.`);
            }
            const request = NetRequestObject.create(message, messageId);
            this._curTempRpcCallId = request.getRpcCallId();
            this._sendMessagePoolQueue.enqueue(request);
            this.hasSendMsgCount = this._sendMessagePoolQueue.size;
        }
    }

    /**
     * 发送消息并等待响应。
     * @param messageObject 请求消息。
     * @param rpcTimeout RPC 超时时间，单位为毫秒。
     * @returns 响应结果。
     */
    sendAsync<T extends IMessage, TResult extends IResponseMessage>(messageObject: T, rpcTimeout?: number): Promise<TResult> {
        const previousRpcCallId = this._curTempRpcCallId;
        this.send(messageObject);
        const currentRpcCallId = this._curTempRpcCallId;
        if (!currentRpcCallId || currentRpcCallId === previousRpcCallId) {
            return Promise.reject(new FlFrameworkException("Send async message failure."));
        }
        return this._startWaitRequest<TResult>(currentRpcCallId, rpcTimeout);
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
    socket: INetSocket;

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
     * 获取是否正在连接。
     * @description 当频道正在连接时，返回 true。
     * @returns {boolean}
     */
    isConnecting: boolean = false;


    private _isDestroyed: boolean;

    private _isActive: boolean = false;

    /**
     * 数据发送流。
    */
    protected _sendStream: NetSendStream;

    /**
     * 当前暂存的 RPC 调用编号。
    */
    private _curTempRpcCallId: number;

    /** 异步等待请求列表，通过 RPC 异步调用发起的请求会在这里等待返回结果。 */
    private readonly _waitRequestMap: Map<number | string, FLAsyncTask<IResponseMessage>> = new Map();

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
        this._networkChannelHelper.init(this);
    }




    get messageHeartbeatHandler(): IMessageHeartbeatHandler {
        return this._messageHeartbeatHandler;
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
            let msg = this._sendMessagePoolQueue.dequeue();
            let serializeResult: boolean = false;
            try {
                serializeResult = this._processSendMessage(msg);
            } catch (error) {
                this.active = false;
                if (this.onNetChannelError) {
                    this.onNetChannelError(this, NetworkErrorCodeEnum.SerializeError, error.message);
                    return;
                }
                throw error;
            }
            if (!serializeResult) {
                if (this.onNetChannelError) {
                    this.onNetChannelError(this, NetworkErrorCodeEnum.SerializeError, "Serialized message failure.");
                    return;
                }
                throw new FlFrameworkException("Serialized message failure.");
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
                let handlers = NetMessageHandler.getHandlerList(msg.messageId, this._messageHandlerList);
                handlers.forEach((handler) => {
                    try {
                        handler.func.call(handler.target, msg.messageData);
                    } catch (error) {
                        FLLogger.error(`_processReceive error:${handler.target.constructor.name}.${handler.func.name}`);
                    }

                });

                // 执行业务回调。
                // 已支持同步调用，这里不再额外提供回调包装形式，避免频繁创建匿名函数。
            } catch (error) {
                FLLogger.error(`_processReceive error:${error.message}`, error);
            }
            // finally {

            // }

            const obj = this._executionMessageLinkedList.removeFirst();
            if (obj && obj.value) {
                // ReferencePool.release(obj.value);
                // obj.value = null;
            }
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
                this.close();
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

        for (const task of this._waitRequestMap.values()) {
            task.finish(false, null, new FlFrameworkException("Network channel closed."));
            ReferencePool.release(task);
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
            const node = this._executionMessageLinkedList.removeFirst();
            if (node?.value) {
                ReferencePool.release(node.value);
            }
        }
    }

    private _exucteWaitRequest(msg: NetResponseObject): boolean {
        const messageId = msg.getRpcCallId();
        if (!this._waitRequestMap.has(messageId)) {
            return false;
        }
        const task = this._waitRequestMap.get(messageId);
        task.finish(true, msg.messageData);
        const deleteResult = this._waitRequestMap.delete(messageId);
        ReferencePool.release(task);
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

    destroy(isDestroy?: boolean) {
        if (this._isDestroyed) {
            return;
        }
        if (isDestroy) {
            this.close();
            this._releasePendingSendRequests();
            this._isDestroyed = true;
            this.setState(NetChannelState.Destroyed);
        }
    }

    protected setState(value: NetChannelState): void {
        this._state = value;
    }

    private _startWaitRequest<T extends IResponseMessage>(rpcCallId: number, rpcTimeout?: number): Promise<T> {
        if (!rpcCallId) {
            return Promise.reject(new FlFrameworkException("rpcCallId parse error."));
        }

        let task = this._waitRequestMap.get(rpcCallId);
        if (task) {
            return task.task as Promise<T>;
        }
        task = FLAsyncTask.create(false, rpcTimeout ?? this._rpcTimeout);
        this._waitRequestMap.set(rpcCallId, task);
        return task.task as Promise<T>;
    }
}
