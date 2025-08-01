import { Constructor } from "../base/data-struct/type";
import { FLObjectBase } from "./fl-object-base";
import { ReleaseObjectFilterCallback } from "./release-objectFilter-callback";

/*
 * @Author: Feeling
 * @Date: 2025-03-20 23:26:58
 * @LastEditTime: 2025-03-29 17:37:21
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\i-object-pool.ts
 * @Description: 对象池接口
 */
export interface IObjectPool<T extends FLObjectBase> {
    /** 对象池名称 */
    get name(): string;

    /** 对象池全名 */
    get fullName(): string;

    /**  对象类型 */
    get objectType(): Constructor<T>;

    /** 对象数量 */
    get count(): number;

    /** 可释放对象数量 */
    get canReleaseCount(): number;

    /** 是否允许对象被多次获取 */
    get allowMultiSpawn(): boolean;

    /** 自动释放间隔时间 */
    get autoReleaseInterval(): number;
    set autoReleaseInterval(value: number);

    /** 对象池容量 */
    get capacity(): number;
    set capacity(value: number);

    /** 对象过期时间 */
    get expiredTime(): number;
    set expiredTime(value: number);

    /** 对象优先级 */
    set priority(value: number);
    get priority(): number;

    /**
     * 注册对象
     * @param object 对象。
     * @param spawned 对象是否已被获取。
     */
    register(object: T, spawned: boolean): void;

    /**
     * 检查对象。
     * @param name 对象名称。
     */
    canSpawn(name?: string): boolean;

    /**
     * 获取对象。
     * @param name 对象名称。
     * @param args 对象参数。
     */
    spawn(name?: string): T;

    /**
     * 释放对象。
     * @param object 对象。
     */
    unspawn(object: T | Object): void;

    /**
     * 锁定对象。
     * @param target 对象。
     * @param locked 是否锁定。
     */
    setLocked(target: T | Object, locked: boolean): void;

    /**
     * 设置对象优先级。
     * @param target 对象。
     * @param priority 优先级。
     */
    setPriority(target: T | Object, priority: number): void;

    /**
     * 释放对象。
     * @param object 对象。
     */
    releaseObject(object: T | Object): void;

    /**
     * 释放对象。
     * @param toReleaseCount 释放对象数量。
     * @param callback 释放对象回调。
     */
    release(toReleaseCount?: number, callback?: ReleaseObjectFilterCallback<T>): void

    /**
     * 释放所有未使用的对象。
     */
    releaseAllUnused(): void;

}