/*
 * @Author: Feeling
 * @Date: 2025-03-20 09:43:38
 * @LastEditTime: 2025-03-20 17:13:24
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\task-pool\task-info-status.ts
 * @Description: 任务状态。
 */
export const enum TaskInfoStatus {
    /**
     * 默认状态
     */
    Todo = 0,
    /**
     * 运行中
     */
    Doing = 1,

    /**
     * 完成
     */
    Complete = 3,
}