import { Constructor } from "../base/data-struct/type";
import { TaskBase } from "./task-base";

/*
 * @Author: Feeling
 * @Date: 2025-03-20 16:08:45
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\task\i-task-module.ts
 * @Description: 任务模块接口。
 */

/**
 * 任务模块接口。
 */
export interface ITaskModule {
    /**
     * 获取当前任务数量。
     * @returns 当前任务数量。
     */
    get count(): number;

    /**
     * 创建任务实例。
     * @param task 任务类型构造函数。
     * @param priority 任务优先级。
     * @returns 创建后的任务实例。
     */
    createTask<T extends TaskBase>(task: Constructor<T>, priority?: number): T;

    /**
     * 取消指定序列号对应的任务。
     * @param serialId 任务序列号。
     * @param reason 取消原因。
     * @returns 是否取消成功。
     */
    cancelTask(serialId: number, reason?: string): boolean;

    /**
     * 取消指定任务实例。
     * @param task 任务实例。
     * @param reason 取消原因。
     * @returns 是否取消成功。
     */
    cancelTask(task: TaskBase, reason?: string): boolean;

    /**
     * 取消当前所有可取消的任务。
     * @param reason 取消原因，可选。
     */
    cancelAllTasks(reason?: string): void;

    /**
     * 取消当前所有可取消的任务。
     * @param reason 取消原因，可选。
     * @deprecated 请尽快使用 `cancelAllTasks`，此方法仅用于兼容旧拼写。
     */
    cancleAllTasks(reason?: string): void;
}
