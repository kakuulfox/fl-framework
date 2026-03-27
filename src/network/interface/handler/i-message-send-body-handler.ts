/*
 * @Author: Feeling
 * @Date: 2025-06-21 16:12:16
 * @LastEditTime: 2025-07-31 10:43:40
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\handler\i-message-send-body-handler.ts
 * @Description: 网络消息包体接口。
*/
/**
 * 消息发送消息体处理器接口。
 */
export interface IMessageSendBodyHandler {
                        /**
     * 执行handle。
     * @param message message。
     * @returns 结果对象。
     */
    handle(message: ArrayBuffer): true;
}
