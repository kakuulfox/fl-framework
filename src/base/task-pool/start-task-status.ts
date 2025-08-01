/*
 * @Author: Feeling
 * @Date: 2025-03-20 10:04:24
 * @LastEditTime: 2025-03-20 10:04:36
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\task-pool\start-task-status.ts
 * @Description: 开始处理任务的状态。
 */
export const enum StartTaskStatus {
    /**
     * 可以立刻处理完成此任务。
     */
    Done = 0,
    /**
     * 可以继续处理此任务。
     */
    CanResume,
    /**
     * 不能继续处理此任务，需等待其它任务执行完成。
     */
    HasToWait,
    /**
     * 不能继续处理此任务，出现未知错误。
     */
    UnknownError,
}