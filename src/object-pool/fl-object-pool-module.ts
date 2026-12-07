import { Constructor, Predicate } from "../base/data-struct/type";
import { TypeNamePair } from "../base/data-struct/type-name-pair";
import { hasRuntimeProfilerTraceSinks, recordRuntimeProfilerTimelineEvent } from "../base/fl-runtime-profiler-trace";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule, FLLowMemoryLevel } from "../base/framework/fl-framework-module";
import { FLObjectBase } from "./fl-object-base";
import { IObjectPool } from "./i-object-pool";
import { IObjectPoolDiagnosticsInfo, IObjectPoolDiagnosticsSnapshot } from "./i-object-pool-diagnostics-snapshot";
import { IObjectPoolModule } from "./i-object-pool-module";
import { ObjectPool } from "./object-pool";
import { ObjectPoolBase } from "./object-pool-base";
import { ObjectPoolSortFunction } from "./release-objectFilter-callback";

/*
 * @Author: Feeling
 * @Date: 2025-03-21 17:43:42
 * @LastEditTime: 2025-04-22 15:21:18
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\object-pool-manager.ts
 * @Description: 对象池管理器。
 */
export class FLObjectPoolModule extends FLFrameworkModule implements IObjectPoolModule {

    private readonly _defaultAutoReleaseInterval: number = 0;
    private readonly _defaultCapacity: number = Number.MAX_SAFE_INTEGER;
    private readonly _defaultExpiredTime: number = Number.MAX_SAFE_INTEGER;
    private readonly _defaultPriority: number = 0;
    private readonly _objectPoolMap: Map<TypeNamePair, ObjectPoolBase>;
    private readonly _poolList: ObjectPoolBase[];
    private readonly _keyIndex: Map<Function, Map<string, TypeNamePair>>;
    private readonly _cachedAllObjectPools: ObjectPoolBase[];
    private _objectPoolSortFunction: ObjectPoolSortFunction;

    constructor() {
        super();
        this._objectPoolMap = new Map<TypeNamePair, ObjectPoolBase>();
        this._poolList = [];
        this._keyIndex = new Map<Function, Map<string, TypeNamePair>>();
        this._cachedAllObjectPools = [];
        this._objectPoolSortFunction = this.defaultObjectPoolSortFunction;
    }

    /**
     * 获取游戏框架模块优先级。后续需要放开设置
     * 优先级较高的模块会优先轮询，并且关闭操作会后进行
     */
    public override get priority(): number {
        return 90;
    }

    public override get diagnosticModuleId(): string {
        return "objectPool";
    }

    /**
     * 对象池数量
    */
    public get count() {
        return this._objectPoolMap.size;
    }

    /**
     * 响应低内存告警释放对象池缓存。
     * @param level 低内存告警级别。
     */
    public override onLowMemory(level: FLLowMemoryLevel): void {
        if (level === "critical") {
            this.releaseAllUnused();
        } else {
            this.release();
        }
    }

    /**
     * 轮询
     * @param elapseSeconds 逻辑流逝时间，以秒为单位
     * @param realElapseSec 真实流逝时间，以秒为单位
     */
    public override update(elapseSeconds: number, realElapseSec: number): void {
        const pools = this._poolList;
        for (let i = 0; i < pools.length; i++) {
            pools[i].update(elapseSeconds, realElapseSec);
        }
    }

    /**
     * 销毁并清理对象池管理器
     */
    public override destroy(): void {
        for (let i = 0; i < this._poolList.length; i++) {
            this._poolList[i].shutdown();
        }
        this._objectPoolMap.clear();
        this._poolList.length = 0;
        this._keyIndex.clear();
        this._cachedAllObjectPools.length = 0;
    }

