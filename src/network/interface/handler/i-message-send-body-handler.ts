/*
 * @Author: Feeling
 * @Date: 2025-06-21 16:12:16
 * @LastEditTime: 2025-07-31 10:43:40
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\handler\i-message-send-body-handler.ts
 * @Description: 网络消息包体接口。
*/
export interface IMessageSendBodyHandler {
    /**
     * 处理消息包体。
     * @param message 消息包体。
     * @returns 处理后的消息包体。
    */
    handle(message: ArrayBuffer): true;
}
