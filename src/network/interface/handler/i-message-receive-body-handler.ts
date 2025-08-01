

/*
 * @Author: Feeling
 * @Date: 2025-06-21 16:24:09
 * @LastEditTime: 2025-06-21 16:25:45
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\handler\i-message-receive-body-handler.ts
 * @Description: 消息体处理接口
*/

import { NetDataType } from "../../enum/net-enum";
export interface IMessageReceiveBodyHandler {
    /**
     * 消息体处理
     * @param source 消息源
     * @param messageId 消息ID
     * @param messageObject 消息体对象
     */
    handler(source: NetDataType, messageObject: Object): boolean;

}
