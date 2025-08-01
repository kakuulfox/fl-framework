/*
 * @Author: Feeling
 * @Date: 2025-03-20 09:52:01
 * @LastEditTime: 2025-03-20 09:59:20
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\task-pool\task-base.ts
 * @Description: 
 */

import { IReference } from "../reference-pool/i-reference";

export abstract class TaskBase implements IReference{
    /**任务默认优先级。 */
    public readonly defaultPriority = 0;
    private _priority: number;
    private _serialId: number;
    private _isDone: boolean;

    constructor() {
        this._serialId = 0;
        this._priority = this.defaultPriority;
        this._isDone = false;
    }

    /**
     * 任务是否完成。
     */
    public get isDone(): boolean {
        return this._isDone;
    }

    public set isDone(value: boolean) {
        this._isDone = value;
    }


    /**
     * 获取任务的优先级。
     */
    public get priority(): number {
        return this._priority;
    }

    /**
     * 获取任务的序列号。
     */
    public get serialId(): number {
        return this._serialId;
    }

    /**
     * 获取任务的描述信息。
     */
    abstract get description(): string;

    /**
     * 初始化任务。
     * @param serialId 任务的序列号。
     * @param priority 任务的优先级。
     */
    init(serialId:number,priority:number): void {
        this._serialId = serialId;
        this._priority = priority;
    }

    /**
     * 清理任务。
     */
    clear(): void{
        this._priority = this.defaultPriority;
        this._serialId = 0;
        this._isDone = false;
    }
}