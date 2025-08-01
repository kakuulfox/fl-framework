
import { AddressFamily } from "../enum/address-family";
import { IMessageCompressHandler } from "./handler/i-message-compress-handler";
import { IMessageDecompressHandler } from "./handler/i-message-decompress-handler";
import { IMessageHeartbeatHandler } from "./handler/i-message-heartbeat-handler";
import { IMessageReceiveBodyHandler } from "./handler/i-message-receive-body-handler";
import { IMessageReceiveHeaderHandler } from "./handler/i-message-receive-header-handler";


import { INetSocket } from "./i-net-socket";
import { IResponseMessage } from "./message/i-response-message";
import { IMessage } from "./message/i-message";
import { IMessageSendHandler } from "./handler/i-message-send-handler";

/*
 * @Author: Feeling
 * @Date: 2025-06-20 17:49:03
 * @LastEditTime: 2025-06-21 16:35:20
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\i-net-channel.ts
 * @Description: 网络频道接口。
*/
export interface INetChannel {

    /**频道ID */
    channelId: number;

    /**频道使用的socket */
    socket: INetSocket;

    /**
     * 获取是否已连接。
    */
    get isConnected(): boolean;

    /**
     * 获取网络地址类型。
    */
    addressFamily: AddressFamily;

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

    /**
     * 获取或设置当收到消息包时是否重置心跳流逝时间。
    */
    resetHeartBeatElapseSecondsWhenReceiveMsg: boolean;

    /**
     * 获取丢失心跳的次数。
    */
    missedHeartBeatCount: number;

    /**
     * 获取或设置心跳间隔时长，以秒为单位。
    */
    heartBeatIntervalSeconds: number;

    /**
     * 获取心跳等待时长，以秒为单位。
    */
    heartBeatTimeoutSeconds: number;

    /**
     * 获取或设置消息发送头处理程序。
    */
    get messageSendHandler(): IMessageSendHandler;



    /**
     * 获取或设置心跳消息处理程序。
    */
    get messageHeartbeatHandler(): IMessageHeartbeatHandler;

    /**
     * 获取或设置消息接收头处理程序。
    */
    get messageReceiveHeaderHandler(): IMessageReceiveHeaderHandler;

    /**
     * 获取或设置消息接收体处理程序。
    */
    get messageReceiveBodyHandler(): IMessageReceiveBodyHandler;

    /**
     * 获取或设置消息压缩处理程序。
    */
    get messageCompressHandler(): IMessageCompressHandler;

    /**
     * 获取或设置消息解压缩处理程序。
    */
    get messageDecompressHandler(): IMessageDecompressHandler;

    /**
     * 注册消息压缩处理程序。
    */
    registerMessageCompressHandler(handler: IMessageCompressHandler): void;

    /**
     * 注册消息解压缩处理程序。
    */
    registerMessageDecompressHandler(handler: IMessageDecompressHandler): void;

    /**
     * 注册心跳处理程序。
    */
    registerHeartBeatHandler(handler: IMessageHeartbeatHandler): void;

    /**
     * 注册发送心跳处理程序。
    */
    registerSendHeartHandler(handler: IMessageHeartbeatHandler): void;

    /**
     * 注册接收心跳处理程序。
    */
    registerReceiveHeartHandler(handler: IMessageHeartbeatHandler): void;

    // /**
    //  * 注册发送消息体处理程序。
    // */
    // registerSendBodyHandler(handler: IMessageSendBodyHandler): void;

    registerSendHandler(handler: IMessageSendHandler): void;

    /**
     * 注册接收消息体处理程序。
    */
    registerReceiveBodyHandler(handler: IMessageReceiveBodyHandler): void;
    registerReceiveHeaderHandler(handler: IMessageReceiveHeaderHandler): void;

    // registerHandler(handler: IMessageReceiveBodyHandler): void;
    // registerHandler(handler: IMessageSendBodyHandler): void;
    // registerHandler(handler: IMessageReceiveHeaderHandler): void;
    // registerHandler(handler: IMessageSendHeaderHandler): void;
    // registerHandler(handler: IMessageHeartbeatHandler): void;
    // registerHandler(handler: IMessageDecompressHandler): void;
    // registerHandler(handler: IMessageCompressHandler): void;


    /**
     * 连接到指定地址。
    */
    connect(address: string, protocols?: string | string[]): Promise<boolean>;

    /**
     * 关闭连接。
    */
    close(): void;

    /**
     * 发送消息。
    */
    send<T extends IMessage>(messageObject: T): void;

    /**
     * 异步发送消息。
    */
    sendAsync<TResult extends IResponseMessage>(messageObject: any, rpcTimeout?: number): Promise<TResult>;

}