import { FLObjectBase } from "./fl-object-base";
import { IReference } from "../base/reference-pool/i-reference";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { ReferencePool } from "../base/reference-pool/reference-pool";

/*
 * @Author: Feeling
 * @Date: 2025-03-21 11:56:56
 * @LastEditTime: 2025-03-21 17:07:09
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\fl-object.ts
 * @Description: 
 */
export class FLObject<T extends FLObjectBase> implements IReference {
    private _object: T;
    private _spawnedCount: number;

    constructor() {
        this._object = null;
        this._spawnedCount = 0;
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
     * 获取对象是否被加锁。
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
     * 获取或设置对象最后一次使用时间。
    */
    public get lastUseTime(): number {
        return this._object.lastUseTime;
    }

    public get customCanReleaseFlag() {
        return this._object.customCanReleaseFlag;
    }

    /**
     * 获取对象是否正在使用。
    */
    public get isInUse(): boolean {
        return this._spawnedCount > 0;
    }

    /**
     * 获取对象被获取的次数。
    */
    public get spawnCount(): number {
        return this._spawnedCount;
    }

    /**
     * 创建对象。
     * @param object 对象。
     * @param spawned 对象是否已被获取。
     * @returns 对象。
    */
    public static create<T extends FLObjectBase>(object: T, spawned: boolean): FLObject<T> {
        if (!object) {
            throw new FlFrameworkException("Object is invalid.");
        }
        let flObject = ReferencePool.acquire(FLObject<T>);
        flObject._object = object;
        flObject._spawnedCount = spawned ? 1 : 0;
        if (spawned) {
            object.onSpawn();
        }
        return flObject;
    }


    clear(): void {
        this._object = null;
        this._spawnedCount = 0;
    }

    /**
     * 查看对象。
     * @returns 对象。
    */
    peek(): T {
        return this._object;
    }

    /**
     * 获取对象。
     * @returns 对象。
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
        this._spawnedCount--;
        this._object.lastUseTime = Date.now();
        this.object.onUnspawn();
        if (this._spawnedCount < 0) {
            throw new FlFrameworkException(`Object ${this.name} spawn count is less than 0.`);
        }
    }

    /**
     * 释放对象。
     * @param isShutdown 是否是关闭对象池时触发。
     */
    release(isShutdown: boolean): void {
        this._object.release(isShutdown);
        ReferencePool.release(this._object);
    }

}