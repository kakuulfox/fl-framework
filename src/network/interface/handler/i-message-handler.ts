/*
 * @Author: Feeling
 * @Date: 2025-06-21 15:22:59
 * @LastEditTime: 2025-06-21 15:23:24
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\handler\i-message-handler.ts
 * @Description: 消息处理接口
 */
export interface IMessageHandler {
    /**
     * @description: 消息注册
     * @return {*}
     */
    register(): void;
}
