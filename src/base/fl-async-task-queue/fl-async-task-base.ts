/*
 * @Author: Feeling
 * @Date: 2025-11-17 11:21:03
 * @LastEditTime: 2025-12-02 10:14:26
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\fl-async-task-queue\fl-async-task-base.ts
 * @Description:
 */

import { IReference } from "../reference-pool/i-reference";
import { ReferencePool } from "../reference-pool/reference-pool";
import { FLAsyncTaskData, FLAsyncTaskProgressor } from "./fl-async-task-queue";

/**
 * 异步任务基类。
 * 子类通过实现 `execute` 定义任务逻辑；若任务完成依赖外部异步回调，
 * 也可以在回调中调用 `finishTask` 主动结束任务。
 */
export abstract class FLAsyncTaskBase implements IReference {
    /** 任务名称。 */
    protected _name: string = null!;
    /** 任务权重，用于进度计算。 */
    protected _weight: number = 1;
    /** 任务配置，由业务层按需定义。 */
    protected _config: any = null;
    /** 当前执行时绑定的任务数据。 */
    private _taskData: FLAsyncTaskData | null = null;
    /** 任务是否已经结束。 */
    private _isCompleted: boolean = false;
    /** 任务结束时是否成功。 */
    private _isSuccess: boolean = false;
    /** 内部完成回调，用于桥接同步返回与异步手动结束。 */
    private _completionResolver: ((success: boolean) => void) | null = null;

    /**
     * 初始化任务实例。
     * @param name 任务名称。
     * @param weight 任务权重，用于总体进度折算。
     * @param config 任务配置对象，由具体任务自行解释。
     */
    initialize(name: string, weight: number = 1, config?: any): void {
        this._name = name;
        this._weight = weight;
        this._config = config;
        this._isCompleted = false;
        this._isSuccess = false;
        this._taskData = null;
        this._completionResolver = null;
    }

    /**
     * 设置任务名称。
     * @param value 任务名称。
     */
    set name(value: string) { this._name = value; }

    /**
     * 获取任务名称。
     */
    get name(): string { return this._name; }

    /**
     * 设置任务权重。
     * @param value 任务权重。
     */
    set weight(value: number) { this._weight = value; }

    /**
     * 获取任务权重。
     */
    get weight(): number { return this._weight; }

    /**
     * 设置任务配置。
     * @param value 任务配置对象。
     */
    set config(value: any) { this._config = value; }

    /**
     * 获取任务配置。
     */
    get config(): any { return this._config; }

    /**
     * 获取任务是否已经结束。
     */
    get isCompleted(): boolean {
        return this._isCompleted;
    }

    /**
     * 获取任务是否成功完成。
     */
    get isSuccess(): boolean {
        return this._isSuccess;
    }

    /**
     * 将任务标记为成功结束。
     */
    private completeSuccess(): void {
        if (this._isCompleted) {
            return;
        }

        this._isCompleted = true;
        this._isSuccess = true;

        if (this._completionResolver) {
            this._completionResolver(true);
        }
    }

    /**
     * 将任务标记为失败结束。
     */
    private completeFailure(): void {
        if (this._isCompleted) {
            return;
        }

        this._isCompleted = true;
        this._isSuccess = false;

        if (this._completionResolver) {
            this._completionResolver(false);
        }
    }

    /**
     * 供子类在异步回调中主动结束任务。
     * @param success 任务是否成功。
     */
    protected finishTask(success: boolean): void {
        if (success) {
            this.completeSuccess();
        } else {
            this.completeFailure();
        }
    }

    /**
     * 执行任务逻辑。
     * @param taskData 任务上下文数据。
     * @param progress 进度回调，取值范围为 `0-1`。
     * @returns 任务是否执行成功。
     */
    public abstract execute(taskData: FLAsyncTaskData, progress: FLAsyncTaskProgressor): Promise<boolean>;

    /**
     * 框架内部执行入口。
     * 兼容两种任务完成方式：
     * 1. `execute` 直接返回布尔结果；
     * 2. 子类在外部异步回调中调用 `finishTask`。
     * @param taskData 任务上下文数据。
     * @param progress 进度回调。
     * @returns 任务是否执行成功。
     */
    internalExecuteWithCompletion(taskData: FLAsyncTaskData, progress: FLAsyncTaskProgressor): Promise<boolean> {
        this._taskData = taskData;

        return new Promise<boolean>((resolve, reject) => {
            this._completionResolver = resolve;

            Promise.resolve()
                .then(() => this.execute(taskData, progress))
                .then((originalResult) => {
                    if (!this._isCompleted) {
                        this._isCompleted = true;
                        this._isSuccess = originalResult;
                        resolve(originalResult);
                    }
                })
                .catch((error) => {
                    if (!this._isCompleted) {
                        this._isCompleted = true;
                        this._isSuccess = false;
                        reject(error);
                    }
                });
        });
    }

