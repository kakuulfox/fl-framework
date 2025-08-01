import { StartTaskStatus } from "./start-task-status";
import { TaskBase } from "./task-base";

/*
 * @Author: Feeling
 * @Date: 2025-03-20 10:00:21
 * @LastEditTime: 2025-03-20 10:05:46
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\task-pool\i-task-agent.ts
 * @Description: 任务代理接口。
 */
export interface ITaskAgent<T extends TaskBase> {
    /**
     * 获取任务
     * 
     * @return {*}  {T}
     * @memberof ITaskAgent
     */
    get task(): T;

    /**
     * 初始化
     * 
     * @memberof ITaskAgent
     */
    init():void;

    /**
     * 更新
     * 
     * @param {number} elapseSeconds 逻辑流逝时间
     * @param {number} realElapseSeconds 真实流逝时间
     * @memberof ITaskAgent
     */
    update(elapseSeconds:number,realElapseSeconds:number):void;

    /**
     * 销毁
     * 
     * @memberof ITaskAgent
     */
    shutdown():void;
    
    /**
     * 启动任务
     * 
     * @returns {StartTaskStatus} 启动状态
     * @memberof ITaskAgent
     */
    start(task:T):StartTaskStatus;

    /**
     * 停止正在处理的任务并重置任务代理。
     * 
     * @memberof ITaskAgent
     */
    reset():void;
}