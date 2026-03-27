import { NetRequestObject } from "../../impl/net-request-object";
import { NetSendStream } from "../../stream/net-send-stream";

/**
 * 消息发送处理器接口。
 * 负责将请求对象编码并写入发送流。
 */
export interface IMessageSendHandler {
    /**
     * 消息头长度。
     * @returns 当前消息头长度。
     */
    get msgHeaderLength(): number;

    /**
     * 当前消息编号。
     * @returns 当前消息编号。
     */
    get id(): number;

    /**
     * 当前消息体长度。
     * @returns 当前消息体长度。
     */
    get msgLength(): number;

    /**
     * 当前消息是否压缩。
     * @returns 已压缩时返回 `true`。
     */
    get isCompressed(): boolean;

    /**
     * 压缩阈值长度。
     * @returns 触发压缩的长度阈值。
     */
    get limitCompressLength(): number;

    /**
     * 执行消息发送编码。
     * @param sendStream 发送流对象。
     * @param request 框架内部请求对象。
     * @returns 编码是否成功。
     */
    handler(sendStream: NetSendStream, request: NetRequestObject): boolean;
}
