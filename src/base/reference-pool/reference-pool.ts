
import { ReferenceCollection } from "./reference-collection";
import { IReference } from "./i-reference";
import { ReferencePoolInfo } from "./reference-pool-info";
import { Constructor } from "../data-struct/type";
import { FlFrameworkException } from "../framework/core/fl-framework-exception";

/*
 * @Author: Feeling
 * @Date: 2025-03-13 23:22:42
 * @LastEditTime: 2025-03-31 17:28:44
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\reference-pool\reference-pool.ts
 * @Description: 引用池
 */
export class ReferencePool {
    private static readonly _referenceMap: Map<Constructor<IReference>, ReferenceCollection<Constructor<IReference>>> = new Map();
    /**开启严格检测，重复回收引用将会抛出异常 */
    private static _enableStrictCheck = false;

    public static get enableStrictCheck(): boolean {
        return this._enableStrictCheck;
    }
    public static set enableStrictCheck(value: boolean) {
        this._enableStrictCheck = value;
    }

    /**
     * 获取引用池的数量
     */
    static get size() {
        return this._referenceMap.size;
    }

    /**
     * 获取所有引用池的信息
     */
    static getAllReferencePoolInfos(results?: ReferencePoolInfo[]) {
        let index = 0;
        results = results || [];
        // results.length = this._referenceMap.size;
        this._referenceMap.forEach((value, key) => {
            results[index++] = new ReferencePoolInfo(
                key,
                value.size,
                value.usingReferenceCount,
                value.acquireReferenceCount,
                value.releaseReferenceCount,
                value.addReferenceCount,
                value.removeReferenceCount
            );
        });
        return results;
    }

    /**
     * 清空所有引用池
     */
    static clearAll() {
        this._referenceMap.forEach((value, key) => {
            value.removeAll();
        });
        this._referenceMap.clear();
    }

    /**
     * 从引用池获取引用。
     * @param type 引用类型
     */
    static acquire<T extends Constructor<IReference>>(type: T): InstanceType<T> {
        return <InstanceType<T>>this.getReferenceCollection(type).acquire(type);
    }

    /**
     * 释放引用。
     * @param reference 引用
     */
    static release(reference: IReference): void {
        if (!reference) {
            throw new FlFrameworkException("Reference is invalid.");
        }
        const type = <Constructor<IReference>>reference.constructor;
        this.getReferenceCollection(type).release(reference, this.enableStrictCheck);
    }

    /**
     * 添加引用。
     * @param count 添加数量
     * @param type 引用类型
     */
    static add<T extends Constructor<IReference>>(type: T, count: number): void {
        this.internalCheckReferenceType(type);
        this.getReferenceCollection(type).add(count, type);
    }

    /**
     * 移除引用。
     * @param count 移除数量
     * @param type 引用类型
     */
    static remove<T extends Constructor<IReference>>(type: T, count: number,): void {
        this.internalCheckReferenceType(type);
        this.getReferenceCollection(type).remove(count);
    }

    /**
     * 移除所有引用。
     * @param type 引用类型
     */
    static removeAll<T extends Constructor<IReference>>(type: T): void {
        if (type) {
            this.internalCheckReferenceType(type);
        }
        this.getReferenceCollection(type).removeAll();
    }

    /**
     * 检查引用类型。
     * @param type 引用类型
     */
    static internalCheckReferenceType(type: Constructor<IReference>) {
        if (!this._enableStrictCheck) {
            return;
        }
        if (!type) {
            throw new FlFrameworkException("ReferenceType is invalid.");
        }
        // 检查 type 是否为函数（构造函数）
        if (typeof type !== 'function') {
            throw new FlFrameworkException("ReferenceType is not a valid constructor function.");
        }

    }

    /**
     * 获取引用池
     * @param type 引用类型
     */
    static getReferenceCollection<T extends IReference>(type: Constructor<T>) {
        if (!type) {
            throw new FlFrameworkException("ReferenceType is invalid.");
        }
        let referenceCollection = <ReferenceCollection<Constructor<T>>>this._referenceMap.get(type);
        if (!referenceCollection) {
            referenceCollection = new ReferenceCollection(type);
            this._referenceMap.set(type, referenceCollection);
        }
        return <ReferenceCollection<Constructor<T>>>this._referenceMap.get(type);
    }
}