    /**
     * 检查是否存在指定类型或符合指定条件的对象池。
     * @template T - 对象池内对象的类型，继承自 FLObjectBase。
     * @param type - 可以是构造函数或者谓词函数。构造函数用于指定对象类型，谓词函数用于筛选对象池。
     * @param name - 对象池的可选名称。
     * @returns 如果存在指定类型或符合条件的对象池，则返回 true；否则返回 false。
    */
    hasObjectPool<T extends FLObjectBase>(type: Constructor<T>, name?: string): boolean;
    hasObjectPool<T extends FLObjectBase>(type: Predicate<ObjectPoolBase>, name?: string): boolean;
    hasObjectPool<T extends FLObjectBase>(type: Constructor<T> | Predicate<ObjectPoolBase>, name?: string): boolean {
        if (!type) {
            throw new FlFrameworkException("type is null");
        }
        if (typeof type === 'function' && type.prototype && type.prototype.constructor === type) {
            return this.findIndexedKey(type, name) != null;
        } else if (typeof type === 'function') {
            // 处理 Predicate<T> 的情况
            for (const objectPool of this._objectPoolMap.values()) {
                if ((<Predicate<ObjectPoolBase>>type)(objectPool)) {
                    return true;
                }
            }
        }
        return false;
    }
    /**
     * 获取指定类型或符合指定条件的对象池。
     * @template T - 对象池内对象的类型，继承自 FLObjectBase。
     * @param type - 可以是构造函数或者谓词函数。构造函数用于指定对象类型，谓词函数用于筛选对象池。
     * @param name - 对象池的可选名称。
     * @returns 如果存在指定类型或符合条件的对象池，则返回该对象池；否则返回 null。
     * @throws 如果传入的 type 为 null，则抛出 FlFrameworkException 异常。
    */
    getObjectPool<T extends FLObjectBase>(type: Constructor<T>, name?: string): IObjectPool<T> | null;
    getObjectPool<T extends FLObjectBase>(type: Predicate<ObjectPoolBase>, name?: string): ObjectPoolBase | null;
    getObjectPool<T extends FLObjectBase>(type: Constructor<T> | Predicate<ObjectPoolBase>, name?: string): IObjectPool<T> | ObjectPoolBase | null {
        if (!type) {
            throw new FlFrameworkException("type is null");
        }
        if (typeof type === 'function' && type.prototype && type.prototype.constructor === type) {
            const key = this.findIndexedKey(type, name);
            return (key ? (this._objectPoolMap.get(key) ?? null) : null) as IObjectPool<T> | null;
        } else if (typeof type === 'function') {
            // 处理 Predicate<T> 的情况
            for (const objectPool of this._objectPoolMap.values()) {
                if ((<Predicate<ObjectPoolBase>>type)(objectPool)) {
                    return objectPool;
                }
            }
        }
        return null;
    }
    /**
     * 根据指定条件筛选对象池，并将符合条件的对象池添加到输出列表中。
     * @param condition - 用于筛选对象池的谓词函数，接收一个 ObjectPoolBase 类型的参数，返回布尔值。
     * @param outList - 可选参数，用于存储符合条件的对象池的数组。如果未提供，则会创建一个新数组。
     * @returns 返回包含所有符合条件的对象池的数组。
     * @throws 如果传入的 condition 为 null，则抛出 FlFrameworkException 异常。
    */
    getObjectPools(condition: Predicate<ObjectPoolBase>, outList?: ObjectPoolBase[]): ObjectPoolBase[] {
        if (!condition) {
            throw new FlFrameworkException("condition is null");
        }
        outList = outList || [];
        outList.length = 0;
        for (const objectPool of this._objectPoolMap.values()) {
            if (condition(objectPool)) {
                outList.push(objectPool);
            }
        }
        return outList;
    }
    /**
     * 获取所有的对象池。
     * @param outList - 可选参数，用于存储所有对象池的数组。如果未提供，则会创建一个新数组。
     * @param isSort - 可选参数，指示是否对获取到的对象池数组进行排序。默认为 false。
     * @returns 返回包含所有对象池的数组。
    */
    getAllObjectPools(outList?: ObjectPoolBase[], isSort?: boolean): ObjectPoolBase[] {
        outList = outList || [];
        outList.length = 0;
        for (const objectPool of this._objectPoolMap.values()) {
            outList.push(objectPool);
        }
        if (isSort) {
            outList.sort(this._objectPoolSortFunction);
        }
        return outList;

    }

