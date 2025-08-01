import { Constructor } from "../base/data-struct/type";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkLinkedList } from "../base/framework/core/fl-framework-linkedlist";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { ITaskModule } from "./i-task-module";
import { TaskBase } from "./task-base";
import { TaskStatus } from "./task-status";

/*
 * @Author: Feeling
 * @Date: 2025-03-20 16:16:57
 * @LastEditTime: 2025-03-23 12:47:22
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\task\task-manager.ts
 * @Description: 
 */
export class TaskManager extends FLFrameworkModule implements ITaskModule {
    private readonly _taskList: FLFrameworkLinkedList<TaskBase>;
    private _serial: number;
    constructor() {
        super();
        this._taskList = new FLFrameworkLinkedList<TaskBase>();
        this._serial = 0;
    }

    /**
     * 任务数量
     */
    get count(): number {
        return this._taskList.count;
    }

    /**
     * 创建任务
     * 
     * @param {Constructor} task 任务类型
     * @param {number} [priority] 优先级
     * @returns {T} 
     * @memberof ITaskManager
     */
    public update(elapseSeconds: number, realElapseSec: number) {
        let current = this._taskList.first;
        while (current) {
            const task = current.value;
            if (task.status === TaskStatus.Free) {
                throw new FlFrameworkException("Task status is invalid.");
            }
            if (task.status === TaskStatus.Waiting) {
                task.onStarted();
            }
            if (task.status === TaskStatus.Running) {
                task.onUpdate(elapseSeconds, realElapseSec);
                current = current.next;
            } else {
                const next = current.next;
                this._taskList.remove(current);
                ReferencePool.release(task);
                current = next;
            }
        }
    }

    public override destroy(): void {
        this.cancleAllTasks(null);
        for (const task of this._taskList) {
            ReferencePool.release(task);
        }
        this._taskList.clear();
    }

    /**
     * 创建任务。
     * @param task 任务类型。
     * @param priority 优先级。
     * @returns 任务。
     */
    createTask<T extends TaskBase>(taskType: Constructor<T>, priority?: number): T {
        const task = ReferencePool.acquire(taskType);
        task.init(++this._serial, priority);
        task.onCreated();
        let current = this._taskList.first;
        while (current) {
            if (task.priority > current.value.priority) {
                break;
            }
            current = current.next;
        }
        if (current) {
            this._taskList.addBefore(current, task);
        } else {
            this._taskList.addLast(task);
        }
        return task;
    }
    cancelTask(serialId: number, reason?: string): boolean;
    cancelTask(task: TaskBase, reason?: string): boolean;
    cancelTask(task: number | TaskBase, reason?: string): boolean {
        let serialId = 0;
        if (typeof task === "number") {
            serialId = task;
        } else {
            serialId = task.serialId;
        }
        for (const task of this._taskList) {
            if (task.serialId !== serialId) {
                continue;
            }
            if (task.status != TaskStatus.Waiting && task.status != TaskStatus.Running) {
                return false;
            }
            task.onCancel(reason);
            return true;
        }

        return false;
    }
    cancleAllTasks(reason: string): void {
        for (const task of this._taskList) {
            if (task.status != TaskStatus.Waiting && task.status != TaskStatus.Running) {
                continue
            }
            task.onCancel(reason);
        }
    }
    public override init(): void {
        this._taskList.clear();
        this._serial = 0;
    }


}