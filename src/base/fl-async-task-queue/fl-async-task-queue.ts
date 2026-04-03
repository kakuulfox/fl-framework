/*
 * @Author: Feeling
 * @Date: 2025-05-06 14:06:12
 * @LastEditTime: 2025-12-02 09:38:20
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\fl-async-task-queue\fl-async-task-queue.ts
 * @Description: 增强版异步任务队列，支持嵌套队列、顺序与并行执行、超时、重试、优先级与取消控制。
*/

import { Constructor } from "../data-struct/type";
import { FlFrameworkException } from "../framework/core/fl-framework-exception";
import { FLLogger } from "../fl-logger";
import { IReference } from "../reference-pool/i-reference";
import { ReferencePool } from "../reference-pool/reference-pool";
import { FLAsyncTaskBase } from "./fl-async-task-base";

/**
 * 异步任务进度回调。
 * 参数范围为 `0-1`。
 */
export type FLAsyncTaskProgressor = (p: number) => void;

/**
 * 异步任务执行函数签名。
 * @param task 当前任务数据。
 * @param progress 进度回调。
 * @returns 任务是否执行成功。
 */
export type FLAsyncTaskRunner = (task: FLAsyncTaskData, progress: FLAsyncTaskProgressor) => Promise<boolean>;

/**
 * 扩展取消令牌定义。
 */
export type FLAsyncTaskCancellationToken = {
    /** 当前令牌是否已取消。 */
    isCancelled: boolean;
    /** 取消当前令牌及其依赖令牌。 */
    cancel: () => void;
    /** 添加依赖取消令牌。 */
    addDependency: (token: FLAsyncTaskCancellationToken) => void;
    /** 移除依赖取消令牌。 */
    removeDependency: (token: FLAsyncTaskCancellationToken) => void;
    /** 存储依赖取消令牌集合。 */
    _dependencies: Set<FLAsyncTaskCancellationToken>;
};

/**
 * 任务队列执行模式。
 */
export enum FLAsyncTaskExecuteMode {
    /**
     * 顺序执行。
    */
    SEQUENCE,
    /**
     * 并行执行。
    */
    PARALLEL
}

export class FLAsyncTaskData implements IReference {

    private _name: string;
    private _runner: FLAsyncTaskRunner;
    private _weight: number;
    private _delay: number = 0;
    private _inputData: any;
    private _outputData: any;
    private _error: Error | null = null;
    private _timeout: number = 0; // 超时时间，单位为秒，0 表示不超时
    private _retryCount: number = 0; // 重试次数
    private _retryDelay: number = 1; // 重试间隔，单位为秒
    private _priority: number = 0; // 任务优先级，数字越大优先级越高

    set delay(delay: number) { this._delay = delay; }
    get delay(): number { return this._delay; }

    /**
     * 设置任务超时时间。
     * 单位为秒，`0` 表示不设置超时。
     * @param timeout 超时时长。
     */
    set timeout(timeout: number) { this._timeout = timeout; }

    /**
     * 获取任务超时时间。
     */
    get timeout(): number { return this._timeout; }

    /**
     * 设置任务重试次数。
     * @param count 重试次数。
     */
    set retryCount(count: number) { this._retryCount = count; }

    /**
     * 获取任务重试次数。
     */
    get retryCount(): number { return this._retryCount; }

    /**
     * 设置任务重试间隔。
     * @param delay 间隔秒数。
     */
    set retryDelay(delay: number) { this._retryDelay = delay; }

    /**
     * 获取任务重试间隔。
     */
    get retryDelay(): number { return this._retryDelay; }

    /**
     * 设置任务优先级。
     * @param priority 优先级数值，越大越优先。
     */
    set priority(priority: number) { this._priority = priority; }

    /**
     * 获取任务优先级。
     */
    get priority(): number { return this._priority; }

    /**
     * 获取任务名称。
    */
    get name(): string { return this._name; }

    /**
     * 获取任务执行函数。
    */
    get runner(): FLAsyncTaskRunner { return this._runner; }

    /**
     * 获取任务权重。
    */
    get weight(): number { return this._weight; }

    /**
     * 获取任务输入数据。
    */
    get inputData(): any { return this._inputData; }
    set inputData(data: any) { this._inputData = data; }

    /**
     * 获取任务输出数据。
    */
    get outputData(): any { return this._outputData; }
    set outputData(data: any) { this._outputData = data; }

    /**
     * 获取任务执行过程中的错误信息。
    */
    get error(): Error | null { return this._error; }
    set error(err: Error | null) { this._error = err; }

    constructor(name: string, runner: FLAsyncTaskRunner, weight: number) {
        this._name = name;
        this._runner = runner;
        this._weight = weight;
    }

    static create(name: string, runner: FLAsyncTaskRunner, weight: number): FLAsyncTaskData {
        const taskData = ReferencePool.acquire(FLAsyncTaskData);
        taskData._name = name;
        taskData._runner = runner;
        taskData._weight = weight;
        taskData._delay = 0;
        taskData._timeout = 0;
        taskData._retryCount = 0;
        taskData._retryDelay = 1;
        taskData._priority = 0;
        taskData._error = null;
        return taskData;
    }

