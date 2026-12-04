import { IReference } from "../base/reference-pool/i-reference";
import { TaskStatus } from "./task-status";

/*
 * @Author: Feeling
 * @Date: 2025-03-20 15:50:33
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\task\task-base.ts
 * @Description: 任务基类。
 */
export abstract class TaskBase implements IReference {
    /**
     * 默认优先级。
     */
    public readonly defaultPriority = 0;

    /**
     * 任务优先级。
     */
    private _priority: number;

    /**
     * 唯一序列号。
     */
    private _serialId: number;

    private _status: TaskStatus;
    private _userData: Object | null;

    constructor() {
        this._priority = this.defaultPriority;
        this._serialId = 0;
        this._status = TaskStatus.Free;
        this._userData = null;
    }

    /**
     * 获取任务序列号。
     */
    public get serialId(): number {
        return this._serialId;
    }

    /**
     * 获取任务状态。
     */
    public get status(): TaskStatus {
        return this._status;
    }

    /**
     * 获取任务优先级。
     */
    public get priority(): number {
        return this._priority;
    }

    /**
     * 获取任务用户数据。
     */
    public get userData(): Object | null {
        return this._userData;
    }

    public set userData(value: Object | null) {
        this._userData = value;
    }

    /**
     * 获取任务用户数据并转换为指定类型。
     * @returns 用户数据。
     */
    public getUserData<T>(): T {
        return this._userData as T;
    }

    /**
     * 初始化任务。
     * @param serialId 任务序列号。
     * @param priority 任务优先级。
     */
    init(serialId: number, priority?: number): void {
        this._serialId = serialId;
        this._priority = priority ?? this.defaultPriority;
    }

    clear(): void {
        this._userData = null;
        this._status = TaskStatus.Free;
        this._priority = this.defaultPriority;
        this._serialId = 0;
    }

    /**
     * 任务创建时调用。
     */
    onCreated() {
        this._status = TaskStatus.Waiting;
    }

    /**
     * 任务开始时调用。
     */
    onStarted() {
        this._status = TaskStatus.Running;
    }

    /**
     * 任务更新时调用。
     * @param elapseSeconds 逻辑流逝时间。
     * @param realElapseSeconds 真实流逝时间。
     */
    onUpdate(elapseSeconds: number, realElapseSeconds: number) {
        void elapseSeconds;
        void realElapseSeconds;
    }

    /**
     * 任务完成时调用。
     * @param reason 完成原因。
     */
    onCompleted(reason: string) {
        void reason;
        this._status = TaskStatus.Completed;
    }

    /**
     * 任务失败时调用。
     * @param reason 失败原因。
     */
    onFailure(reason: string) {
        void reason;
        this._status = TaskStatus.Failed;
    }

    /**
     * 任务取消时调用。
     * @param reason 取消原因。
     */
    onCancel(reason: string) {
        void reason;
        this._status = TaskStatus.Canceled;
    }
}
