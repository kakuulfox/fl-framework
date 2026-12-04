import { NetBinaryType, NetDataType } from "../enum/net-enum";
import { NetRequestObject } from "../index";
import { NetResponseObject } from "../impl/net-response-object";
import { NetSendStream } from "../stream/net-send-stream";
import { INetChannel } from "./i-net-channel";

/**
 * 网络通道辅助器接口。
 * 用于衔接底层网络载体和框架网络通道，负责消息头/消息体编解码与连接准备。
 */
export interface INetChannelHelper {
    /**
     * 当前底层连接期望使用的二进制类型。
     * @returns 二进制接收格式枚举值。
     */
    get binaryType(): NetBinaryType;

    /**
     * 初始化辅助器并绑定网络通道。
     * @param channel 当前网络通道实例。
     */
    init(channel: INetChannel): void;

    /**
     * 关闭辅助器并释放内部引用。
     * @returns 关闭处理结果。
     */
    shutDown(): void;

    /**
     * 连接前的准备工作。
     * 通常用于初始化协议状态、缓冲区或注册辅助对象。
     * @returns 预处理结果。
     */
    prepareConnect(): void;

    /**
     * 发送一次心跳消息。
     * @returns 发送是否成功。
     */
    sendHeartBeat(): boolean;

    /**
     * 反序列化消息头。
     * @param data 底层收到的原始数据。
     * @returns 解析是否成功。
     */
    deserializeMessageHeader(data: NetDataType): boolean;

    /**
     * 反序列化消息体。
     * @param data 底层收到的原始数据。
     * @param messageObject 框架内部响应对象。
     * @returns 解析结果，可按实现返回布尔值或其它处理结果。
     */
    deserializeMessageBody(data: NetDataType, messageObject: NetResponseObject): any;

    /**
     * 序列化待发送消息。
     * @param sendStream 发送流对象。
     * @param request 框架内部请求对象。
     * @returns 序列化是否成功。
     */
    serializeMessage(sendStream: NetSendStream, request: NetRequestObject): boolean;
}
