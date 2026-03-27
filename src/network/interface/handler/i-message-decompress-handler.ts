import { NetDataType } from "../../enum/net-enum";

/**
 * 消息解压处理器接口。
 * 负责对收到的压缩消息数据执行解压。
 */
export interface IMessageDecompressHandler {
    /**
     * 解压消息数据。
     * @param msg 压缩后的消息数据。
     * @returns 解压后的消息数据。
     */
    handler(msg: NetDataType): NetDataType;
}
