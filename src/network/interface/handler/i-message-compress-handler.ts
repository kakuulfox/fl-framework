import { NetDataType } from "../../enum/net-enum";

/**
 * 消息压缩处理器接口。
 * 负责对待发送消息数据执行压缩。
 */
export interface IMessageCompressHandler {
    /**
     * 压缩消息数据。
     * @param msg 原始消息数据。
     * @returns 压缩后的消息数据。
     */
    handler(msg: NetDataType): NetDataType;
}
