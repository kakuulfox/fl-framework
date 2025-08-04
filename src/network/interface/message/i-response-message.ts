/*
 * @Author: Feeling
 * @Date: 2025-06-21 16:05:44
 * @LastEditTime: 2025-07-22 17:54:26
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\message\i-response-message.ts
 * @Description: 客户端响应消息接口
 */

export interface IResponseMessage {
    /**
     * 错误码 非 0 表示错误
    */
    errorCode: number

}
