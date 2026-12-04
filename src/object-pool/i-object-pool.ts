import { Constructor } from "../base/data-struct/type";
import { FLObjectBase } from "./fl-object-base";
import { ReleaseObjectFilterCallback } from "./release-objectFilter-callback";

/*
 * @Author: Feeling
 * @Date: 2025-03-20 23:26:58
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\object-pool\i-object-pool.ts
 * @Description: 对象池接口。
 */

/**
 * 对象池接口。
 */
export interface IObjectPool<T extends FLObjectBase> {
    /**
     * 获取对象池名称。
     * @returns 对象池名称。
     */
    get name(): string;

    /**
     * 获取对象池完整名称。
     * @returns 对象池完整名称。
     */
    get fullName(): string;

    /**
     * 获取对象类型。
     * @returns 对象类型构造函数。
     */
    get objectType(): Constructor<T>;

    /**
     * 获取对象池对象数量。
     * @returns 对象数量。
     */
    get count(): number;

    /**
     * 获取当前可释放对象数量。
     * @returns 可释放对象数量。
     */
    get canReleaseCount(): number;

    /**
     * 获取是否允许多次生成同一对象。
     * @returns 是否允许多次生成。
     */
    get allowMultiSpawn(): boolean;

    /**
     * 获取自动释放间隔。
     * @returns 自动释放间隔。
     */
    get autoReleaseInterval(): number;

    /**
     * 设置自动释放间隔。
     * @param value 自动释放间隔。
     */
    set autoReleaseInterval(value: number);

    /**
     * 获取对象池容量。
     * @returns 对象池容量。
     */
    get capacity(): number;

    /**
     * 设置对象池容量。
     * @param value 对象池容量。
     */
    set capacity(value: number);

    /**
     * 获取对象过期时间。
     * @returns 对象过期时间。
     */
    get expiredTime(): number;

    /**
     * 设置对象过期时间。
     * @param value 对象过期时间。
     */
    set expiredTime(value: number);

    /**
     * 设置对象优先级。
     * @param value 优先级。
     */
    set priority(value: number);

    /**
     * 获取对象优先级。
     * @returns 对象优先级。
     */
    get priority(): number;

    /**
     * 注册对象到对象池。
     * @param object 对象实例。
     * @param spawned 对象是否已处于生成状态。
     */
    register(object: T, spawned: boolean): void;

    /**
     * 检查是否可以生成对象。
     * @param name 对象名称。
     * @returns 是否可以生成。
     */
    canSpawn(name?: string): boolean;

    /**
     * 从对象池生成对象。
     * @param name 对象名称。
     * @returns 对象实例，无可用实例时返回 `null`。
     */
    spawn(name?: string): T | null;

    /**
     * 回收对象到对象池。
     * @param object 对象实例。
     */
    unspawn(object: T | Object): void;

    /**
     * 设置对象锁定状态。
     * @param target 目标对象。
     * @param locked 是否锁定。
     */
    setLocked(target: T | Object, locked: boolean): void;

    /**
     * 设置对象优先级。
     * @param target 目标对象。
     * @param priority 优先级。
     */
    setPriority(target: T | Object, priority: number): void;

    /**
     * 释放指定对象。
     * @param object 对象实例。
     */
    releaseObject(object: T | Object): void;

    /**
     * 按条件释放对象。
     * @param toReleaseCount 计划释放的数量。
     * @param callback 释放过滤回调。
     */
    release(toReleaseCount?: number, callback?: ReleaseObjectFilterCallback<T>): void

    /**
     * 释放全部未使用对象。
     */
    releaseAllUnused(): void;
}
