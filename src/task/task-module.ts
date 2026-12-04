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
 * @LastEditTime: 2026-03-27 20:35:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\task\task-manager.ts
 * @Description: 任务管理模块实现。
 */

/**
 * 任务管理模块。
 * 负责创建、轮询、取消和销毁运行中的任务实例。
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
     * 获取当前正在管理的任务数量。
     * @returns 当前任务数量。
     */
    get count(): number {
        return this._taskList.count;
    }

    /**
     * 更新任务管理器。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSec 真实流逝时间，单位秒。
     */
    public update(elapseSeconds: number, realElapseSec: number): void {
        let updateError: unknown = null;
        let current = this._taskList.first;
        while (current) {
            const next = current.next;
            const task = current.value;
            let forceRemove = false;
            try {
                if (task.status === TaskStatus.Free) {
                    throw new FlFrameworkException("Task status is invalid.");
                }
                if (task.status === TaskStatus.Waiting) {
                    task.onStarted();
                }
                if (task.status === TaskStatus.Running) {
                    task.onUpdate(elapseSeconds, realElapseSec);
                }
            } catch (error) {
                updateError ??= error;
                forceRemove = true;
                if (task.status === TaskStatus.Waiting || task.status === TaskStatus.Running) {
                    try {
                        const errorMessage = error instanceof Error ? error.message : String(error);
                        task.onFailure(errorMessage);
                    } catch (taskFailureError) {
                        updateError ??= taskFailureError;
                    }
                }
            }

            if (forceRemove || (task.status !== TaskStatus.Waiting && task.status !== TaskStatus.Running)) {
                this._taskList.remove(current);
                try {
                    ReferencePool.release(task);
                } catch (error) {
                    updateError ??= error;
                }
            }
            current = next;
        }

        if (updateError != null) {
            throw updateError;
        }
    }

    /**
     * 销毁任务模块并释放所有任务。
     */
    public override destroy(): void {
        let destroyError: unknown = null;
        try {
            this.cancelAllTasks();
        } catch (error) {
            destroyError = error;
        }

        for (const task of this._taskList) {
            try {
                ReferencePool.release(task);
            } catch (error) {
                destroyError ??= error;
            }
        }
        this._taskList.clear();

        if (destroyError != null) {
            throw destroyError;
        }
    }

    /**
     * 创建任务。
     * @param taskType 任务类型构造函数。
     * @param priority 任务优先级。
     * @returns 创建后的任务实例。
     */
    createTask<T extends TaskBase>(taskType: Constructor<T>, priority?: number): T {
        const task = ReferencePool.acquire(taskType);
        try {
            task.init(++this._serial, priority);
            task.onCreated();
        } catch (error) {
            ReferencePool.release(task);
            throw error;
        }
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

    /**
     * 取消指定任务。
     * @param task 任务实例或任务序列号。
     * @param reason 取消原因，可选。
     * @returns 是否成功发起取消。
     */
    cancelTask(task: number | TaskBase, reason?: string): boolean {
        const isNumberKey = typeof task === "number";
        const serialId = isNumberKey ? task : task?.serialId ?? 0;
        for (const item of this._taskList) {
            if (isNumberKey ? item.serialId !== serialId : item !== task) {
                continue;
            }
            if (item.status != TaskStatus.Waiting && item.status != TaskStatus.Running) {
                return false;
            }
            item.onCancel(reason ?? "");
            return true;
        }

        return false;
    }

    /**
     * 取消所有当前任务。
     * @param reason 取消原因，可选。
     */
    cancelAllTasks(reason?: string): void {
        let cancelError: unknown = null;
        for (const task of this._taskList) {
            if (task.status != TaskStatus.Waiting && task.status != TaskStatus.Running) {
                continue;
            }
            try {
                task.onCancel(reason ?? "");
            } catch (error) {
                cancelError ??= error;
            }
        }

        if (cancelError != null) {
            throw cancelError;
        }
    }

    /**
     * 取消所有当前任务。
     * @param reason 取消原因，可选。
     * @deprecated 请尽快使用 `cancelAllTasks`，此方法仅用于兼容旧拼写。
     */
    cancleAllTasks(reason?: string): void {
        this.cancelAllTasks(reason);
    }

    /**
     * 初始化任务模块内部状态。
     */
    public override init(): void {
        if (this._taskList.count > 0) {
            throw new FlFrameworkException("Task manager must be empty before init.");
        }
        this._taskList.clear();
        this._serial = 0;
    }
}
