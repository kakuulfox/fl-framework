/*
 * @Author: Feeling
 * @Date: 2025-06-21 15:36:02
 * @LastEditTime: 2025-07-31 10:47:07
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\i-net-channel-helper.ts
 * @Description: 网络通道助手接口
 */

import { NetDataType } from "../enum/net-enum";
import { NetResponseObject } from "../impl/net-response-object";
import { NetRequestObject } from "../index";
import { NetSendStream } from "../stream/net-send-stream";
import { INetChannel } from "./i-net-channel";
import { IMessage } from "./message/i-message";

export interface INetChannelHelper {


    get binaryType(): BinaryType;

    /**
     * 初始化网络频道辅助器。
     * @param channel 
    */
    init(channel: INetChannel): void;

    /**
     * 关闭并清理网络频道辅助器。
    */
    shutDown(): void;

    /**
     * 准备连接。
    */
    prepareConnect(): void;

    /**
     * 发送心跳包。
     * @returns 是否发送成功。
    */
    sendHeartBeat(): boolean;

    /**
     * 反序列化消息头。
     * @param messageBodyBuffer 要反序列化的消息体。
     * @param messageObject 消息对象
    */
    deserializeMessageHeader(data: NetDataType): boolean;

    /**
     * 反序列化消息体。
     * @param messageBodyBuffer 要反序列化的消息体。
     * @param messageObject 消息对象
    */
    deserializeMessageBody(data: NetDataType, messageObject: NetResponseObject): any;

    /**
     * 序列化消息包。
     * @param sendStream 消息发送流。
     * @param request 消息对象
    */
    serializeMessage(sendStream: NetSendStream, request: NetRequestObject): boolean;
}