    /**
     * 框架内部使用的父级取消令牌。
     */
    private _parentCancellationToken: FLAsyncTaskCancellationToken | null = null;

    /**
     * 框架内部使用的子队列注册回调。
     */
    private _registerChildQueueCallback: ((queue: FLAsyncTaskQueue) => void) | null = null;

    /**
     * 获取父级取消令牌，仅供内部使用。
     */
    get _internalParentCancellationToken(): FLAsyncTaskCancellationToken | null {
        return this._parentCancellationToken;
    }

    set _internalParentCancellationToken(token: FLAsyncTaskCancellationToken | null) {
        this._parentCancellationToken = token;
    }

    /**
     * 设置子队列注册回调，仅供内部使用。
     */
    set _internalRegisterChildQueueCallback(callback: ((queue: FLAsyncTaskQueue) => void) | null) {
        this._registerChildQueueCallback = callback;
    }

    /**
     * 注册子队列，供任务内部使用。
     */
    registerChildQueue(queue: FLAsyncTaskQueue): void {
        if (this._registerChildQueueCallback) {
            this._registerChildQueueCallback(queue);
        }
    }

    /**
     * 清理内部状态。
     */
    clear(): void {
        this._name = null;
        this._runner = null;
        this._weight = 0;
        this._delay = 0;
        this._timeout = 0;
        this._retryCount = 0;
        this._retryDelay = 1;
        this._priority = 0;
        this._inputData = null;
        this._outputData = null;
        this._error = null;
        this._parentCancellationToken = null;
        this._registerChildQueueCallback = null;
    }
}

/**
 * 信号量。
 * 用于控制并发数量。
 */
class Semaphore {
    private _count: number;
    private _maxCount: number;
    private _waiting: ((value: void) => void)[] = [];

    constructor(maxCount: number) {
        if (maxCount <= 0) {
            throw new FlFrameworkException("Semaphore maxCount must be greater than 0");
        }
        this._maxCount = maxCount;
        this._count = maxCount;
    }

    /**
     * 获取一个并发许可。
     */
    async acquire(): Promise<void> {
        if (this._count > 0) {
            this._count--;
            return;
        }

        return new Promise<void>(resolve => {
            this._waiting.push(resolve);
        });
    }

    /**
     * 释放一个并发许可。
     */
    release(): void {
        if (this._waiting.length > 0) {
            const resolve = this._waiting.shift();
            resolve!();
        } else {
            this._count = Math.min(this._count + 1, this._maxCount);
        }
    }

    /**
     * 获取当前可用许可数量。
     */
    get available(): number {
        return this._count;
    }
}

/**
 * 异步任务队列。
 * 支持顺序执行、并行执行、嵌套队列、取消、超时、重试和进度统计。
 */
export class FLAsyncTaskQueue implements IReference {
    /**
     * 任务列表，支持普通任务与嵌套队列。
     */
    private _taskList: (FLAsyncTaskData | FLAsyncTaskQueue)[] = [];
    private _taskWeights: number[] = [];
    private _totalWeight: number = 0;
    private _isRunning: boolean = false;
    private _isCancelled: boolean = false; // 队列是否已取消
    private _name: string;
    private _executeMode: FLAsyncTaskExecuteMode = FLAsyncTaskExecuteMode.SEQUENCE;
    private _openLog: boolean = false;
    private _maxConcurrentTasks: number = 10; // 最大并发任务数
    private _cancellationToken: FLAsyncTaskCancellationToken | null = null;

    /**
     * 获取队列名称。
    */
    get name(): string { return this._name; }

    /**
     * 获取队列是否正在运行。
    */
    get isRunning(): boolean { return this._isRunning; }

    /**
     * 获取队列是否已取消。
    */
    get isCancelled(): boolean { return this._isCancelled; }

    /**
     * 获取或设置最大并发任务数。
    */
    get maxConcurrentTasks(): number { return this._maxConcurrentTasks; }
    set maxConcurrentTasks(count: number) {
        if (count <= 0) {
            throw new FlFrameworkException("maxConcurrentTasks must be greater than 0");
        }
        if (this._isRunning) {
            FLLogger.warn(`Cannot change maxConcurrentTasks while queue '${this._name}' is running`);
            return;
        }
        this._maxConcurrentTasks = count;
    }

    /**
     * 全局错误处理回调。
     */
    private _onErrorCallback: ((error: any, task: FLAsyncTaskData) => void) | null = null;

    /**
     * 设置全局错误回调。
     * @param callback 错误回调。
     */
    public setOnErrorCallback(callback: (error: any, task: FLAsyncTaskData) => void): void {
        this._onErrorCallback = callback;
        // 设置回调时，如果当前队列中已有错误任务，立即补发一次回调。
        if (this._taskList && this._taskList.length > 0) {
            for (const task of this._taskList) {
                if (task instanceof FLAsyncTaskData && task.error) {
                    callback(task.error, task);
                }
            }
        }
    }

