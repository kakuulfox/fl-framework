/*
 * @Author: Feeling
 * @Date: 2025-03-30 17:05:24
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\entity\entity-status.ts
 * @Description: 实体生命周期状态枚举。
 */
export const enum EntityStatus {
    /**
     * 未知状态。
     */
    Unknown = 0,

    /**
     * 即将初始化。
     */
    WillInit,

    /**
     * 初始化完成。
     */
    Inited,

    /**
     * 即将显示。
     */
    WillShow,

    /**
     * 显示完成。
     */
    Showed,

    /**
     * 即将隐藏。
     */
    WillHide,

    /**
     * 隐藏完成。
     */
    Hidden,

    /**
     * 即将回收。
     */
    WillRecycle,

    /**
     * 回收完成。
     */
    Recycled
}
