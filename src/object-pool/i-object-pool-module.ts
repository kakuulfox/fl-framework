import { Constructor, Predicate } from "../base/data-struct/type";
import { IObjectPool } from "./i-object-pool";
import { FLObjectBase } from "./fl-object-base";
import { ObjectPoolBase } from "./object-pool-base";

/*
 * @Author: Feeling
 * @Date: 2025-03-21 11:18:48
 * @LastEditTime: 2025-04-21 19:45:20
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\i-object-pool-module.ts
 * @Description: 
 */
export interface IObjectPoolModule {

    /**
     * 对象池数量
    */
    get count(): number;

    /**
     * 获取对象池
     * @param name 对象池名称。
     * @returns 对象池。
     */
    hasObjectPool<T extends FLObjectBase>(type: Constructor<T>, name?: string): boolean;
    hasObjectPool<T extends FLObjectBase>(type: Predicate<ObjectPoolBase>, name?: string): boolean;

    /**
     * 获取对象池
     * @param name 对象池名称。
     * @returns 对象池。
    */
    getObjectPool<T extends FLObjectBase>(type: Constructor<T>, name?: string): IObjectPool<T>;
    getObjectPool<T extends FLObjectBase>(type: Predicate<ObjectPoolBase>, name?: string): ObjectPoolBase;

    /**
     * 获取对象池
     * @param condition 对象池条件。
     * @param outList 对象池列表。请尽量外部传递以减少垃圾创建。
     * @returns 对象池列表。
    */
    getObjectPools(condition: Predicate<ObjectPoolBase>, outList?: ObjectPoolBase[]): ObjectPoolBase[];

    /**
     * 获取所有对象池
     * @param outList 对象池列表。请尽量外部传递以减少垃圾创建。
     * @param isSort 是否根据对象池的优先级排序。
     * @returns 对象池列表。
    */
    getAllObjectPools(outList?: ObjectPoolBase[], isSort?: boolean): ObjectPoolBase[];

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
    createSingleSpawnObjectPool<T extends FLObjectBase>(objectType: Constructor<T>, name?: string, autoReleaseInterval?: number, capacity?: number, expiredTime?: number, priority?: number): IObjectPool<T>;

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
    createMultiSpawnObjectPool<T extends FLObjectBase>(objectType: Constructor<T>, name?: string, autoReleaseInterval?: number, capacity?: number, expiredTime?: number, priority?: number): IObjectPool<T>;

    /**
     * 销毁对象池。
     * @param objectType 对象类型。
     * @param name 对象池名称。
     * @returns 是否销毁成功。
    */
    destroyObjectPool<T extends FLObjectBase>(objectType: Constructor<T> | ObjectPoolBase, name?: string): boolean;
}