    /**
     * 创建队列实例。
     * @param name 队列名称。
     */
    constructor(name: string = "TaskQueue") {
        this._name = name;
    }

    /**
     * 创建取消令牌。
     */
    createCancellationToken(): FLAsyncTaskCancellationToken {
        const dependencies = new Set<FLAsyncTaskCancellationToken>();

        const token = {
            isCancelled: false,
            _dependencies: dependencies,

            cancel: () => {
                if (this.openLog && !token.isCancelled) {
                    FLLogger.info(`[CANCEL] Queue: ${this._name}`);
                }

                // 标记当前令牌为已取消。
                token.isCancelled = true;
                this._isCancelled = true;

                // 取消所有依赖令牌。
                dependencies.forEach(depToken => {
                    if (!depToken.isCancelled) {
                        depToken.cancel();
                    }
                });
            },

            addDependency: (depToken: FLAsyncTaskCancellationToken) => {
                dependencies.add(depToken);
                // 如果当前令牌已取消，则立即取消新添加的依赖令牌。
                if (token.isCancelled && !depToken.isCancelled) {
                    depToken.cancel();
                }
            },

            removeDependency: (depToken: FLAsyncTaskCancellationToken) => {
                dependencies.delete(depToken);
            }
        };
        this._cancellationToken = token;
        return token;
    }

    /**
     * 取消队列执行。
     */
    cancel(): void {
        if (this._cancellationToken) {
            this._cancellationToken.cancel();
        } else {
            this._isCancelled = true;
            if (this.openLog) {
                FLLogger.info(`[CANCEL] Queue: ${this._name}`);
            }
        }
    }

    /**
     * 设置队列是否开启日志输出。
     * @param openLog 是否开启日志输出。
     */
    set openLog(openLog: boolean) { this._openLog = openLog; }
    get openLog(): boolean { return this._openLog; }

    /**
     * 设置队列执行模式。
     * @param executeMode 执行模式，默认顺序执行。
     */
    set executeMode(executeMode: FLAsyncTaskExecuteMode) { this._executeMode = executeMode; }
    get executeMode(): FLAsyncTaskExecuteMode { return this._executeMode; }

    /**
     * 从对象池创建任务队列。
     * @param name 队列名称。
     * @param executeMode 执行模式。
     * @returns 队列实例。
     */
    static create(name: string = "TaskQueue", executeMode: FLAsyncTaskExecuteMode = FLAsyncTaskExecuteMode.SEQUENCE): FLAsyncTaskQueue {
        const queue = ReferencePool.acquire(FLAsyncTaskQueue);
        queue._name = name;
        queue._executeMode = executeMode;
        queue._taskList = [];
        queue._taskWeights = [];
        queue._totalWeight = 0;
        queue._isRunning = false;
        queue._isCancelled = false;
        queue._maxConcurrentTasks = 10;
        queue._openLog = false;
        queue._cancellationToken = null;
        queue._onErrorCallback = null;
        return queue;
    }

    /**
     * 添加单个任务到队列。
     * @param name 任务名称。
     * @param runner 任务执行函数。
     * @param weight 任务权重，用于计算进度。
     * @param delay 任务延迟执行时间，单位为秒。
     * @param priority 任务优先级，数字越大优先级越高。
     * @returns 队列实例，支持链式调用。
     */
    append(name: string, runner: FLAsyncTaskRunner, weight: number = 1, delay: number = 0, priority: number = 0) {
        if (this._isRunning) {
            FLLogger.warn(`append task ${name} to queue '${this._name}' while it's running`);
        }

        const taskData = FLAsyncTaskData.create(name, runner, weight);
        taskData.delay = delay;
        taskData.priority = priority;
        this._taskList.push(taskData);
        this._taskWeights.push(weight);
        this._totalWeight += weight;
        return this;
    }

    /**
     * 添加嵌套任务队列。
     * @param queue 需要嵌套的任务队列。
     * @param weight 队列权重，默认使用子队列总权重。
     * @returns 队列实例，支持链式调用。
     */
    appendQueue(queue: FLAsyncTaskQueue, weight: number | null = null) {
        if (this._isRunning) {
            FLLogger.warn(`append queue ${queue._name} to queue '${this._name}' while it's running`);
        }

        if (queue === this) {
            FLLogger.warn("Cannot append queue to itself");
            return this;
        }

        const actualWeight = weight !== null ? weight : queue._totalWeight;
        this._taskList.push(queue);
        this._taskWeights.push(actualWeight);
        this._totalWeight += actualWeight;
        return this;
    }

