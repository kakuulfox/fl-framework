import { FLObjectBase } from "./fl-object-base";
import { IReference } from "../base/reference-pool/i-reference";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { LinkedListNode } from "../util/linked-list";

/*
 * @Author: Feeling
 * @Date: 2025-03-21 11:56:56
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\object-pool\fl-object.ts
 * @Description: 对象池运行时对象包装器。
 */
export class FLObject<T extends FLObjectBase> implements IReference {
    private _object: T;
    private _spawnedCount: number;
    /** @internal */
    public _listNode: LinkedListNode<FLObject<T>> | null;
    /** @internal */
    public _idleSlotIndex: number;

    constructor() {
        this._object = null!;
        this._spawnedCount = 0;
        this._listNode = null;
        this._idleSlotIndex = -1;
    }

    public get object(): T {
        return this._object;
    }

    public get spawnedCount(): number {
        return this._spawnedCount;
    }

    public get name(): string {
        return this._object.name;
    }

    /**
     * 获取对象是否被锁定。
     */
    public get locked(): boolean {
        return this._object.locked;
    }
    public set locked(value: boolean) {
        this._object.locked = value;
    }

    /**
     * 获取或设置对象优先级。
     */
    public get priority(): number {
        return this._object.priority;
    }
    public set priority(value: number) {
        this._object.priority = value;
    }

    /**
     * 获取对象最后一次使用时间。
     */
    public get lastUseTime(): number {
        return this._object.lastUseTime;
    }

    public get customCanReleaseFlag() {
        return this._object.customCanReleaseFlag;
    }

    /**
     * 获取对象是否正在使用中。
     */
    public get isInUse(): boolean {
        return this._spawnedCount > 0;
    }

    /**
     * 获取对象被生成的次数。
     */
    public get spawnCount(): number {
        return this._spawnedCount;
    }

    /**
     * 创建对象包装器。
     * @param object 目标对象。
     * @param spawned 对象是否已被生成。
     * @returns 对象包装器。
     */
    public static create<T extends FLObjectBase>(object: T, spawned: boolean): FLObject<T> {
        if (!object) {
            throw new FlFrameworkException("Object is invalid.");
        }
        let flObject = ReferencePool.acquire(FLObject<T>);
        flObject._object = object;
        flObject._spawnedCount = spawned ? 1 : 0;
        flObject._listNode = null;
        flObject._idleSlotIndex = -1;
        if (spawned) {
            object.onSpawn();
        }
        return flObject;
    }

    clear(): void {
        this._object = null!;
        this._spawnedCount = 0;
        this._listNode = null;
        this._idleSlotIndex = -1;
    }

    /**
     * 查看对象但不改变生成次数。
     * @returns 对象实例。
     */
    peek(): T {
        return this._object;
    }

    /**
     * 生成对象。
     * @returns 对象实例。
     */
    spawn(): T {
        this._spawnedCount++;
        this._object.lastUseTime = Date.now();
        this.object.onSpawn();
        return this._object;
    }

    /**
     * 回收对象。
     */
    unspawn(): void {
        if (this._spawnedCount <= 0) {
            throw new FlFrameworkException(`Object ${this.name} spawn count is less than 0.`);
        }

        this._spawnedCount--;
        this._object.lastUseTime = Date.now();
        this.object.onUnspawn();
    }

    /**
     * 释放对象。
     * @param isShutdown 是否因对象池关闭而触发。
     */
    release(isShutdown: boolean): void {
        this._object.release(isShutdown);
        ReferencePool.release(this._object);
    }
}