    /**
     * 获取父级队列传入的取消令牌。
     * 用于子任务读取上层取消状态。
     */
    protected getParentCancellationToken(): FLAsyncTaskData["_internalParentCancellationToken"] {
        if (this._taskData) {
            return this._taskData._internalParentCancellationToken;
        }
        return null;
    }

    /**
     * 注册子任务队列。
     * 子任务内部创建的新队列会交由父级队列统一取消与管理。
     * @param queue 子任务队列实例。
     */
    protected registerChildQueue(queue: any): void {
        if (this._taskData) {
            this._taskData.registerChildQueue(queue);
        }
    }

    /**
     * 清理引用对象状态。
     */
    clear(): void {
        this._name = null!;
        this._weight = 1;
        this._config = null;
        this._taskData = null;
        this._isCompleted = false;
        this._isSuccess = false;
        this._completionResolver = null;
    }
}

/**
 * 任务链。
 * 用于把多个 `FLAsyncTaskBase` 子任务按顺序组织为一个复合任务，
 * 前一个子任务的输出会作为下一个子任务的输入。
 */
export class FLAsyncTaskChain extends FLAsyncTaskBase {
    /** 顺序子任务定义列表。 */
    private _subTasks: { class: new () => FLAsyncTaskBase; name: string; weight: number; config?: any }[] = [];

    /**
     * 初始化任务链。
     * @param name 任务链名称。
     * @param weight 任务链整体权重。
     * @param config 任务链配置。
     */
    override initialize(name: string, weight: number = 1, config?: any): void {
        super.initialize(name, weight, config);
        this._subTasks.length = 0;
    }

    /**
     * 向任务链追加一个子任务。
     * @param taskClass 子任务类型构造函数。
     * @param taskName 子任务名称。
     * @param weight 子任务权重。
     * @param config 子任务配置。
     * @returns 当前任务链实例，便于链式调用。
     */
    addSubTask(
        taskClass: new () => FLAsyncTaskBase,
        taskName: string,
        weight: number = 1,
        config?: any
    ): FLAsyncTaskChain {
        this._subTasks.push({ class: taskClass, name: taskName, weight, config });
        return this;
    }

    /**
     * 顺序执行任务链中的所有子任务。
     * @param taskData 任务上下文数据。
     * @param progress 进度回调。
     * @returns 是否全部执行成功。
     */
    async execute(taskData: FLAsyncTaskData, progress: FLAsyncTaskProgressor): Promise<boolean> {
        if (this._subTasks.length === 0) {
            progress(1);
            this.finishTask(true);
            return true;
        }

        let accumulatedWeight = 0;
        const totalWeight = this._subTasks.reduce((sum, t) => sum + t.weight, 0);
        let currentInputData = taskData.inputData;

        for (const subTaskInfo of this._subTasks) {
            const subTaskProgressWrapper = (p: number) => {
                const currentProgress = (accumulatedWeight + subTaskInfo.weight * p) / totalWeight;
                progress(currentProgress);
            };

            const subTaskData = FLAsyncTaskData.create(
                subTaskInfo.name,
                () => Promise.resolve(true),
                subTaskInfo.weight
            );
            subTaskData.inputData = currentInputData;
            subTaskData._internalParentCancellationToken = taskData._internalParentCancellationToken;
            subTaskData._internalRegisterChildQueueCallback = taskData._internalRegisterChildQueueCallback;

            const subTaskInstance = ReferencePool.acquire(subTaskInfo.class);
            subTaskInstance.initialize(subTaskInfo.name, subTaskInfo.weight, subTaskInfo.config);

            let success = false;
            let subTaskOutputData: any = null;
            try {
                success = await subTaskInstance.internalExecuteWithCompletion(subTaskData, subTaskProgressWrapper);
                subTaskOutputData = subTaskData.outputData;
            } catch (error) {
                taskData.error = error instanceof Error ? error : new Error(String(error));
                success = false;
            } finally {
                ReferencePool.release(subTaskInstance);
                ReferencePool.release(subTaskData);
            }

            if (!success) {
                this.finishTask(false);
                return false;
            }

            taskData.outputData = subTaskOutputData;
            currentInputData = subTaskOutputData;
            accumulatedWeight += subTaskInfo.weight;
        }

        progress(1);
        this.finishTask(true);
        return true;
    }

    /**
     * 清理任务链状态。
     */
    override clear(): void {
        super.clear();
        this._subTasks.length = 0;
    }
}
