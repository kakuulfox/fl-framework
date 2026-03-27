/*
 * @Author: Feeling
 * @Date: 2025-03-20 10:06:57
 * @LastEditTime: 2025-03-20 15:35:22
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\task-pool\task-pool.ts
 * @Description: 任务池。
 */

import { Stack } from "../../util/stack";
import { FlFrameworkException } from "../framework/core/fl-framework-exception";
import { FLFrameworkLinkedList } from "../framework/core/fl-framework-linkedlist";
import { ReferencePool } from "../reference-pool/reference-pool";
import { ITaskAgent } from "./i-task-agent";
import { StartTaskStatus } from "./start-task-status";
import { TaskBase } from "./task-base";
import { TaskInfo } from "./task-info";
import { TaskInfoStatus } from "./task-info-status";

export class TaskPool<T extends TaskBase> {
    private readonly _freeAgentStack: Stack<ITaskAgent<T>>;
    private readonly _workingAgentList: FLFrameworkLinkedList<ITaskAgent<T>>;
    private readonly _waitingTaskList: FLFrameworkLinkedList<T>;
    private _paused: boolean;

    constructor() {
        this._freeAgentStack = new Stack<ITaskAgent<T>>();
        this._workingAgentList = new FLFrameworkLinkedList<ITaskAgent<T>>();
        this._waitingTaskList = new FLFrameworkLinkedList();
        this._paused = false;
    }

    public get paused() {
        return this._paused;
    }
    public set paused(value: boolean) {
        this._paused = value;
    }

    /**
     * 获取空闲代理数量。
     */
    public get freeAgentCount() {
        return this._freeAgentStack.size;
    }

    /**
     * 获取正在处理的代理数量。
     */
    public get workingAgentCount() {
        return this._workingAgentList.count;
    }

    /**
     * 获取代理总数量。
     */
    public get totalAgentCount(): number {
        return this.freeAgentCount + this.workingAgentCount;
    }

    /**
     * 获取等待处理的任务数量。
     */
    public get waitingTaskCount() {
        return this._waitingTaskList.count;
    }

    /**
     * 任务池轮询。
     * @param elapseSeconds  逻辑流逝时间，以秒为单位
     * @param realElapseSeconds  真实流逝时间，以秒为单位
     */
    update(elapseSeconds: number, realElapseSeconds: number) {
        if (this._paused) {
            return;
        }
        this.processRunningTasks(elapseSeconds, realElapseSeconds);
        this.processWaitingTasks(elapseSeconds, realElapseSeconds);
    }

    public shutdown() {
        this._paused = true;
        for (const task of this._waitingTaskList) {
            ReferencePool.release(task);
        }
        this._waitingTaskList.clear();

        for (const workingAgent of this._workingAgentList) {
            const task = workingAgent.task;
            if (task) {
                workingAgent.reset();
                ReferencePool.release(task);
            }
            workingAgent.shutdown();
        }
        this._workingAgentList.clear();

        while (this._freeAgentStack.size > 0) {
            const freeAgent = this._freeAgentStack.pop();
            freeAgent?.shutdown();
        }
        this._freeAgentStack.clear();
    }

    /**
     * 添加任务代理。
     * @param agent  任务代理
     */
    public addAgent(agent: ITaskAgent<T>) {
        if (!agent) {
            throw new FlFrameworkException("Task agent is invalid.");
        }
        agent.init();
        this._freeAgentStack.push(agent);
    }

    /**
     * 添加任务。
     * @param task  任务
     */
    public addTask(task: T) {
        let current = this._waitingTaskList.last;
        while (current) {
            if (task.priority < current.value.priority) {
                break;
            }
            current = current.prev;
        }
        if (current) {
            this._waitingTaskList.addAfter(current, task);
        } else {
            this._waitingTaskList.addLast(task);
        }
    }

    /**
     * 移除任务。
     * @param serialId 要移除任务的序列编号。
     * @returns 是否移除任务成功。
     */
    public removeTask(serialId: number): boolean {
        for (const task of this._waitingTaskList) {
            if (task.serialId === serialId) {
                this._waitingTaskList.remove(task);
                ReferencePool.release(task);
                return true;
            }
        }
        for (const workingAgent of this._workingAgentList) {
            const task = workingAgent.task;
            if (task.serialId === serialId) {
                workingAgent.reset();
                this._freeAgentStack.push(workingAgent);
                this._workingAgentList.remove(workingAgent);
                ReferencePool.release(task);
                return true;
            }
        }
        return false;
    }

    public removeAllTasks(): void {
        for (const task of this._waitingTaskList) {
            ReferencePool.release(task);
        }
        this._waitingTaskList.clear();
        for (const workingAgent of this._workingAgentList) {
            const task = workingAgent.task;
            workingAgent.reset();
            this._freeAgentStack.push(workingAgent);
            ReferencePool.release(task);
        }
        this._workingAgentList.clear();
    }

    /**
     * 获取所有任务信息列表。
     *
     * @param results 传递复用list以减少GC
     */
    getAllTaskInfoList(results?: TaskInfo[]) {
        results = results || new Array<TaskInfo>();

        for (const workingAgent of this._workingAgentList) {
            const task = workingAgent.task;
            const taskInfo = new TaskInfo(task.serialId, task.priority, task.isDone ? TaskInfoStatus.Complete : TaskInfoStatus.Doing, task.description);
            results.push(taskInfo);
        }

        for (const task of this._waitingTaskList) {
            results.push(new TaskInfo(task.serialId, task.priority, TaskInfoStatus.Todo, task.description));
        }
        return results;
    }

    private processRunningTasks(elapseSeconds: number, realElapseSeconds: number) {
        let current = this._workingAgentList.first;
        while (current) {
            const task = current.value.task;
            if(!task.isDone){
                current.value.update(elapseSeconds, realElapseSeconds);
                current = current.next;
                continue;
            }
            const next = current.next;
            current.value.reset();
            this._freeAgentStack.push(current.value);
            this._workingAgentList.remove(current);
            ReferencePool.release(task);
            current = next;
        }
    }

    private processWaitingTasks(elapseSeconds: number, realElapseSeconds: number) {
        let current = this._waitingTaskList.first;
        while (current && this.freeAgentCount > 0) {
            const agent = this._freeAgentStack.pop();
            const agentNode = this._workingAgentList.addLast(agent);
            const task = current.value;

            const next = current.next;
            const status = agent.start(task);
            if(status === StartTaskStatus.Done || status === StartTaskStatus.HasToWait || status === StartTaskStatus.UnknownError){
                agent.reset();
                this._workingAgentList.remove(agentNode);
                this._freeAgentStack.push(agent);
            }

            if(status === StartTaskStatus.Done || status === StartTaskStatus.CanResume || status === StartTaskStatus.UnknownError){
                this._waitingTaskList.remove(current);
            }
            if(status === StartTaskStatus.Done || status === StartTaskStatus.UnknownError){
                ReferencePool.release(task);
            }
            current = next;
        }
    }
}
