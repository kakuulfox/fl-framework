/*
 * @Author: Feeling
 * @Date: 2025-03-20 15:48:56
 * @LastEditTime: 2025-03-20 15:50:15
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\task\task-status.ts
 * @Description: 任务状态。
 */
export const enum TaskStatus {
    /**
     * 空闲。
     */
    Free = 0,

    /**
     * 等待中。
     */
    Waiting,

    /**
     * 运行中。
     */
    Running,

    /**
     * 已完成。
     */
    Completed,

    /**
     * 失败。
     */
    Failed,

    /**
     * 已取消。
     */
    Canceled
}