    /**
     * 添加基于任务类的任务到队列。
     * @param taskClass 任务类构造函数。
     * @param taskName 任务名称。
     * @param weight 任务权重。
     * @param delay 任务延迟执行时间，单位为秒。
     * @param priority 任务优先级，数字越大优先级越高。
     * @returns 任务实例，可继续配置任务参数。
    */
    appendTask<T extends Constructor<FLAsyncTaskBase>>(taskClass: T,
        config?: any,
        taskName?: string,
        weight: number = 1,
        delay: number = 0,
        priority: number = 0) {
        if (this._isRunning) {
            FLLogger.warn(`Cannot append task ${taskClass.name} to queue '${this._name}' while it's running`);
            // return null;
        }
        // 提前创建任务实例。
        const taskInstance = ReferencePool.acquire(taskClass);
        taskInstance.name = taskName || taskClass.name;
        taskInstance.weight = weight;
        taskInstance.config = config;
        // 创建包装执行函数，统一接入内部完成流程与错误处理。
        const runner: FLAsyncTaskRunner = async (taskData, progress) => {
            try {
                return await taskInstance.internalExecuteWithCompletion(taskData, progress);
            } catch (error) {
                // 确保任务执行错误会被记录。
                FLLogger.error(`[ERROR] Task execution failed: ${taskInstance.name}:`, error);

                // 调用错误回调。
                if (this._onErrorCallback) {
                    this._onErrorCallback(error, taskData);
                }

                // 继续抛出错误，交给上层重试或统一处理。
                throw error;
            } finally {
                // 任务实例来自对象池，这里统一释放。
                ReferencePool.release(taskInstance);
            }
        };

        const taskData = FLAsyncTaskData.create(taskInstance.name, runner, weight);
        taskData.delay = delay;
        taskData.priority = priority;
        this._taskList.push(taskData);
        this._taskWeights.push(weight);
        this._totalWeight += weight;
        return taskInstance;
    }

    /**
     * 清空队列中的所有任务。
     */
    clear(): void {
        if (this._isRunning) {
            FLLogger.warn(`Cannot clear queue '${this._name}' while it's running`);
            return;
        }

        // 释放所有任务资源。
        for (const task of this._taskList) {
            if (task instanceof FLAsyncTaskData) {
                ReferencePool.release(task);
            } else if (task instanceof FLAsyncTaskQueue) {
                task.clear();
                ReferencePool.release(task);
            }
        }

        this._taskList = [];
        this._taskWeights = [];
        this._totalWeight = 0;
        this._name = "TaskQueue";
        this._isRunning = false;
        this._isCancelled = false;
        this._cancellationToken = null;
        this._onErrorCallback = null;
        this._openLog = false;
    }

    /**
     * 根据优先级对任务进行排序。
     */
    private _sortTasksByPriority(): void {
        const taskEntries = this._taskList.map((task, index) => ({
            task,
            weight: this._taskWeights[index]
        }));

        // 仅对普通任务排序，嵌套队列保持原顺序。
        taskEntries.sort((aEntry, bEntry) => {
            const a = aEntry.task;
            const b = bEntry.task;
            if (a instanceof FLAsyncTaskQueue && b instanceof FLAsyncTaskQueue) {
                return 0; // 嵌套队列保持原顺序。
            }
            if (a instanceof FLAsyncTaskQueue) {
                return -1; // 嵌套队列排在前面。
            }
            if (b instanceof FLAsyncTaskQueue) {
                return 1; // 嵌套队列排在前面。
            }
            // 按优先级排序，优先级高的排在前面。
            return b.priority - a.priority;
        });

        this._taskList = taskEntries.map((entry) => entry.task);
        this._taskWeights = taskEntries.map((entry) => entry.weight);
    }

