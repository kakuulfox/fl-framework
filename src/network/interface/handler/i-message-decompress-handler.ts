/*
 * @Author: Feeling
 * @Date: 2025-06-20 18:05:15
 * @LastEditTime: 2025-07-31 13:50:38
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\handler\i-message-decompress-handler.ts
 * @Description: 消息解压器接口定义，用于解压压缩后的消息
*/

import { NetDataType } from "../../enum/net-enum";

export interface IMessageDecompressHandler {
    /**
     * @description: 消息解压缩处理函数。
     * @param {Uint8Array} msg 要处理的消息。
     * @return {Uint8Array} 处理后的消息。
    */
    handler(msg: NetDataType): NetDataType;
}
