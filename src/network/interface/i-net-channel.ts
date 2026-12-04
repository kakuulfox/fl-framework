import { AddressFamily } from "../enum/address-family";
import { NetChannelCloseSource } from "../enum/net-channel-close-source";
import { NetChannelState } from "../enum/net-channel-state";
import { IMessageCompressHandler } from "./handler/i-message-compress-handler";
import { IMessageDecompressHandler } from "./handler/i-message-decompress-handler";
import { IMessageHeartbeatHandler } from "./handler/i-message-heartbeat-handler";
import { IMessageReceiveBodyHandler } from "./handler/i-message-receive-body-handler";
import { IMessageReceiveHeaderHandler } from "./handler/i-message-receive-header-handler";
import { IMessageSendHandler } from "./handler/i-message-send-handler";
import { INetRpcRequest } from "./i-net-rpc-request";
import { IMessage } from "./message/i-message";
import { IResponseMessage } from "./message/i-response-message";
import { INetSocket } from "./i-net-socket";

/*
 * @Author: Feeling
 * @Date: 2025-06-20 17:49:03
 * @LastEditTime: 2026-03-25 09:16:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\interface\i-net-channel.ts
 * @Description: 网络通道接口。
 */
/**
 * 网络通道接口，描述连接状态、消息处理器注册以及消息发送能力。
 */
export interface INetChannel {
    /**
     * 通道编号。
     */
    channelId: number;

    /**
     * 通道当前绑定的底层 Socket，未连接或已关闭时为 `null`。
     */
    socket: INetSocket | null;

    /**
     * 获取通道是否已建立底层连接。
     * @returns 已连接时返回 `true`。
     */
    get isConnected(): boolean;

    /**
     * 获取通道当前状态。
     * @returns 当前网络通道状态枚举值。
     */
    get state(): NetChannelState;

    /**
     * 获取最近一次显式发起连接时使用的地址。
     * @returns 最近一次连接地址，未连接过时返回 `null`。
     */
    get lastConnectAddress(): string | null;

    /**
     * 获取最近一次显式发起连接时使用的子协议。
     * @returns 最近一次连接子协议，未设置时返回 `null`。
     */
    get lastConnectProtocols(): string | string[] | null;

    /**
     * 获取最近一次通道关闭来源。
     * @returns 最近一次关闭来源枚举值。
     */
    get lastCloseSource(): NetChannelCloseSource;

    /**
     * 网络地址族。
     */
    addressFamily: AddressFamily;

    /**
     * 成功发送的消息数量。
     */
    sendMsgCount: number;

    /**
     * 当前发送队列中的待发送消息数量。
     */
    hasSendMsgCount: number;

    /**
     * 已接收消息数量。
     */
    receiveMsgCount: number;

    /**
     * 接收消息时是否重置心跳累计时间。
     */
    resetHeartBeatElapseSecondsWhenReceiveMsg: boolean;

    /**
     * 已丢失的心跳次数。
     */
    missedHeartBeatCount: number;

    /**
     * 心跳发送间隔，单位为秒。
     */
    heartBeatIntervalSeconds: number;

    /**
     * 心跳超时时间，单位为秒。
     */
    heartBeatTimeoutSeconds: number;

    /**
     * 获取消息发送处理器。
     * @returns 当前发送处理器实例。
     */
    get messageSendHandler(): IMessageSendHandler;

    /**
     * 获取心跳处理器。
     * @returns 当前心跳处理器实例。
     */
    get messageHeartbeatHandler(): IMessageHeartbeatHandler;

    /**
     * 获取消息头接收处理器。
     * @returns 当前消息头处理器实例。
     */
    get messageReceiveHeaderHandler(): IMessageReceiveHeaderHandler;

    /**
     * 获取消息体接收处理器。
     * @returns 当前消息体处理器实例。
     */
    get messageReceiveBodyHandler(): IMessageReceiveBodyHandler;

    /**
     * 获取消息压缩处理器。
     * @returns 当前消息压缩处理器实例。
     */
    get messageCompressHandler(): IMessageCompressHandler;

    /**
     * 获取消息解压处理器。
     * @returns 当前消息解压处理器实例。
     */
    get messageDecompressHandler(): IMessageDecompressHandler;

    /**
     * 注册消息压缩处理器。
     * @param handler 压缩处理器实例。
     */
    registerMessageCompressHandler(handler: IMessageCompressHandler): void;

    /**
     * 注册消息解压处理器。
     * @param handler 解压处理器实例。
     */
    registerMessageDecompressHandler(handler: IMessageDecompressHandler): void;

    /**
     * 注册心跳处理器。
     * @param handler 心跳处理器实例。
     */
    registerHeartBeatHandler(handler: IMessageHeartbeatHandler): void;

    /**
     * 注册发送方向的心跳处理器。
     * @param handler 心跳处理器实例。
     */
    registerSendHeartHandler(handler: IMessageHeartbeatHandler): void;

    /**
     * 注册接收方向的心跳处理器。
     * @param handler 心跳处理器实例。
     */
    registerReceiveHeartHandler(handler: IMessageHeartbeatHandler): void;

    /**
     * 注册发送处理器。
     * @param handler 发送处理器实例。
     */
    registerSendHandler(handler: IMessageSendHandler): void;

    /**
     * 注册消息体接收处理器。
     * @param handler 消息体处理器实例。
     */
    registerReceiveBodyHandler(handler: IMessageReceiveBodyHandler): void;

    /**
     * 注册消息头接收处理器。
     * @param handler 消息头处理器实例。
     */
    registerReceiveHeaderHandler(handler: IMessageReceiveHeaderHandler): void;

    /**
     * 连接到目标地址。
     * @param address 连接地址。
     * @param protocols 可选的子协议列表。
     * @returns 连接流程是否成功启动或建立完成。
     */
    connect(address: string, protocols?: string | string[]): Promise<boolean>;

    /**
     * 关闭当前通道。
     */
    close(): void;

    /**
     * 发送消息。
     * 该接口始终按 `Notify` 语义发送，不会分配 RPC 序号，也不会等待响应。
     * @param messageObject 要发送的消息对象。
     */
    send<T extends IMessage>(messageObject: T): void;

    /**
     * 发送消息并等待响应。
     * 该接口始终按 `Request` 语义发送，并由框架自动分配同通道内唯一的 RPC 序号。
     * @param messageObject 要发送的消息对象。
     * @param rpcTimeout RPC 超时时间，单位为毫秒。
     * @returns 异步响应结果。
     */
    sendAsync<T extends IMessage, TResult extends IResponseMessage>(messageObject: T, rpcTimeout?: number): Promise<TResult>;

    /**
     * 发送消息并返回可取消的 RPC 句柄。
     * 与 `sendAsync` 相比，这个接口允许业务层主动结束本地等待中的 RPC。
     * @param messageObject 要发送的消息对象。
     * @param rpcTimeout RPC 超时时间，单位为毫秒。
     * @returns 可取消的 RPC 请求句柄。
     */
    sendCancelableAsync<T extends IMessage, TResult extends IResponseMessage>(messageObject: T, rpcTimeout?: number): INetRpcRequest<TResult>;
}
