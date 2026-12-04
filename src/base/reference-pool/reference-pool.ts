import { ReferenceCollection } from "./reference-collection";
import { IReference } from "./i-reference";
import { ReferencePoolInfo } from "./reference-pool-info";
import { Constructor } from "../data-struct/type";
import { FlFrameworkException } from "../framework/core/fl-framework-exception";

export class ReferencePool {
    private static _referenceMapCache: Map<Constructor<IReference>, ReferenceCollection<Constructor<IReference>>> | null = null;
    /** 开启严格检测，重复回收引用将会抛出异常 */
    private static _enableStrictCheck = false;

    private static get _referenceMap(): Map<Constructor<IReference>, ReferenceCollection<Constructor<IReference>>> {
        return (this._referenceMapCache ??= new Map());
    }

    public static get enableStrictCheck(): boolean {
        return this._enableStrictCheck;
    }
    public static set enableStrictCheck(value: boolean) {
        this._enableStrictCheck = value;
    }

    /** 获取引用池的数量 */
    static get size(): number {
        return this._referenceMap.size;
    }

    /** 获取所有引用池的信息 */
    static getAllReferencePoolInfos(results?: ReferencePoolInfo[]): ReferencePoolInfo[] {
        let index = 0;
        results = results || [];
        results.length = 0;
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

    /** 清空所有引用池 */
    static clearAll(): void {
        this._referenceMap.forEach((value) => {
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
     * @param type 引用类型
     * @param count 添加数量
     */
    static add<T extends Constructor<IReference>>(type: T, count: number): void {
        this.internalCheckReferenceType(type);
        this.getReferenceCollection(type).add(count, type);
    }

    /**
     * 移除引用。
     * @param type 引用类型
     * @param count 移除数量
     */
    static remove<T extends Constructor<IReference>>(type: T, count: number): void {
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
    static internalCheckReferenceType(type: Constructor<IReference>): void {
        if (!this._enableStrictCheck) {
            return;
        }
        if (!type) {
            throw new FlFrameworkException("ReferenceType is invalid.");
        }
        if (typeof type !== "function") {
            throw new FlFrameworkException("ReferenceType is not a valid constructor function.");
        }
    }

    /**
     * 获取引用池集合。
     * @param type 引用类型
     */
    static getReferenceCollection<T extends IReference>(type: Constructor<T>): ReferenceCollection<Constructor<T>> {
        if (!type) {
            throw new FlFrameworkException("ReferenceType is invalid.");
        }
        let referenceCollection = <ReferenceCollection<Constructor<T>>>this._referenceMap.get(type);
        if (!referenceCollection) {
            referenceCollection = new ReferenceCollection(type);
            this._referenceMap.set(type, referenceCollection);
        }
        return referenceCollection;
    }
}