    /**
     * 执行单个任务，支持超时和重试。
     */
    private async _executeTaskWithTimeoutAndRetry(
        task: FLAsyncTaskData,
        progressWrapper: FLAsyncTaskProgressor,
        cancellationToken: FLAsyncTaskCancellationToken | null
    ): Promise<boolean> {
        // 保存任务执行过程中创建的子任务队列。
        const childQueues: FLAsyncTaskQueue[] = [];
        const childQueueTokens: FLAsyncTaskCancellationToken[] = [];

        // 设置内部状态，而不是修改 inputData。
        task._internalParentCancellationToken = cancellationToken;
        task._internalRegisterChildQueueCallback = (queue: FLAsyncTaskQueue) => {
            childQueues.push(queue);
            // 如果存在取消令牌，则把子队列令牌登记为依赖。
            if (cancellationToken) {
                const childToken = queue.createCancellationToken();
                cancellationToken.addDependency(childToken);
                childQueueTokens.push(childToken);
            }
        };

        // 任务执行完成后统一清理。
        try {
            let attempts = 0;
            const maxAttempts = task.retryCount + 1;

            while (attempts < maxAttempts) {
                if (cancellationToken?.isCancelled || this._isCancelled) {
                    // 取消时同步取消所有已创建的子队列。
                    childQueues.forEach(queue => queue.cancel());
                    return false;
                }

                // 原有任务执行逻辑。
                attempts++;
                const attemptPrefix = maxAttempts > 1 ? `[Attempt ${attempts}/${maxAttempts}] ` : '';

                if (this.openLog && attempts > 1) {
                    FLLogger.info(`${attemptPrefix}Retrying task: ${task.name}`);
                }

                try {
                    // 创建任务执行 Promise。
                    const taskPromise = task.runner(task, progressWrapper);

                    // 设置了超时时，使用 Promise.race 控制。
                    if (task.timeout > 0) {
                        const timeoutPromise = new Promise<boolean>((_, reject) => {
                            setTimeout(() => {
                                reject(new Error(`Task ${task.name} timed out after ${task.timeout} seconds`));
                            }, task.timeout * 1000);
                        });

                        const success = await Promise.race([taskPromise, timeoutPromise]);
                        if (success) return true;
                    } else {
                        const success = await taskPromise;
                        if (success) return true;
                    }
                } catch (error) {
                    const errorMessage = error instanceof Error ? error.message : String(error);
                    FLLogger.error(`${attemptPrefix}[ERROR] Task: ${task.name}:`, error);
                    task.error = error instanceof Error ? error : new Error(errorMessage);
                    // 调用错误回调。
                    if (this._onErrorCallback) {
                        this._onErrorCallback(error, task);
                    }
                }

                // 不是最后一次尝试时，按配置延迟后重试。
                if (attempts < maxAttempts) {
                    if (this.openLog) {
                        FLLogger.info(`${attemptPrefix}Retrying in ${task.retryDelay}s...`);
                    }
                    await new Promise(resolve => setTimeout(resolve, task.retryDelay * 1000));
                }
            }

            return false; // 所有重试均失败。
        } finally {
            // 清理内部状态，而不是修改 inputData。
            task._internalParentCancellationToken = null;
            task._internalRegisterChildQueueCallback = null;
            // 取消所有子队列。
            childQueues.forEach(queue => queue.cancel());
            childQueueTokens.forEach(childToken => cancellationToken?.removeDependency(childToken));
        }
    }

