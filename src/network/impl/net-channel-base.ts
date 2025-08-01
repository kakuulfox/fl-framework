import { FLAsyncTask } from "../../base/fl-async-task-queue/fl-async-task";
import { FlFrameworkException } from "../../base/framework/core/fl-framework-exception";
import { FLFrameworkLinkedList } from "../../base/framework/core/fl-framework-linkedlist";
import { ReferencePool } from "../../base/reference-pool/reference-pool";

import { Queue } from "../../util/queue";

import { AddressFamily } from "../enum/address-family";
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
export abstract class NetChannelBase implements INetChannel {


    missedHeartBeatCount: number;
    heartBeatIntervalSeconds: number;
    heartBeatTimeoutSeconds: number;


    registerHeartBeatHandler(handler: IMessageHeartbeatHandler): void {
        throw new Error("Method not implemented.");
    }
    registerSendHeartHandler(handler: IMessageHeartbeatHandler): void {
        throw new Error("Method not implemented.");
    }
    registerReceiveHeartHandler(handler: IMessageHeartbeatHandler): void {
        throw new Error("Method not implemented.");
    }


    connect(address: string, protocols?: string | string[]): Promise<boolean> {
        if (this.socket) {
            this.close();
            this.socket = null;
        }
        return new Promise<boolean>((resolve) => {
            if (!address) {
                resolve(false);
            } else {
                resolve(true);
            }

        });
    }
    close(): void {
        if (!this.socket) {
            return;
        }
        this.active = false;
        try {
            this.socket.shutDown();
        } catch (error) {

        } finally {
            this.socket.close();
            this.socket = null;
        }
        this.sendMsgCount = 0;
        this.receiveMsgCount = 0;
        if (this._sendMessagePoolQueue) {
            this._sendMessagePoolQueue.clear();
        }
        this._executionMessageLinkedList.clear();
    }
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
            const request = NetRequestObject.create(message, NetMessageCMDHandler.getMessageCMDByHandler(message));
            this._curTempRpcCallId = request.getRpcCallId();
            this._sendMessagePoolQueue.enqueue(request);
        }
    }
    sendAsync<T extends IMessage, TResult extends IResponseMessage>(messageObject: T, rpcTimeout?: number): Promise<TResult> {
        this.send(messageObject);
        return this._startWaitRequest<TResult>(rpcTimeout);
    }

    /**
     *默认心跳间隔时长，以秒为单位。
     * @default 30
    */
    private readonly defaultHeartBeatInterval = 30;
    /**
     * 默认心跳默认心跳丢失断开次数。
     * @default 30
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
     * 获取网络地址类型。
    */
    addressFamily: AddressFamily;

    resetHeartBeatElapseSecondsWhenReceiveMsg: boolean;

    /**
     * 心跳间隔时长，以秒为单位。
    */
    heartBeatInterval: number;


    /**
     * 心跳丢失断开次数。
    */
    missHeartBeatCountByClose: number;

    /**
     * 忽略发送的消息ID列表。
    */
    ignoreSendIds: number[];

    /**
     * 忽略接收的消息ID列表。
    */
    ignoreReceiveIds: number[];

    /**
     * 频道使用的socket
    */
    socket: INetSocket;

    /**
     * 获取频道的协议处理数量。
    */
    sendMsgCount: number;
    /**
    * 获取频道的协议发送数量。
    */
    hasSendMsgCount: number;
    /**
     * 获取频道的协议收取数量。
    */
    receiveMsgCount: number;

    /**频道ID */
    channelId: number;

    /**
     * 获取是否正在连接。
     * @description 当频道正在连接时，返回true。
     * @returns {boolean}
     */
    isConnecting: boolean = false;


    private _isDestroyed: boolean;

    private _isActive: boolean = false;

    /**
     *数据发送流 
    */
    protected _sendStream: NetSendStream;

    /**
     * 当前暂存RPC调用编号
    */
    private _curTempRpcCallId: number;

    /**异步等待的请求列表，通过RPC异步调用的请求，可直接返回结果 */
    private readonly _waitRequestMap: Map<number | string, FLAsyncTask<IResponseMessage>> = new Map();

    /**
     * 当socket连接成功时触发。
    */
    onNetChannelConnected?: (channel: NetChannelBase, userData?: Object) => void;
    /**
     * 当socket连接关闭时触发。
    */
    onNetChannelClosed?: (channel: NetChannelBase) => void;
    /**
     * 当socket频道激活状态改变触发。
    */
    onNetChannelActiveChanged?: (channel: NetChannelBase, isActive: boolean) => void;
    /**
     * 当socket频道丢失心跳消息时触发。
    */
    onNetChannelMissedHeartBeat?: (channel: NetChannelBase, count: number) => void;
    /**
     * 当socket频道报错时触发。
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
    }



    /**
     * 构造函数。
     * @param channelId 频道ID。
     * @param netChannelHelper 网络频道助手。
     * @param rpcTimeout RPC超时时间，单位为毫秒。
    */
    constructor(channelId: number, netChannelHelper: INetChannelHelper, rpcTimeout: number) {
        this.channelId = channelId;
        this._networkChannelHelper = netChannelHelper;
        this.addressFamily = AddressFamily.Unknown;
        this.resetHeartBeatElapseSecondsWhenReceiveMsg = false;
        this.heartBeatInterval = this.defaultHeartBeatInterval;
        this.heartBeatTimeoutSeconds = this.defaultHeartBeatInterval;
        this.socket = null;
        this.missHeartBeatCountByClose = this.defaultMissHeartBeatCountByClose;
        this.sendMsgCount = 0;
        this.hasSendMsgCount = 0;
        this.receiveMsgCount = 0;
        this._isActive = false;
        this._isDestroyed = false;
        this.isConnecting = false;
        this._sendStream = new NetSendStream();
        this._networkChannelHelper.init(this);
    }




    get messageHeartbeatHandler(): IMessageHeartbeatHandler {
        throw new Error("Method not implemented.");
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
     * 
     * @param elapseSeconds 逻辑流逝时间，单位为秒。
     * @param realElapseSeconds 真实流逝时间，单位为秒。
     * @returns 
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
     *处理发送的消息 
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
     * 处理接收的消息。
    */
    private _processReceiveList() {
        while (this._executionMessageLinkedList.first) {
            let msg = this._executionMessageLinkedList.first.value;
            try {
                console.log("收到网络消息", msg);
                //执行等待调用
                let excuteState = this._exucteWaitRequest(msg);
                if (excuteState) {
                    this._executionMessageLinkedList.removeFirst();
                    continue;
                }
                //执行装饰调用
                let handlers = NetMessageHandler.getHandlerList(msg.messageId, this._messageHandlerList);
                handlers.forEach((handler) => {
                    try {
                        handler.func.call(handler.target, msg.messageData);
                    } catch (error) {
                        console.error(`_processReceive error:${handler.target.constructor.name}.${handler.func.name}`);
                    }

                });

                //执行回调调用
                // 因为增加了同步调用，为了减少频繁创建回调匿名方法，不再提供回调调用形式
            } catch (error) {
                console.error(`_processReceive error:${error.message}`, error);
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
     * 处理心跳消息
     * @param realElapseSeconds 
    */
    private _processHeartBeatMessage(realElapseSeconds: number) {

    }

    protected _processSendMessage(request: NetRequestObject) {
        let serializeResult = this._networkChannelHelper.serializeMessage(this._sendStream, request);
        return serializeResult;
    }

    private _exucteWaitRequest(msg: NetResponseObject): boolean {
        const messageId = msg.getRpcCallId();
        if (!this._waitRequestMap.has(messageId)) {
            return false;
        }
        const task = this._waitRequestMap.get(messageId);
        task.finish(true, msg.messageData);
        return this._waitRequestMap.delete(messageId);
    }

    /**
     * 设置忽略日志的网络ID列表。
     * @param ignoreSendIds 忽略发送的消息ID列表。
     * @param ignoreReceiveIds 忽略接收的消息ID列表。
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
            this._sendMessagePoolQueue.clear();
            this._isDestroyed = true;
        }
    }

    private _startWaitRequest<T extends IResponseMessage>(rpcTimeout?: number): Promise<T> {
        const rpcCallId = this._curTempRpcCallId;
        if (!rpcCallId) {
            console.error("rpcCallId parse error.");
            return null;
        }

        let task = this._waitRequestMap.get(rpcCallId);
        if (task) {
            return task.task as Promise<T>;
        }
        task = FLAsyncTask.create(false, rpcTimeout);
        this._waitRequestMap.set(rpcCallId, task);
        return task.task as Promise<T>;
    }
}