/*
 * @Author: Feeling
 * @Date: 2025-05-06 14:06:12
 * @LastEditTime: 2025-11-13 09:11:23
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\fl-async-task-queue\fl-async-task-queue.ts
 * @Description: 优化后的异步任务队列，支持嵌套顺序执行和并行执行
*/

import { IReference } from "../reference-pool/i-reference";
import { ReferencePool } from "../reference-pool/reference-pool";

export type FLAsyncTaskProgressor = (p: number) => void;
export type FLAsyncTaskRunner = (task: FLAsyncTaskData, progress: FLAsyncTaskProgressor) => Promise<boolean>;

export enum FLAsyncTaskExecuteMode {
    /**
     * 顺序执行
    */
    SEQUENCE,
    /**
     * 并行执行
    */
    PARALLEL
}

export class FLAsyncTaskData implements IReference {

    private _name: string;
    private _runner: FLAsyncTaskRunner;
    private _weight: number;
    private _delay: number = 0; // 添加延时属性，默认为0，表示不延时
    private _inputData: any;
    private _outputData: any;
    private _error: Error | null = null;

    set delay(delay: number) { this._delay = delay; }
    get delay(): number { return this._delay; }

    /**
     * 获取任务名称
    */
    get name(): string { return this._name; }

    /**
     * 获取任务执行函数
    */
    get runner(): FLAsyncTaskRunner { return this._runner; }

    /**
     * 获取任务权重
    */
    get weight(): number { return this._weight; }

    /**
     * 获取任务输入数据
    */
    get inputData(): any { return this._inputData; }
    set inputData(data: any) { this._inputData = data; }

    /**
     * 获取任务输出数据
    */
    get outputData(): any { return this._outputData; }
    set outputData(data: any) { this._outputData = data; }

    /**
     * 获取任务执行过程中的错误信息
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
        taskData._delay = 0; // 初始化延时为0
        taskData._error = null;
        return taskData;
    }

    clear(): void {
        this._name = null;
        this._runner = null;
        this._weight = 0;
        this._delay = 0; // 初始化延时为0
        this._inputData = null;
        this._outputData = null;
        this._error = null;
    }
}

export class FLAsyncTaskQueue implements IReference {
    // 修改任务列表类型，支持嵌套队列
    private _taskList: (FLAsyncTaskData | FLAsyncTaskQueue)[] = [];
    private _totalWeight: number = 0;
    private _isRunning: boolean = false;
    private _name: string;
    private _executeMode: FLAsyncTaskExecuteMode = FLAsyncTaskExecuteMode.SEQUENCE; // 新增：执行模式，默认顺序执行

    private _openLog: boolean = false;

    /**
     * 获取队列名称
    */
    get name(): string { return this._name; }

    /**
     * 获取队列是否正在运行
    */
    get isRunning(): boolean { return this._isRunning; }

    constructor(name: string = "TaskQueue") {
        this._name = name;
    }
    /**
     * 设置队列是否开启日志输出
     * @param openLog 是否开启日志输出
     */
    set openLog(openLog: boolean) { this._openLog = openLog; }
    get openLog(): boolean { return this._openLog; }

    /**
     * 设置队列执行模式
     * @param executeMode 执行模式，默认顺序执行
     */
    set executeMode(executeMode: FLAsyncTaskExecuteMode) { this._executeMode = executeMode; }
    get executeMode(): FLAsyncTaskExecuteMode { return this._executeMode; }

    static create(name: string = "TaskQueue", executeMode: FLAsyncTaskExecuteMode = FLAsyncTaskExecuteMode.SEQUENCE): FLAsyncTaskQueue {
        const queue = ReferencePool.acquire(FLAsyncTaskQueue);
        queue._name = name;
        queue._executeMode = executeMode; // 设置执行模式
        queue._taskList = [];
        queue._totalWeight = 0;
        queue._isRunning = false;
        return queue;
    }

    /**
     * 添加单个任务到队列
     * @param name 任务名称
     * @param runner 任务执行函数
     * @param weight 任务权重，用于计算进度
     * @returns 队列实例，支持链式调用
     */
    append(name: string, runner: FLAsyncTaskRunner, weight: number = 1, delay: number = 0) {
        if (this._isRunning) {
            console.warn(`Cannot append task to queue '${this._name}' while it's running`);
            return this;
        }

        const taskData = FLAsyncTaskData.create(name, runner, weight);
        taskData.delay = delay; // 设置延时
        this._taskList.push(taskData);
        this._totalWeight += weight;
        return this;
    }

