/*
 * @Author: Feeling
 * @Date: 2026-04-07
 * @LastEditTime: 2026-04-07
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\task\task-infra.ts
 * @Description: 任务基础设施公开导出聚合，供 taskInfra 命名空间使用。
 */

export { FLAsyncTask } from "../base/fl-async-task-queue/fl-async-task";
export {
    FLAsyncTaskQueue,
    FLAsyncTaskData,
    FLAsyncTaskExecuteMode
} from "../base/fl-async-task-queue/fl-async-task-queue";
export type {
    FLAsyncTaskCancellationToken,
    FLAsyncTaskProgressor,
    FLAsyncTaskRunner
} from "../base/fl-async-task-queue/fl-async-task-queue";
export { FLAsyncTaskBase, FLAsyncTaskChain } from "../base/fl-async-task-queue/fl-async-task-base";
export { TaskPool } from "../base/task-pool/task-pool";
export { TaskBase as AgentTaskBase } from "../base/task-pool/task-base";
export { ITaskAgent } from "../base/task-pool/i-task-agent";
export { StartTaskStatus } from "../base/task-pool/start-task-status";
export { TaskInfo } from "../base/task-pool/task-info";
export { TaskInfoStatus } from "../base/task-pool/task-info-status";
