import { Constructor, Predicate } from "../base/data-struct/type";
import { IObjectPool } from "./i-object-pool";
import { FLObjectBase } from "./fl-object-base";
import { IObjectPoolDiagnosticsSnapshot } from "./i-object-pool-diagnostics-snapshot";
import { ObjectPoolBase } from "./object-pool-base";

/**
 * 对象池模块接口。
 */
export interface IObjectPoolModule {
    /**
     * 获取当前对象池数量。
     * @returns 已创建的对象池数量。
     */
    get count(): number;

    /**
     * 检查指定类型的对象池是否存在。
     * @param type 对象类型构造函数。
     * @param name 对象池名称。
     * @returns 是否存在对应对象池。
     */
    hasObjectPool<T extends FLObjectBase>(type: Constructor<T>, name?: string): boolean;

    /**
     * 按过滤条件检查对象池是否存在。
     * @param type 对象池过滤条件。
     * @param name 对象池名称。
     * @returns 是否存在匹配的对象池。
     */
    hasObjectPool<T extends FLObjectBase>(type: Predicate<ObjectPoolBase>, name?: string): boolean;

    /**
     * 获取指定类型的对象池。
     * @param type 对象类型构造函数。
     * @param name 对象池名称。
     * @returns 对象池实例，不存在时返回 `null`。
     */
    getObjectPool<T extends FLObjectBase>(type: Constructor<T>, name?: string): IObjectPool<T> | null;

    /**
     * 按过滤条件获取对象池。
     * @param type 对象池过滤条件。
     * @param name 对象池名称。
     * @returns 对象池实例，不存在时返回 `null`。
     */
    getObjectPool<T extends FLObjectBase>(type: Predicate<ObjectPoolBase>, name?: string): ObjectPoolBase | null;

    /**
     * 获取满足条件的对象池列表。
     * @param condition 对象池过滤条件。
     * @param outList 输出列表，传入后会复用。
     * @returns 对象池列表。
     */
    getObjectPools(condition: Predicate<ObjectPoolBase>, outList?: ObjectPoolBase[]): ObjectPoolBase[];

    /**
     * 获取全部对象池。
     * @param outList 输出列表，传入后会复用。
     * @param isSort 是否按优先级排序。
     * @returns 对象池列表。
     */
    getAllObjectPools(outList?: ObjectPoolBase[], isSort?: boolean): ObjectPoolBase[];

    /**
     * 导出当前对象池模块诊断快照。
     * @returns 对象池模块运行态诊断数据。
     */
    dumpDiagnosticsSnapshot(): IObjectPoolDiagnosticsSnapshot;

    /**
     * 创建单实例生成对象池。
     * @param objectType 对象类型构造函数。
     * @param name 对象池名称。
     * @param autoReleaseInterval 自动释放间隔秒数。
     * @param capacity 容量。
     * @param expiredTime 过期秒数。
     * @param priority 优先级。
     * @returns 新建的对象池实例。
     */
    createSingleSpawnObjectPool<T extends FLObjectBase>(objectType: Constructor<T>, name?: string, autoReleaseInterval?: number, capacity?: number, expiredTime?: number, priority?: number): IObjectPool<T>;

    /**
     * 创建多实例生成对象池。
     * @param objectType 对象类型构造函数。
     * @param name 对象池名称。
     * @param autoReleaseInterval 自动释放间隔秒数。
     * @param capacity 容量。
     * @param expiredTime 过期秒数。
     * @param priority 优先级。
     * @returns 新建的对象池实例。
     */
    createMultiSpawnObjectPool<T extends FLObjectBase>(objectType: Constructor<T>, name?: string, autoReleaseInterval?: number, capacity?: number, expiredTime?: number, priority?: number): IObjectPool<T>;

    /**
     * 销毁对象池。
     * @param objectType 对象类型或对象池实例。
     * @param name 对象池名称。
     * @returns 是否销毁成功。
     */
    destroyObjectPool<T extends FLObjectBase>(objectType: Constructor<T> | ObjectPoolBase, name?: string): boolean;
}
