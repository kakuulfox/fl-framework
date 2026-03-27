/*
 * @Author: Feeling
 * @Date: 2025-03-20 22:52:14
 * @LastEditTime: 2026-03-26 12:25:00
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\task\index.ts
 * @Description: 
 */
export * from './i-task-module';
export * from './task-base';
export * from './task-status';
export * from './task-module';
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