    /**
     * 添加嵌套任务队列
     * @param queue 要嵌套的任务队列
     * @param weight 队列权重，默认为队列中所有任务的总权重
     * @returns 队列实例，支持链式调用
     */
    appendQueue(queue: FLAsyncTaskQueue, weight: number | null = null) {
        if (this._isRunning) {
            console.warn(`Cannot append queue to queue '${this._name}' while it's running`);
            // return this;
        }

        if (queue === this) {
            console.warn("Cannot append queue to itself");
            return this;
        }

        const actualWeight = weight !== null ? weight : queue._totalWeight;
        this._taskList.push(queue);
        this._totalWeight += actualWeight;
        return this;
    }

    /**
     * 清空队列中的所有任务
     */
    clear(): void {
        if (this._isRunning) {
            console.warn(`Cannot clear queue '${this._name}' while it's running`);
            return;
        }

        // 释放所有任务资源
        for (const task of this._taskList) {
            if (task instanceof FLAsyncTaskData) {
                ReferencePool.release(task);
            } else if (task instanceof FLAsyncTaskQueue) {
                task.clear();
                ReferencePool.release(task);
            }
        }

        this._taskList = [];
        this._totalWeight = 0;
        this._name = "TaskQueue";
        this._isRunning = false;
    }

    /**
     * 运行串行任务（支持嵌套队列）
     * @param progress 进度回调函数
     * @param thisObj 回调函数的this对象
     * @returns 是否全部任务执行成功
     */
    private async runSequence(progress?: FLAsyncTaskProgressor, thisObj?: any): Promise<boolean> {
        if (this._isRunning) {
            if (this.openLog) {
                console.warn(`Queue '${this._name}' is already running`);
            }
            return false;
        }

        this._isRunning = true;
        let accumulatedWeight = 0;
        let totalTime = Date.now();
        let success = true;
        let outputData: any = null;

        try {
            // 初始化进度
            progress?.call(thisObj, 0);

            // 开始队列日志分组
            const shouldCloseGroup = this.openLog;
            if (shouldCloseGroup) {
                console.group(`[${FLAsyncTaskExecuteMode[this._executeMode]}] Queue: ${this._name}`);
            }

            for (const task of this._taskList) {
                if (!success) break;

                const taskType = task instanceof FLAsyncTaskData ? 'Task' : 'Queue';
                const taskName = task instanceof FLAsyncTaskData ? task.name : task.name;

                if (this.openLog) {
                    console.log(`[BEGIN] ${taskType}: ${taskName}`);
                }

                const taskStartTime = Date.now();
                try {
                    if (task instanceof FLAsyncTaskData) {
                        // 单个任务
                        task.inputData = outputData;
                        const taskWeight = task.weight;

                        // 为单个任务创建进度回调包装器
                        const taskProgressWrapper = (p: number) => {
                            const currentProgress = (accumulatedWeight + taskWeight * p) / this._totalWeight;
                            progress?.call(thisObj, currentProgress);

                            if (this.openLog && p > 0 && p < 1) {
                                console.log(`  [PROGRESS] ${task.name}: ${Math.round(p * 100)}%`);
                            }
                        };

                        if (task.delay > 0) {
                            if (this.openLog) {
                                console.log(`  [DELAY] ${task.name}: ${task.delay}s`);
                            }
                            await new Promise(resolve => setTimeout(resolve, task.delay * 1000));
                        }

                        success = await task.runner(task, taskProgressWrapper);

                        if (this.openLog) {
                            console.log(`[COMPLETE] ${taskType}: ${taskName} - Success: ${success}, Cost: ${Date.now() - taskStartTime}ms`);
                        }

                        outputData = task.outputData;
                    } else if (task instanceof FLAsyncTaskQueue) {
                        // 嵌套队列
                        const queueWeight = this._totalWeight > 0 ?
                            task._totalWeight : 0;

                        // 为嵌套队列创建进度回调包装器
                        const queueProgressWrapper = (p: number) => {
                            const currentProgress = (accumulatedWeight + queueWeight * p) / this._totalWeight;
                            progress?.call(thisObj, currentProgress);
                        };

                        // 确保嵌套队列的日志状态与父队列一致
                        const nestedQueueOriginalLogState = task.openLog;
                        task.openLog = this.openLog;

                        // 嵌套队列内部会自己处理日志分组，这里不需要额外的日志
                        success = await task.run(queueProgressWrapper, thisObj);

                        // 恢复嵌套队列的原始日志状态
                        task.openLog = nestedQueueOriginalLogState;
                    }

                    // 更新已完成的权重
                    accumulatedWeight += task instanceof FLAsyncTaskData ? task.weight : task._totalWeight;
                    const currentProgress = accumulatedWeight / this._totalWeight;
                    progress?.call(thisObj, currentProgress);
                } catch (error) {
                    if (this.openLog) {
                        console.error(`[ERROR] ${taskType}: ${taskName}:`, error);
                    }
                    if (task instanceof FLAsyncTaskData) {
                        task.error = error instanceof Error ? error : new Error(String(error));
                    }
                    success = false;
                }
            }

            return success;
        } finally {
            // 确保关闭日志分组并记录完成信息
            if (this.openLog) {
                console.log(`┌─────────────────────────────────────────────────────────────┐`);
                console.log(`│ [FINISH] ${FLAsyncTaskExecuteMode[this._executeMode]} Queue: ${this._name} │`);
                console.log(`│   Success: ${success}, Total Cost: ${Date.now() - totalTime}ms                │`);
                console.log(`└─────────────────────────────────────────────────────────────┘`);
                console.groupEnd();
            }
            this._isRunning = false;
        }
    }