    dumpDiagnosticsSnapshot(): IObjectPoolDiagnosticsSnapshot {
        const pools: IObjectPoolDiagnosticsInfo[] = Array.from(this._objectPoolMap.values())
            .map((objectPool) => ({
                allowMultiSpawn: objectPool.allowMultiSpawn,
                autoReleaseInterval: objectPool.autoReleaseInterval,
                canReleaseCount: objectPool.canReleaseCount,
                capacity: objectPool.capacity,
                count: objectPool.count,
                expiredTime: objectPool.expiredTime,
                fullName: objectPool.fullName,
                name: objectPool.name,
                objectTypeName: objectPool.objectType.name,
                priority: objectPool.priority
            }))
            .sort((a, b) => a.priority - b.priority || a.fullName.localeCompare(b.fullName));

        return {
            canReleaseObjectCount: pools.reduce((total, item) => total + item.canReleaseCount, 0),
            objectCount: pools.reduce((total, item) => total + item.count, 0),
            poolCount: pools.length,
            pools
        };
    }

    /**
     * 创建一个单实例生成的对象池。单实例生成表示对象在同一时间只能被一个地方使用。
     * @template T - 对象池内对象的类型，需继承自 FLObjectBase。
     * @param objectType - 对象池内对象的构造函数。
     * @param name - 对象池的可选名称。
     * @param autoReleaseInterval - 对象池的自动释放间隔（秒），默认为未指定值。
     * @param capacity - 对象池的可选容量，默认为未指定值。
     * @param expiredTime - 对象池内对象的过期时间（秒），默认为未指定值。
     * @param priority - 对象池的优先级，默认为未指定值。
     * @returns 返回创建好的对象池实例，若对象池已存在则抛出异常。
     * @throws {FlFrameworkException} 当指定类型和名称的对象池已存在时抛出异常。
    */
    createSingleSpawnObjectPool<T extends FLObjectBase>(objectType: Constructor<T>, name?: string, autoReleaseInterval?: number, capacity?: number, expiredTime?: number, priority?: number): IObjectPool<T> {
        autoReleaseInterval = autoReleaseInterval ?? this._defaultAutoReleaseInterval;
        capacity = capacity ?? this._defaultCapacity;
        expiredTime = expiredTime ?? this._defaultExpiredTime;
        priority = priority ?? this._defaultPriority;
        return this.internalCreateObjectPool(objectType, name, false, autoReleaseInterval, capacity, expiredTime, priority);
    }
    /**
     * 创建一个单实例生成的对象池。单实例生成表示对象在同一时间只能被一个地方使用。
     * @template T - 对象池内对象的类型，需继承自 FLObjectBase。
     * @param objectType - 对象池内对象的构造函数。
     * @param name - 对象池的可选名称。
     * @param autoReleaseInterval - 对象池的自动释放间隔（秒），默认为未指定值。
     * @param capacity - 对象池的可选容量，默认为未指定值。
     * @param expiredTime - 对象池内对象的过期时间（秒），默认为未指定值。
     * @param priority - 对象池的优先级，默认为未指定值。
     * @returns 返回创建好的对象池实例，若对象池已存在则抛出异常。
     * @throws {FlFrameworkException} 当指定类型和名称的对象池已存在时抛出异常。
    */
    createMultiSpawnObjectPool<T extends FLObjectBase>(objectType: Constructor<T>, name?: string, autoReleaseInterval?: number, capacity?: number, expiredTime?: number, priority?: number): IObjectPool<T> {
        autoReleaseInterval = autoReleaseInterval ?? this._defaultAutoReleaseInterval;
        capacity = capacity ?? this._defaultCapacity;
        expiredTime = expiredTime ?? this._defaultExpiredTime;
        priority = priority ?? this._defaultPriority;
        return this.internalCreateObjectPool(objectType, name, true, autoReleaseInterval, capacity, expiredTime, priority);
    }
    destroyObjectPool<T extends FLObjectBase>(objectType: Constructor<T> | ObjectPoolBase, name?: string): boolean {
        if (!objectType) {
            throw new FlFrameworkException("objectType is null");
        }
        const resolvedKey = objectType instanceof ObjectPoolBase
            ? this.findIndexedKey(objectType.objectType, objectType.name)
            : this.findIndexedKey(objectType, name);
        if (!resolvedKey) {
            return false;
        }
        return this.destroyByResolvedKey(resolvedKey);
    }

