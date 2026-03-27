import { NetDataType } from "../../enum/net-enum";

/**
 * 消息体接收处理器接口。
 * 负责把原始消息体转换为框架或业务可识别的结构。
 */
export interface IMessageReceiveBodyHandler {
    /**
     * 执行消息体解析。
     * @param source 原始消息体数据源。
     * @param messageObject 框架内部响应对象或业务承载对象。
     * @returns 解析是否成功。
     */
    handler(source: NetDataType, messageObject: Object): boolean;
}
