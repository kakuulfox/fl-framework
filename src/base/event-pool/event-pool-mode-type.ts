/*
 * @Author: Feeling
 * @Date: 2025-03-19 14:45:35
 * @LastEditTime: 2025-03-19 14:46:16
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\event-pool\event-pool-mode-type.ts
 * @Description: 
 */
export const enum EventPoolModeType {
    /**
     * 默认模式。
     */
    Default = 0,
    /**
     * 允许不存在事件处理函数。
     */
    AllowNoHandler = 1,
    /**
     * 允许存在多个事件处理函数。
     */
    AllowMultiHandler = 2,
    /**
     * 允许存在重复的事件处理函数。
     */
    AllowDuplicateHandler = 4,
}