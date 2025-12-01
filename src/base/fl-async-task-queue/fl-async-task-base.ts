/*
 * @Author: Feeling
 * @Date: 2025-11-17 11:21:03
 * @LastEditTime: 2025-12-01 11:24:27
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\fl-async-task-queue\fl-async-task-base.ts
 * @Description: 
*/

import { IReference } from "../reference-pool/i-reference";
import { ReferencePool } from "../reference-pool/reference-pool";
import { FLAsyncTaskData, FLAsyncTaskProgressor } from "./fl-async-task-queue";

export abstract class FLAsyncTaskBase implements IReference {
    protected _name: string = null;
    protected _weight: number = 1;
    protected _config: any = null; // 可选的配置参数
    private _taskData: FLAsyncTaskData | null = null; // 保存任务数据引用
    private _isCompleted: boolean = false; // 任务完成状态
    private _isSuccess: boolean = false; // 任务成功状态
    private _completionResolver: ((success: boolean) => void) | null = null; // 完成解析器

    /**
     * 初始化任务
     * @param name 任务名称
     * @param weight 任务权重
     * @param config 可选的配置参数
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

    set name(value: string) { this._name = value; }
    /**
     * 获取任务名称
     */
    get name(): string { return this._name; }

    set weight(value: number) { this._weight = value; }
    /**
     * 获取任务权重
     */
    get weight(): number { return this._weight; }

    set config(value: any) { this._config = value; }
    /**
     * 获取配置参数
     */
    get config(): any { return this._config; }

    /**
     * 检查任务是否已完成
     */
    get isCompleted(): boolean {
        return this._isCompleted;
    }

    /**
     * 检查任务是否成功完成
     */
    get isSuccess(): boolean {
        return this._isSuccess;
    }

    /**
     * 标记任务成功完成
     */
    private completeSuccess(): void {
        if (this._isCompleted) return;

        this._isCompleted = true;
        this._isSuccess = true;

        if (this._completionResolver) {
            this._completionResolver(true);
        }
    }

    /**
     * 标记任务失败
     */
    private completeFailure(): void {
        if (this._isCompleted) return;

        this._isCompleted = true;
        this._isSuccess = false;

        if (this._completionResolver) {
            this._completionResolver(false);
        }
    }

    protected finishTask(success: boolean): void {
        if (success) {
            this.completeSuccess();
        } else {
            this.completeFailure();
        }
    }


    /**
     * 抽象执行方法，子类必须实现
     */
    public abstract execute(taskData: FLAsyncTaskData, progress: FLAsyncTaskProgressor): Promise<boolean>;

    /**
     * 内部使用：创建可自行标记完成的执行包装
     */
    internalExecuteWithCompletion(taskData: FLAsyncTaskData, progress: FLAsyncTaskProgressor): Promise<boolean> {
        this._taskData = taskData;

        // 创建一个Promise，通过completeSuccess/completeFailure方法解析
        return new Promise<boolean>((resolve) => {
            this._completionResolver = resolve;

            // 调用原始execute方法，但忽略其返回值（优先使用completeSuccess/completeFailure）
            this.execute(taskData, progress).then((originalResult) => {
                // 如果任务没有通过completeSuccess/completeFailure标记完成，则使用execute的返回值
                if (!this._isCompleted) {
                    this._isCompleted = true;
                    this._isSuccess = originalResult;
                    resolve(originalResult);
                }
            }).catch((error) => {
                // 如果发生异常，标记为失败
                if (!this._isCompleted) {
                    this._isCompleted = true;
                    this._isSuccess = false;
                    if (taskData) {
                        taskData.error = error instanceof Error ? error : new Error(String(error));
                    }
                    resolve(false);
                }
            });
        });
    }

    /**
     * 获取父取消令牌
     */
    protected getParentCancellationToken(): FLAsyncTaskData["_internalParentCancellationToken"] {
        if (this._taskData) {
            return this._taskData._internalParentCancellationToken;
        }
        return null;
    }

    /**
     * 注册子任务队列
     */
    protected registerChildQueue(queue: any): void {
        if (this._taskData) {
            this._taskData.registerChildQueue(queue);
        }
    }

    /**
     * 实现IReference接口，清理资源
     */
    clear(): void {
        this._name = null;
        this._weight = 1;
        this._config = null;
        this._taskData = null;
        this._isCompleted = false;
        this._isSuccess = false;
        this._completionResolver = null;
        // 子类可以覆盖此方法以清理自己的资源
    }
}

export class FLAsyncTaskChain extends FLAsyncTaskBase {
    private _subTasks: { class: new () => FLAsyncTaskBase, name: string, weight: number, config?: any }[] = [];

    override initialize(name: string, weight: number = 1, config?: any): void {
        super.initialize(name, weight, config);
        // 初始化时清空子任务列表
        this._subTasks.length = 0;
    }

    /**
     * 添加子任务到任务链（传入任务类构造函数）
     */
    addSubTask(taskClass: new () => FLAsyncTaskBase,
        taskName: string,
        weight: number = 1,
        config?: any): FLAsyncTaskChain {
        this._subTasks.push({ class: taskClass, name: taskName, weight: weight, config: config });
        return this;
    }

    /**
     * 执行任务链，按顺序执行所有子任务
     */
    async execute(taskData: FLAsyncTaskData, progress: FLAsyncTaskProgressor): Promise<boolean> {
        if (this._subTasks.length === 0) {
            progress(1);
            this.finishTask(true); // 使用新的完成标记方法
            return true;
        }

        let accumulatedWeight = 0;
        const totalWeight = this._subTasks.reduce((sum, t) => sum + t.weight, 0);

        for (const subTaskInfo of this._subTasks) {
            const subTaskProgressWrapper = (p: number) => {
                const currentProgress = (accumulatedWeight + subTaskInfo.weight * p) / totalWeight;
                progress(currentProgress);
            };

            // 创建子任务数据
            const subTaskData = FLAsyncTaskData.create(subTaskInfo.name, () => Promise.resolve(true), subTaskInfo.weight);
            subTaskData.inputData = taskData.inputData;

            // 传递内部状态给子任务
            subTaskData._internalParentCancellationToken = taskData._internalParentCancellationToken;
            subTaskData._internalRegisterChildQueueCallback = taskData._internalRegisterChildQueueCallback;

            // 从对象池获取子任务实例
            const subTaskInstance = ReferencePool.acquire(subTaskInfo.class);
            subTaskInstance.initialize(subTaskInfo.name, subTaskInfo.weight, subTaskInfo.config);

            let success = false;
            try {
                // 使用新的internalExecuteWithCompletion方法而不是直接调用execute
                success = await subTaskInstance.internalExecuteWithCompletion(subTaskData, subTaskProgressWrapper);
            } catch (error) {
                taskData.error = error instanceof Error ? error : new Error(String(error));
                success = false;
            } finally {
                // 释放子任务实例回对象池
                ReferencePool.release(subTaskInstance);
            }

            if (!success) {
                this.finishTask(false); // 使用新的失败标记方法
                return false;
            }

            // 传递数据给下一个任务
            taskData.outputData = subTaskData.outputData;
            accumulatedWeight += subTaskInfo.weight;
        }

        progress(1);
        this.finishTask(true); // 使用新的完成标记方法
        return true;
    }

    /**
     * 清理资源
     */
    override clear(): void {
        super.clear();
        this._subTasks.length = 0;
    }
}