    /**
     * 运行并行任务（支持嵌套队列）
     * @param progress 进度回调函数
     * @param thisObj 回调函数的this对象
     * @returns 是否全部任务执行成功
     */
    private async runParallel(progress?: FLAsyncTaskProgressor, thisObj?: any): Promise<boolean> {
        if (this._isRunning) {
            if (this.openLog) {
                console.warn(`Queue '${this._name}' is already running`);
            }
            return false;
        }

        this._isRunning = true;
        const completedTasks: Set<string> = new Set();
        const totalTime = Date.now();
        let allSuccess = true; // 将allSuccess定义在try块外部

        try {
            // 初始化进度
            progress?.call(thisObj, 0);

            // 开始队列日志分组
            if (this.openLog) {
                console.group(`[${FLAsyncTaskExecuteMode[this._executeMode]}] Queue: ${this._name}`);
                console.log(`[INFO] Parallel tasks count: ${this._taskList.length}`);
            }

            // 创建任务执行Promise数组
            const taskPromises = this._taskList.map(task => {
                return new Promise<boolean>(async (resolve) => {
                    const taskName = task instanceof FLAsyncTaskData ? task.name : task.name;
                    const taskType = task instanceof FLAsyncTaskData ? 'Task' : 'Queue';

                    if (this.openLog) {
                        console.log(`[BEGIN] ${taskType}: ${taskName}`);
                    }

                    const taskStartTime = Date.now();

                    try {
                        let success = false;

                        if (task instanceof FLAsyncTaskData) {
                            // 单个任务
                            const taskProgressWrapper = (p: number) => {
                                this._updateProgress(completedTasks, progress, thisObj, taskName, p);

                                if (this.openLog && p > 0 && p < 1) {
                                    console.log(`  [PROGRESS] ${task.name}: ${Math.round(p * 100)}%`);
                                }
                            };

                            if (task.delay > 0) {
                                if (this.openLog) {
                                    console.log(`  [DELAY] ${task.name}: ${task.delay}s`);
                                }
                                await new Promise(resolve => setTimeout(resolve, task.delay * 1000));
                            }

                            success = await task.runner(task, taskProgressWrapper);

                            if (this.openLog) {
                                console.log(`[COMPLETE] ${taskType}: ${taskName} - Success: ${success}, Cost: ${Date.now() - taskStartTime}ms`);
                            }
                        } else if (task instanceof FLAsyncTaskQueue) {
                            // 嵌套队列
                            const queueProgressWrapper = (p: number) => {
                                this._updateProgress(completedTasks, progress, thisObj, taskName, p);
                            };

                            // 确保嵌套队列的日志状态与父队列一致
                            const nestedQueueOriginalLogState = task.openLog;
                            task.openLog = this.openLog;

                            // 嵌套队列内部会自己处理日志分组，这里不需要额外的日志
                            success = await task.run(queueProgressWrapper, thisObj);

                            // 恢复嵌套队列的原始日志状态
                            task.openLog = nestedQueueOriginalLogState;
                        }

                        // 标记任务完成
                        completedTasks.add(taskName);
                        this._updateProgress(completedTasks, progress, thisObj, taskName, 1);

                        resolve(success);
                    } catch (error) {
                        if (this.openLog) {
                            console.error(`[ERROR] ${taskType}: ${taskName}:`, error);
                        }

                        if (task instanceof FLAsyncTaskData) {
                            task.error = error instanceof Error ? error : new Error(String(error));
                        }

                        // 标记任务完成（失败状态）
                        completedTasks.add(taskName);
                        this._updateProgress(completedTasks, progress, thisObj, taskName, 1);

                        resolve(false);
                    }
                });
            });

            // 等待所有任务完成
            const results = await Promise.all(taskPromises);

            // 检查是否所有任务都成功
            allSuccess = results.every(result => result);

            return allSuccess;
        } finally {
            // 确保关闭日志分组并记录完成信息
            if (this.openLog) {
                console.log(`┌─────────────────────────────────────────────────────────────┐`);
                console.log(`│ [FINISH] ${FLAsyncTaskExecuteMode[this._executeMode]} Queue: ${this._name} │`);
                console.log(`│   Success: ${allSuccess}, Total Cost: ${Date.now() - totalTime}ms              │`);
                console.log(`└─────────────────────────────────────────────────────────────┘`);
                console.groupEnd();
            }
            this._isRunning = false;
        }
    }

