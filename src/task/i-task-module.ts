import { Constructor } from "../base/data-struct/type";
import { TaskBase } from "./task-base";

/*
 * @Author: Feeling
 * @Date: 2025-03-20 16:08:45
 * @LastEditTime: 2025-04-21 19:47:58
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\task\i-task-module.ts
 * @Description: 
 */
export interface ITaskModule {

    /**
     * 任务数量
     */
    get count(): number;

    /**
     * 创建任务
     * 
     * @param {Constructor} task 任务类型
     * @param {number} [priority] 优先级
     * @returns {T} 
     * @memberof ITaskManager
     */
    createTask<T extends TaskBase>(task: Constructor<T>, priority?: number): T;

    /**
     * 取消任务
     * 
     * @param {number} serialId 任务序列号
     * @param {boolean} [reason] 取消原因
     * @returns {boolean} 
     * @memberof ITaskManager
     */
    cancelTask(serialId: number, reason?: string): boolean;
    cancelTask(task: TaskBase, reason?: string): boolean;
    /**
     * 取消所有任务
     * 
     * @param {boolean} [reason] 取消原因
     * @memberof ITaskManager
     */
    cancleAllTasks(reason: string): void;
}