import { IReference } from "../base/reference-pool/i-reference";
import { TaskStatus } from "./task-status";

/*
 * @Author: Feeling
 * @Date: 2025-03-20 15:50:33
 * @LastEditTime: 2025-03-20 16:28:01
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\task\task-base.ts
 * @Description: 
 */
export abstract class TaskBase implements IReference {

    /**
     * 默认优先级
     */
    public readonly defaultPriority = 0;
    /**
     * 优先级
     */
    private _priority: number;

    /**
     * 唯一序列号
     */
    private _serialId: number;

    private _status: TaskStatus;

    private _userData: Object;

    constructor() {
        this._priority = this.defaultPriority;
        this._serialId = 0;
        this._status = TaskStatus.Free;
        this._userData = null;
    }

    /**
     * 获取任务的序列编号。
     */
    public get serialId(): number {
        return this._serialId;
    }

    /**
     * 获取任务的状态。
     */
    public get status(): TaskStatus {
        return this._status;
    }

    /**
     * 获取任务的优先级。
     */
    public get priority(): number {
        return this._priority;
    }

    /**
     * 获取任务的用户数据。
     */
    public get userData() {
        return this._userData;
    }

    /**
     * 获取任务的用户数据。
     */
    public getUserData<T>(): T {
        return this._userData as T;
    }

    /**
     * 初始化。
     * @param serialId  序列号
     * @param priority  优先级
     */
    init(serialId: number, priority: number): void {
        this._serialId = serialId;
        this._priority = priority;
    }


    clear(): void {
        this._userData = null;
        this._status = TaskStatus.Free;
        this._priority = this.defaultPriority;
        this._serialId = 0;
    }

    /**
     * 创建任务时调用。
     */
    onCreated() {
        this._status = TaskStatus.Waiting;
    }

    /**
     * 启动任务时调用。
     */
    onStarted() {
        this._status = TaskStatus.Running;
    }

    /**
     * 任务轮询时调用。
     * @param elapseSeconds 逻辑流逝时间，以秒为单位。
     * @param realElapseSeconds 真实流逝时间，以秒为单位。
     */
    onUpdate(elapseSeconds: number, realElapseSeconds: number) {

    }

    /**
     * 任务完成时调用。
     * @param reason 任务完成的原因。
     */
    onCompleted(reason: string) {
        this._status = TaskStatus.Completed;
    }

    /**
     * 任务失败时调用。
     * @param reason 任务失败的原因。
     */
    onFailure(reason: string) {
        this._status = TaskStatus.Failed;
    }

    /**
     * 任务取消时调用。
     * @param reason 任务取消的原因。
     */
    onCancel(reason: string) {
        this._status = TaskStatus.Canceled;
    }

}