    /**
     * 运行顺序任务，支持嵌套队列。
     * @param progress 进度回调函数。
     * @param thisObj 回调函数的 this 对象。
     * @returns 是否全部任务执行成功。
     */
    private async runSequence(progress?: FLAsyncTaskProgressor, thisObj?: any): Promise<boolean> {
        if (this._isRunning) {
            if (this.openLog) {
                FLLogger.warn(`Queue '${this._name}' is already running`);
            }
            return false;
        }

        this._isRunning = true;
        this._isCancelled = false;
        let accumulatedWeight = 0;
        let totalTime = Date.now();
        let success = true; // 提前定义 success，便于 finally 中统一收尾。
        let outputData: any = null;

        try {
            // 按优先级排序任务。
            this._sortTasksByPriority();

            // 初始化进度。
            progress?.call(thisObj, 0);

            // 开始队列日志分组。
            const shouldCloseGroup = this.openLog;
            if (shouldCloseGroup) {
                FLLogger.group(`[${FLAsyncTaskExecuteMode[this._executeMode]}] Queue: ${this._name}`);
            }

            for (let i = 0; i < this._taskList.length; i++) {
                const task = this._taskList[i];
                const entryWeight = this._taskWeights[i];
                if (!success || this._isCancelled) break;

                const taskType = task instanceof FLAsyncTaskData ? 'Task' : 'Queue';
                const taskName = task instanceof FLAsyncTaskData ? task.name : task.name;

                if (this.openLog) {
                    FLLogger.info(`[BEGIN] ${taskType}: ${taskName}`);
                }

                const taskStartTime = Date.now();
                try {
                    if (task instanceof FLAsyncTaskData) {
                        // 普通任务。
                        task.inputData = outputData;
                        const taskWeight = entryWeight;

                        // 为单个任务创建进度包装器。
                        const taskProgressWrapper = (p: number) => {
                            const currentProgress = (accumulatedWeight + taskWeight * p) / this._totalWeight;
                            progress?.call(thisObj, currentProgress);

                            if (this.openLog && p > 0 && p < 1) {
                                FLLogger.info(`  [PROGRESS] ${task.name}: ${Math.round(p * 100)}%`);
                            }
                        };

                        if (task.delay > 0) {
                            if (this.openLog) {
                                FLLogger.info(`  [DELAY] ${task.name}: ${task.delay}s`);
                            }
                            await new Promise(resolve => {
                                const timer = setTimeout(resolve, task.delay * 1000);
                                // 支持取消等待中的延时。
                                if (this._cancellationToken) {
                                    const checkCancelled = () => {
                                        if (this._cancellationToken?.isCancelled) {
                                            clearTimeout(timer);
                                            resolve(null);
                                        } else {
                                            setTimeout(checkCancelled, 100);
                                        }
                                    };
                                    checkCancelled();
                                }
                            });

                            if (this._isCancelled) break;
                        }

                        // 使用带超时和重试的执行方式。
                        success = await this._executeTaskWithTimeoutAndRetry(
                            task,
                            taskProgressWrapper,
                            this._cancellationToken
                        );

                        if (this.openLog) {
                            FLLogger.info(`[COMPLETE] ${taskType}: ${taskName} - Success: ${success}, Cost: ${Date.now() - taskStartTime}ms`);
                        }
                        outputData = task.outputData;
                    } else if (task instanceof FLAsyncTaskQueue) {
                        // 嵌套队列。
                        const queueWeight = this._totalWeight > 0 ? entryWeight : 0;

                        // 为嵌套队列创建进度包装器。
                        const queueProgressWrapper = (p: number) => {
                            const currentProgress = (accumulatedWeight + queueWeight * p) / this._totalWeight;
                            progress?.call(thisObj, currentProgress);
                        };

                        // 确保嵌套队列日志状态与父队列一致。
                        const nestedQueueOriginalLogState = task.openLog;
                        task.openLog = this.openLog;

                        // 建立父子取消依赖关系。
                        let nestedCancellationToken = null;
                        if (this._cancellationToken) {
                            nestedCancellationToken = task.createCancellationToken();
                            this._cancellationToken.addDependency(nestedCancellationToken);
                        }

                        try {
                            // 执行嵌套队列。
                            success = await task.run(queueProgressWrapper, thisObj);
                        } finally {
                            // 移除依赖关系。
                            if (this._cancellationToken && nestedCancellationToken) {
                                this._cancellationToken.removeDependency(nestedCancellationToken);
                            }
                            // 恢复嵌套队列原始日志状态。
                            task.openLog = nestedQueueOriginalLogState;
                        }
                    }

                    // 更新已完成权重。
                    accumulatedWeight += entryWeight;
                    const currentProgress = accumulatedWeight / this._totalWeight;
                    progress?.call(thisObj, currentProgress);
                } catch (error) {
                    FLLogger.error(`[ERROR] ${taskType}: ${taskName}:`, error);
                    if (task instanceof FLAsyncTaskData) {
                        task.error = error instanceof Error ? error : new Error(String(error));
                    }
                    success = false;
                }
            }

            return success && !this._isCancelled;
        } finally {
            // 确保日志分组被关闭，并记录最终状态。
            if (this.openLog) {
                const status = this._isCancelled ? "CANCELLED" : (success ? "SUCCESS" : "FAILED");
                // 关闭 group，让起始与结束日志处于同一层级。
                FLLogger.groupEnd();
                // 使用 CSS 样式突出结束日志。
                FLLogger.info('%c[FINISH] ' + FLAsyncTaskExecuteMode[this._executeMode] + ' Queue: ' + this._name +
                    ' - Status: ' + status + ', Total Cost: ' + (Date.now() - totalTime) + 'ms',
                    'font-weight: bold; color:rgb(0, 0, 0); background-color: #E8F5E9; padding: 2px 6px; border-radius: 3px;');
            }
            this._isRunning = false;
            this._isCancelled = false;
        }
    }

