

/*
 * @Author: Feeling
 * @Date: 2025-06-20 17:59:19
 * @LastEditTime: 2025-07-31 10:49:31
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\handler\i-message-send-handler.ts
 * @Description: 网络消息包发送接口。
 */
import { NetRequestObject } from "../../impl/net-request-object";
import { NetSendStream } from "../../stream/net-send-stream";
export interface IMessageSendHandler {
    /**
     * 消息包头长度
    */
    get msgHeaderLength(): number;

    /**
     * 获取网络消息包协议编号。
    */
    get id(): number;

    /**
     * 获取网络消息包长度。
    */
    get msgLength(): number;

    /**
     * 是否压缩消息内容 
    */
    get isCompressed(): boolean;

    /**
     * 超过消息的长度超过该值的时候启用压缩.该值 必须在设置压缩器的时候才生效
    */
    get limitCompressLength(): number;


    /**
     * 消息包处理
     * @param messageObject 
    */
    handler(sendStream: NetSendStream, request: NetRequestObject): boolean;
}
