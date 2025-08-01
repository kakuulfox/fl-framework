/*
 * @Author: Feeling
 * @Date: 2025-05-06 14:06:12
 * @LastEditTime: 2025-05-15 16:18:45
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\fl-async-task-queue\fl-async-task-queue.ts
 * @Description: 
*/

import { IReference } from "../reference-pool/i-reference";
import { ReferencePool } from "../reference-pool/reference-pool";

export type FLAsyncTaskProgressor = (p: number) => void;
export type FLAsyncTaskRunner = (task: FLAsyncTaskData, progress: FLAsyncTaskProgressor) => Promise<boolean>;

export class FLAsyncTaskData implements IReference {

    private _name: string;
    private _runner: FLAsyncTaskRunner;
    private _weight: number;

    private _inputData: any;
    private _outputData: any;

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
        return taskData;
    }

    clear(): void {
        this._name = null;
        this._runner = null;
        this._weight = 0;
        this._inputData = null;
    }



}

export class FLAsyncTaskQueue {
    private _taskList: FLAsyncTaskData[] = [];
    private _totalWeight: number = 0;

    append(name: string, runner: FLAsyncTaskRunner, weight: number) {
        const taskData = FLAsyncTaskData.create(name, runner, weight);
        this._taskList.push(taskData);
        this._totalWeight += weight;
        return this;
    }

    //运行串行任务
    async runSequence(progress?: FLAsyncTaskProgressor, thisObj?: any) {
        var weight = 0;
        let totalTime = Date.now();
        progress?.call(thisObj, 0);
        let ret: any = true;
        let outputData: any = null;
        for (let task of this._taskList) {
            console.log(`begin task ${task.name}`);
            let dt = Date.now();
            task.inputData = outputData;
            ret = await task.runner(task, (p) => {
                let w = weight + task.weight * p;
                let pp = w / this._totalWeight;
                progress?.call(thisObj, pp);
            });
            outputData = task.outputData;
            if (!ret) {
                return false;
            }

            weight += task.weight;
            let pp = weight / this._totalWeight;
            progress?.call(thisObj, pp);

            console.log(`task ${task.name} done, cost ${Date.now() - dt}ms`);
        }
        console.log(`total cost ${Date.now() - totalTime}ms`);
        return true;
    }

    /**
    * 运行并行任务
    */
    async runParallel(progress?: FLAsyncTaskProgressor, thisObj?: any) {
        var weight = 0;
        let tasks = this._taskList.map(task => {
            return new Promise(async (resolve, reject) => {
                console.log(`begin task ${task.name}`);
                let dt = Date.now();
                let ret = await task.runner(task, (p) => {
                    let w = weight + task.weight * p;
                    let pp = w / this._totalWeight;
                    progress?.call(thisObj, pp);

                    // console.log(`task ${task.name} progress ${pp}`);
                });
                weight += task.weight;
                console.log(`task ${task.name} done, cost ${Date.now() - dt}ms`);
                let pp = weight / this._totalWeight;
                progress?.call(thisObj, pp);

                resolve(ret);
            });
        });

        let totalTime = Date.now();
        let ret = await Promise.all(tasks);
        console.log(`total cost ${Date.now() - totalTime}ms`);

        if (ret.indexOf(false) >= 0) {
            return false;
        }
        return true;
    }
}