    /**
     * 运行并行任务，支持嵌套队列。
     * @param progress 进度回调函数。
     * @param thisObj 回调函数的 this 对象。
     * @returns 是否全部任务执行成功。
     */
    private async runParallel(progress?: FLAsyncTaskProgressor, thisObj?: any): Promise<boolean> {
        if (this._isRunning) {
            if (this.openLog) {
                FLLogger.warn(`Queue '${this._name}' is already running`);
            }
            return false;
        }

        this._isRunning = true;
        this._isCancelled = false;
        const completedTasks: Set<number> = new Set();
        const totalTime = Date.now();
        let allSuccess = true; // 提前定义 allSuccess，便于 finally 中统一收尾。

        // 创建信号量，控制并发数量。
        const semaphore = new Semaphore(this._maxConcurrentTasks);

        try {
            // 按优先级排序任务。
            this._sortTasksByPriority();

            // 初始化进度。
            progress?.call(thisObj, 0);

            // 开始队列日志分组。
            if (this.openLog) {
                FLLogger.group(`[${FLAsyncTaskExecuteMode[this._executeMode]}] Queue: ${this._name}`);
                FLLogger.info(`[INFO] Parallel tasks count: ${this._taskList.length}, Max concurrent: ${this._maxConcurrentTasks}`);
            }

            // 创建任务执行 Promise 数组。
            const taskPromises = this._taskList.map(async (task, index) => {
                // 先获取信号量，控制并发数量。
                await semaphore.acquire();

                try {
                    if (this._isCancelled) {
                        return false;
                    }

                    const taskName = task instanceof FLAsyncTaskData ? task.name : task.name;
                    const taskType = task instanceof FLAsyncTaskData ? 'Task' : 'Queue';

                    if (this.openLog) {
                        FLLogger.info(`[BEGIN] ${taskType}: ${taskName}`);
                    }

                    const taskStartTime = Date.now();
                    let success = false;

                    try {
                        if (task instanceof FLAsyncTaskData) {
                            // 普通任务。
                            const taskProgressWrapper = (p: number) => {
                                this._updateProgress(completedTasks, progress, thisObj, index, p);

                                if (this.openLog && p > 0 && p < 1) {
                                    FLLogger.info(`  [PROGRESS] ${task.name}: ${Math.round(p * 100)}%`);
                                }
                            };

                            if (task.delay > 0) {
                                if (this.openLog) {
                                    FLLogger.info(`  [DELAY] ${task.name}: ${task.delay}s`);
                                }
                                await new Promise(resolve => {
                                    const timer = setTimeout(resolve, task.delay * 1000);
                                    if (this._cancellationToken) {
                                        const checkCancelled = () => {
                                            if (this._cancellationToken?.isCancelled) {
                                                clearTimeout(timer);
                                                resolve(null);
                                            } else {
                                                setTimeout(checkCancelled, 100);
                                            }
                                        };
                                        checkCancelled();
                                    }
                                });

                                if (this._isCancelled) return false;
                            }

                            // 使用带超时和重试的执行方式。
                            success = await this._executeTaskWithTimeoutAndRetry(
                                task,
                                taskProgressWrapper,
                                this._cancellationToken
                            );

                            if (this.openLog) {
                                FLLogger.info(`[COMPLETE] ${taskType}: ${taskName} - Success: ${success}, Cost: ${Date.now() - taskStartTime}ms`);
                            }
                        } else if (task instanceof FLAsyncTaskQueue) {
                            // 嵌套队列。
                            const queueProgressWrapper = (p: number) => {
                                this._updateProgress(completedTasks, progress, thisObj, index, p);
                            };

                            // 确保嵌套队列日志状态与父队列一致。
                            const nestedQueueOriginalLogState = task.openLog;
                            task.openLog = this.openLog;

                            // 建立父子取消依赖关系。
                            let nestedCancellationToken = null;
                            if (this._cancellationToken) {
                                nestedCancellationToken = task.createCancellationToken();
                                this._cancellationToken.addDependency(nestedCancellationToken);
                            }

                            try {
                                // 执行嵌套队列。
                                success = await task.run(queueProgressWrapper, thisObj);
                            } finally {
                                // 移除依赖关系。
                                if (this._cancellationToken && nestedCancellationToken) {
                                    this._cancellationToken.removeDependency(nestedCancellationToken);
                                }
                                // 恢复嵌套队列原始日志状态。
                                task.openLog = nestedQueueOriginalLogState;
                            }
                        }

                        // 标记任务完成。
                        completedTasks.add(index);
                        this._updateProgress(completedTasks, progress, thisObj, index, 1);

                        return success;
                    } catch (error) {
                        FLLogger.error(`[ERROR] ${taskType}: ${taskName}:`, error);

                        if (task instanceof FLAsyncTaskData) {
                            task.error = error instanceof Error ? error : new Error(String(error));
                        }

                        // 标记任务完成，状态为失败。
                        completedTasks.add(index);
                        this._updateProgress(completedTasks, progress, thisObj, index, 1);
                        return false;
                    }
                } finally {
                    // 释放信号量。
                    semaphore.release();
                }
            });

            // 等待所有任务完成。
            const results = await Promise.all(taskPromises);

            // 检查是否所有任务都执行成功。
            allSuccess = results.every(result => result);

            return allSuccess && !this._isCancelled;
        } finally {
            // 确保日志分组被关闭，并记录最终状态。
            if (this.openLog) {
                const status = this._isCancelled ? "CANCELLED" : (allSuccess ? "SUCCESS" : "FAILED");
                // 关闭 group，让起始与结束日志处于同一层级。
                FLLogger.groupEnd();
                // 使用 CSS 样式突出结束日志。
                FLLogger.info('%c[FINISH] ' + FLAsyncTaskExecuteMode[this._executeMode] + ' Queue: ' + this._name +
                    ' - Status: ' + status + ', Total Cost: ' + (Date.now() - totalTime) + 'ms',
                    'font-weight: bold; color:rgb(0, 0, 0); background-color: #E8F5E9; padding: 2px 6px; border-radius: 3px;');

            }
            this._isRunning = false;
            this._isCancelled = false;
        }
    }

    /**
    * 根据预设执行模式运行队列。
    * @param progress 进度回调函数。
    * @param thisObj 回调函数的 this 对象。
    * @returns 是否全部任务执行成功。
    */
    async run(progress?: FLAsyncTaskProgressor, thisObj?: any): Promise<boolean> {
        if (this._executeMode === FLAsyncTaskExecuteMode.SEQUENCE) {
            return this.runSequence(progress, thisObj);
        } else {
            return this.runParallel(progress, thisObj);
        }
    }

