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
/**
 * taskagent接口。
 */
export interface ITaskAgent<T extends TaskBase> {
                        /**
     * 获取task。
     * @returns 结果对象。
     */
    get task(): T;

                        /**
     * 执行init。
     */
    init():void;

                        /**
     * 更新操作。
     * @param elapseSeconds 逻辑流逝秒数。
     * @param realElapseSeconds 真实流逝秒数。
     */
    update(elapseSeconds:number,realElapseSeconds:number):void;

                        /**
     * 执行shutdown。
     */
    shutdown():void;
    
                        /**
     * 启动操作。
     * @param task task。
     * @returns 结果对象。
     */
    start(task:T):StartTaskStatus;

                        /**
     * 执行reset。
     */
    reset():void;
}