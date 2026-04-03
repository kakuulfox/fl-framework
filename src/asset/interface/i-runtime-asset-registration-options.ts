import { Constructor } from "../../base/data-struct/type";

/**
 * 运行期资源注册参数。
 * 用于把运行时动态创建的资源对象接入框架资源记录与依赖关系管理。
 */
export interface IRuntimeAssetRegistrationOptions<T extends Object = Object> {
    /**
     * 运行期资源的类型构造函数。
     * 用于生成类型化缓存 key，便于后续按类型查询。
     */
    readonly assetType?: Constructor<T>;

    /**
     * 父级资源对象或资源记录 key。
     * 传入后，框架会在运行期资源存活期间自动持有其父级资源。
     */
    readonly parentAssetOrKey?: Object | string | null;

    /**
     * 运行期资源从框架缓存移除时触发的清理回调。
     * 可用于释放派生过程中额外创建的引擎对象。
     */
    readonly onReleased?: (() => void) | null;
}