    /**
     * 更新任务进度。
     * @param completedTasks 已完成任务集合。
     * @param progress 进度回调。
     * @param thisObj 回调 this 对象。
     * @param currentTaskIndex 当前正在更新进度的任务索引。
     * @param currentTaskProgress 当前任务进度，范围为 0-1。
     */
    private _updateProgress(
        completedTasks: Set<number>,
        progress?: FLAsyncTaskProgressor,
        thisObj?: any,
        currentTaskIndex?: number,
        currentTaskProgress: number = 0
    ): void {
        if (!progress) return;
        if (this._totalWeight <= 0) {
            progress.call(thisObj, completedTasks.size >= this._taskList.length ? 1 : 0);
            return;
        }

        let totalCompletedWeight = 0;
        let currentTaskWeight = 0;

        // 计算已完成任务与当前任务的权重。
        for (let i = 0; i < this._taskList.length; i++) {
            const weight = this._taskWeights[i];

            if (i === currentTaskIndex) {
                currentTaskWeight = weight;
            } else if (completedTasks.has(i)) {
                totalCompletedWeight += weight;
            }
        }

        // 计算整体进度。
        const overallProgress = (totalCompletedWeight + currentTaskWeight * currentTaskProgress) / this._totalWeight;
        progress.call(thisObj, Math.min(1, Math.max(0, overallProgress)));
    }

    /**
     * 获取队列中任务的总数。
     */
    getTaskCount(): number {
        let count = 0;

        for (const task of this._taskList) {
            if (task instanceof FLAsyncTaskQueue) {
                count += task.getTaskCount();
            } else {
                count++;
            }
        }

        return count;
    }

    /**
     * 获取队列总权重。
     */
    getTotalWeight(): number {
        return this._totalWeight;
    }
}

export function testAsyncTask() {
    // 创建顺序执行队列。
    const sequenceQueue = FLAsyncTaskQueue.create("SequenceQueue", FLAsyncTaskExecuteMode.SEQUENCE);
    sequenceQueue.append("Task1", async (task, progress) => {
        await new Promise(resolve => setTimeout(resolve, 1000));
        progress(1);
        return true;
    });
    sequenceQueue.append("Task2", async (task, progress) => {
        await new Promise(resolve => setTimeout(resolve, 1000));
        progress(1);
        return true;
    });

    // 创建并行执行队列。
    const parallelQueue = FLAsyncTaskQueue.create("ParallelQueue", FLAsyncTaskExecuteMode.PARALLEL);
    parallelQueue.append("TaskA", async (task, progress) => {
        await new Promise(resolve => setTimeout(resolve, 1500));
        progress(1);
        return true;
    });
    parallelQueue.append("TaskB", async (task, progress) => {
        await new Promise(resolve => setTimeout(resolve, 1000));
        progress(1);
        return true;
    });

    // 统一使用 run 方法执行，无需区分顺序或并行。
    sequenceQueue.run((progress) => {
        FLLogger.info(`Sequence queue progress: ${Math.round(progress * 100)}%`);
    }).then(success => {
        FLLogger.info(`Sequence queue execution ${success ? 'succeeded' : 'failed'}`);
    });

    parallelQueue.run((progress) => {
        FLLogger.info(`Parallel queue progress: ${Math.round(progress * 100)}%`);
    }).then(success => {
        FLLogger.info(`Parallel queue execution ${success ? 'succeeded' : 'failed'}`);
    });

    // 嵌套队列示例。
    const mainQueue = FLAsyncTaskQueue.create("MainQueue");
    mainQueue.appendQueue(sequenceQueue);
    mainQueue.appendQueue(parallelQueue);

    mainQueue.run((progress) => {
        FLLogger.info(`Main queue progress: ${Math.round(progress * 100)}%`);
    });

    // 创建任务队列并配置最大并发数。
    const queue = FLAsyncTaskQueue.create("OptimizedQueue", FLAsyncTaskExecuteMode.PARALLEL);
    queue.maxConcurrentTasks = 5; // 限制最大并发数
    queue.openLog = true; // 开启日志输出

    // 创建取消令牌。
    const token = queue.createCancellationToken();

    // 添加带优先级、超时和重试的任务。
    queue.append(
        "HighPriorityTask",
        async (task, progress) => {
            // 任务逻辑。
            return true;
        },
        1,
        0,
        100 // 高优先级
    );

    // 配置任务超时与重试。
    const task = FLAsyncTaskData.create("RetryableTask", async (task, progress) => {
        // 可能失败的任务逻辑。
        return false;
    }, 1);
    task.timeout = 5; // 5 秒超时
    task.retryCount = 3; // 失败后重试 3 次
    task.retryDelay = 2; // 重试间隔 2 秒

    // 执行队列。
    queue.run((progress) => {
        FLLogger.info(`Progress: ${Math.round(progress * 100)}%`);
    }).then(success => {
        FLLogger.info(`Execution ${success ? 'succeeded' : 'failed'}`);
    });

    // 需要时可以取消队列。
    setTimeout(() => {
        token.cancel();
    }, 10000);
}