    /**
    * 根据预设的执行模式运行队列
    * @param progress 进度回调函数
    * @param thisObj 回调函数的this对象
    * @returns 是否全部任务执行成功
    */
    async run(progress?: FLAsyncTaskProgressor, thisObj?: any): Promise<boolean> {
        if (this._executeMode === FLAsyncTaskExecuteMode.SEQUENCE) {
            return this.runSequence(progress, thisObj);
        } else {
            return this.runParallel(progress, thisObj);
        }
    }

    /**
     * 更新任务进度
     * @param completedTasks 已完成任务集合
     * @param progress 进度回调
     * @param thisObj 回调的this对象
     * @param currentTaskName 当前正在更新进度的任务名称
     * @param currentTaskProgress 当前任务的进度(0-1)
     */
    private _updateProgress(
        completedTasks: Set<string>,
        progress?: FLAsyncTaskProgressor,
        thisObj?: any,
        currentTaskName?: string,
        currentTaskProgress: number = 0
    ): void {
        if (!progress) return;

        let totalCompletedWeight = 0;
        let currentTaskWeight = 0;

        // 计算已完成任务的权重和当前任务的权重
        for (const task of this._taskList) {
            const taskName = task instanceof FLAsyncTaskData ? task.name : task.name;
            const weight = task instanceof FLAsyncTaskData ? task.weight : task._totalWeight;

            if (taskName === currentTaskName) {
                currentTaskWeight = weight;
            } else if (completedTasks.has(taskName)) {
                totalCompletedWeight += weight;
            }
        }

        // 计算整体进度
        const overallProgress = (totalCompletedWeight + currentTaskWeight * currentTaskProgress) / this._totalWeight;
        progress.call(thisObj, Math.min(1, Math.max(0, overallProgress)));
    }

    /**
     * 获取队列中任务的总数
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
     * 获取队列的总权重
     */
    getTotalWeight(): number {
        return this._totalWeight;
    }
}

export function testAsyncTask() {
    // 创建顺序执行队列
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

    // 创建并行执行队列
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

    // 统一使用run方法执行，无需区分顺序或并行
    sequenceQueue.run((progress) => {
        console.log(`Sequence queue progress: ${Math.round(progress * 100)}%`);
    }).then(success => {
        console.log(`Sequence queue execution ${success ? 'succeeded' : 'failed'}`);
    });

    parallelQueue.run((progress) => {
        console.log(`Parallel queue progress: ${Math.round(progress * 100)}%`);
    }).then(success => {
        console.log(`Parallel queue execution ${success ? 'succeeded' : 'failed'}`);
    });

    // 嵌套队列示例
    const mainQueue = FLAsyncTaskQueue.create("MainQueue");
    mainQueue.appendQueue(sequenceQueue);
    mainQueue.appendQueue(parallelQueue);

    mainQueue.run((progress) => {
        console.log(`Main queue progress: ${Math.round(progress * 100)}%`);
    });
}