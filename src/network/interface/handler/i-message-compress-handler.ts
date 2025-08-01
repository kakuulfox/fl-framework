

/*
 * @Author: Feeling
 * @Date: 2025-06-20 18:03:49
 * @LastEditTime: 2025-07-31 13:50:05
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\handler\i-message-compress-handler.ts
 * @Description: 消息压缩器接口定义，用于压缩消息数据
*/

import { NetDataType } from "../../enum/net-enum";
export interface IMessageCompressHandler {

    /**
     * @description: 消息压缩处理函数。
     * @param {Uint8Array} msg 要处理的消息。
     * @return {Uint8Array} 处理后的消息。
    */
    handler(msg: NetDataType): NetDataType;
}