    internalDestroyObjectPool(typeNamePair: TypeNamePair): boolean {
        if (!typeNamePair) {
            throw new FlFrameworkException("typeNamePair is null");
        }
        const objectPoolKey = this.findTypeNamePair(typeNamePair);
        if (!objectPoolKey) {
            return false;
        }
        return this.destroyByResolvedKey(objectPoolKey);
    }

    private destroyByResolvedKey(objectPoolKey: TypeNamePair): boolean {
        const objectPool = this._objectPoolMap.get(objectPoolKey);
        if (objectPool) {
            objectPool.shutdown();
            const removed = this._objectPoolMap.delete(objectPoolKey);
            const idx = this._poolList.indexOf(objectPool);
            if (idx >= 0) {
                this._poolList.splice(idx, 1);
            }
            this.unregisterIndexedKey(objectPoolKey);
            if (removed) {
                this.traceObjectPoolEvent("objectPool.destroyed", objectPool);
            }
            return removed;
        }
        return false;
    }

    private internalCreateObjectPool<T extends FLObjectBase>(type: Constructor<T>, name?: string, allowMultiSpawn?: boolean, autoReleaseInterval?: number, capacity?: number, expiredTime?: number, priority?: number) {
        if (!type) {
            throw new FlFrameworkException("type is null");
        }
        if (this.hasObjectPool(type, name)) {
            throw new FlFrameworkException(`ObjectPool ${type.name} is already exists.`);
        }
        const poolName = name ?? "";
        const key = new TypeNamePair(type, poolName);
        const objectPool: ObjectPool<T> = new ObjectPool(
            type,
            poolName,
            Boolean(allowMultiSpawn),
            autoReleaseInterval ?? this._defaultAutoReleaseInterval,
            capacity ?? this._defaultCapacity,
            expiredTime ?? this._defaultExpiredTime,
            priority ?? this._defaultPriority
        );
        this._objectPoolMap.set(key, objectPool);
        this._poolList.push(objectPool);
        this.registerIndexedKey(type, poolName, key);
        this.traceObjectPoolEvent("objectPool.created", objectPool);
        return objectPool;
    }

    private findTypeNamePair(typeNamePair: TypeNamePair): TypeNamePair | null {
        if (!typeNamePair) {
            return null;
        }
        return this.findIndexedKey(typeNamePair.type, typeNamePair.name);
    }

    private findIndexedKey(type: Function, name?: string): TypeNamePair | null {
        return this._keyIndex.get(type)?.get(name ?? "") ?? null;
    }

    private registerIndexedKey(type: Function, name: string | undefined, key: TypeNamePair): void {
        let byName = this._keyIndex.get(type);
        if (!byName) {
            byName = new Map<string, TypeNamePair>();
            this._keyIndex.set(type, byName);
        }
        byName.set(name ?? "", key);
    }

    private unregisterIndexedKey(key: TypeNamePair): void {
        const byName = this._keyIndex.get(key.type);
        if (!byName) {
            return;
        }
        byName.delete(key.name);
        if (byName.size === 0) {
            this._keyIndex.delete(key.type);
        }
    }

    private defaultObjectPoolSortFunction(a: ObjectPoolBase, b: ObjectPoolBase) {
        return a.priority - b.priority;
    }

    private traceObjectPoolEvent(name: string, objectPool: ObjectPoolBase): void {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        recordRuntimeProfilerTimelineEvent({
            category: "objectPool",
            data: {
                allowMultiSpawn: objectPool.allowMultiSpawn,
                canReleaseCount: objectPool.canReleaseCount,
                capacity: objectPool.capacity,
                count: objectPool.count,
                fullName: objectPool.fullName,
                name: objectPool.name,
                objectTypeName: objectPool.objectType.name,
                priority: objectPool.priority
            },
            name,
            ownerId: objectPool.fullName,
            ownerType: "object-pool",
            source: "FLObjectPoolModule",
            tags: ["objectPool"]
        });
    }

    /**
     * 释放对象池中的可释放对象。
    */
    release() {
        this.getAllObjectPools(this._cachedAllObjectPools);
        for (const objectPool of this._cachedAllObjectPools) {
            objectPool.release();
        }
    }

    releaseAllUnused() {
        this.getAllObjectPools(this._cachedAllObjectPools);
        for (const objectPool of this._cachedAllObjectPools) {
            objectPool.releaseAllUnused();
        }
    }
}
