import { NetDataType } from "../../enum/net-enum";

/**
 * 消息头接收处理器接口。
 * 负责从原始数据中解析消息头信息，并写入处理器自身状态字段。
 */
export interface IMessageReceiveHeaderHandler {
    /** 消息头长度。 */
    msgHeaderLength: number;

    /** 当前消息编号。 */
    id: number;

    /** 当前消息体长度。 */
    msgLength: number;

    /** 当前消息是否已压缩。 */
    isCompressed: boolean;

    /** 当前消息对应的 RPC 调用编号。 */
    rpcCallId: number;

    /** 当前消息错误码。 */
    errorCode: number;

    /** 当前消息体原始数据。 */
    bodyData: NetDataType;

    /**
     * 执行消息头解析。
     * @param data 底层收到的原始数据对象。
     * @returns 解析是否成功。
     */
    handler(data: Object): boolean;
}
