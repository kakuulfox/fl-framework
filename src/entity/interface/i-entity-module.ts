import { IFLAssetModule } from "../../asset/i-fl-asset-module";
import { FLEventHandlerType } from "../../base/data-struct/type";
import { IObjectPoolModule } from "../../object-pool/i-object-pool-module";
import { HideEntityCompleteEventArgs } from "../event-args/hide-entity-complete-event-args";
import { ShowEntityDependencyAssetEventArgs } from "../event-args/show-entity-dependency-event-args";
import { ShowEntityFailureEventArgs } from "../event-args/show-entity-failure-event-args";
import { ShowEntitySuccessEventArgs } from "../event-args/show-entity-success-event-args";
import { ShowEntityUpdateEventArgs } from "../event-args/show-entity-update-event-args";
import { IEntity } from "./i-entity";
import { IEntityDiagnosticsSnapshot } from "./i-entity-diagnostics-snapshot";
import { IEntityGroup } from "./i-entity-group";
import { IEntityGroupHelper } from "./i-entity-group-helper";
import { IEntityHelper } from "./i-entity-helper";

/**
 * 实体模块接口。
 */
export interface IEntityModule {
    /**
     * 获取当前实体数量。
     * @returns 已加载实体数量。
     */
    get entityCount(): number;

    /**
     * 获取当前实体组数量。
     * @returns 已创建实体组数量。
     */
    get entityGroupCount(): number;

    /** 显示实体成功事件。 */
    showEntitySuccess: FLEventHandlerType<ShowEntitySuccessEventArgs>;

    /** 显示实体失败事件。 */
    showEntityFailure: FLEventHandlerType<ShowEntityFailureEventArgs>;

    /** 显示实体进度更新事件。 */
    showEntityUpdate: FLEventHandlerType<ShowEntityUpdateEventArgs>;

    /** 显示实体依赖资源加载事件。 */
    showEntityDependencyAsset: FLEventHandlerType<ShowEntityDependencyAssetEventArgs>;

    /** 隐藏实体完成事件。 */
    hideEntityComplete: FLEventHandlerType<HideEntityCompleteEventArgs>;

    /**
     * 设置对象池模块。
     * @param objectPoolManager 对象池模块实例。
     */
    setObjectPoolManager(objectPoolManager: IObjectPoolModule): void;

    /**
     * 设置对象池模块（与 `UIModule.setObjectPoolModule` 命名对齐的语义别名）。
     * @param objectPoolManager 对象池模块实例。
     */
    setObjectPoolModule(objectPoolManager: IObjectPoolModule): void;

    /**
     * 设置资源模块。
     * @param assetManager 资源模块实例。
     */
    setFLAssetManager(assetManager: IFLAssetModule): void;

    /**
     * 设置资源模块（与 `UIModule.setAssetModule` / `AudioModule.setAssetModule` 命名对齐的语义别名）。
     * @param assetManager 资源模块实例。
     */
    setAssetModule(assetManager: IFLAssetModule): void;

    /**
     * 设置实体辅助器。
     * @param entityHelper 实体辅助器实例。
     */
    setEntityHelper(entityHelper: IEntityHelper): void;

    /**
     * 检查实体组是否存在。
     * @param entityGroupName 实体组名称。
     * @returns 是否存在。
     */
    hasEntityGroup(entityGroupName: string): boolean;

    /**
     * 获取实体组。
     * @param entityGroupName 实体组名称。
     * @returns 实体组实例，不存在时返回 `null`。
     */
    getEntityGroup(entityGroupName: string): IEntityGroup | null;

    /**
     * 获取全部实体组。
     * @param outList 可选输出列表，传入后会被复用。
     * @returns 实体组列表。
     */
    getAllEntityGroups(outList?: IEntityGroup[]): IEntityGroup[];

    /**
     * 新增实体组。
     * @param entityGroupName 实体组名称。
     * @param instanceAutoReleaseInterval 实例自动释放间隔秒数。
     * @param instanceCapacity 实例池容量。
     * @param instanceExpireTime 实例过期时间秒数。
     * @param instancePriority 实例池优先级。
     * @param entityGroupHelper 实体组辅助器实例。
     * @returns 是否新增成功。
     */
    addEntityGroup(entityGroupName: string, instanceAutoReleaseInterval: number, instanceCapacity: number, instanceExpireTime: number, instancePriority: number, entityGroupHelper: IEntityGroupHelper): boolean;

    /**
     * 按编号检查实体是否存在。
     * @param entityId 实体编号。
     * @returns 是否存在。
     */
    hasEntity(entityId: number): boolean;

    /**
     * 按资源名检查实体是否存在。
     * @param entityAssetName 实体资源名称。
     * @returns 是否存在。
     */
    hasEntity(entityAssetName: string): boolean;

    /**
     * 按编号获取实体。
     * @param entityId 实体编号。
     * @returns 实体实例，不存在时返回 `null`。
     */
    getEntity(entityId: number): IEntity | null;

    /**
     * 按资源名获取实体。
     * @param entityAssetName 实体资源名称。
     * @returns 实体实例，不存在时返回 `null`。
     */
    getEntity(entityAssetName: string): IEntity | null;

    /**
     * 获取指定资源名对应的全部实体。
     * @param entityAssetName 实体资源名称。
     * @param outList 可选输出列表，传入后会被复用。
     * @returns 实体列表。
     */
    getEntities(entityAssetName: string, outList?: IEntity[]): IEntity[];

    /**
     * 获取全部已加载实体。
     * @param outList 可选输出列表，传入后会被复用。
     * @returns 实体列表。
     */
    getAllLoadedEntities(outList?: IEntity[]): IEntity[];

    /**
     * 获取全部正在加载的实体编号。
     * @param outList 可选输出列表，传入后会被复用。
     * @returns 实体编号列表。
     */
    getAllLoadingEntityIds(outList?: number[]): number[];

    /**
     * 导出当前实体模块诊断快照。
     * @returns 实体模块运行态诊断数据。
     */
    dumpDiagnosticsSnapshot(): IEntityDiagnosticsSnapshot;

    /**
     * 检查实体是否正在加载。
     * @param entityId 实体编号。
     * @returns 是否正在加载。
     */
    isLoadingEntity(entityId: number): boolean;

    /**
     * 检查实体实例是否有效。
     * @param entity 实体实例。
     * @returns 是否有效。
     */
    isValidEntity(entity: IEntity): boolean;

    /**
     * 显示实体。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroupName 实体组名称。
     * @param priority 优先级。
     * @param userData 透传业务数据。
     */
    showEntity(entityId: number, entityAssetName: string, entityGroupName: string, priority?: number, userData?: Object): void;

    /**
     * 异步显示实体。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroupName 实体组名称。
     * @param priority 优先级。
     * @param userData 透传业务数据。
     * @returns 实体显示成功后的实体实例。
     */
    showEntityAsync(entityId: number, entityAssetName: string, entityGroupName: string, priority?: number, userData?: Object): Promise<IEntity>;

    /**
     * 按编号隐藏实体。
     * @param entityId 实体编号。
     * @param userData 透传业务数据。
     */
    hideEntity(entityId: number, userData?: Object): void;

    /**
     * 按实例隐藏实体。
     * @param entity 实体实例。
     * @param userData 透传业务数据。
     */
    hideEntity(entity: IEntity, userData?: Object): void;

    /**
     * 隐藏全部已加载实体。
     * @param userData 透传业务数据。
     */
    hideAllLoadedEntities(userData?: Object): void;

    /**
     * 获取父实体。
     * @param entityId 子实体编号。
     * @returns 父实体实例，无父实体时返回 `null`。
     */
    getParentEntity(entityId: number): IEntity | null;

    /**
     * 获取父实体。
     * @param childEntity 子实体实例。
     * @returns 父实体实例，无父实体时返回 `null`。
     */
    getParentEntity(childEntity: IEntity): IEntity | null;

    /**
     * 获取子实体数量。
     * @param parentEntityId 父实体编号。
     * @returns 子实体数量。
     */
    getChildEntityCount(parentEntityId: number): number;

    /**
     * 获取一个子实体。
     * @param parentEntity 父实体编号。
     * @returns 子实体实例，无子实体时返回 `null`。
     */
    getChildEntity(parentEntity: number): IEntity | null;

    /**
     * 获取一个子实体。
     * @param parentEntity 父实体实例。
     * @returns 子实体实例，无子实体时返回 `null`。
     */
    getChildEntity(parentEntity: IEntity): IEntity | null;

    /**
     * 获取全部子实体。
     * @param parentEntity 父实体编号。
     * @param outList 可选输出列表，传入后会被复用。
     * @returns 子实体列表。
     */
    getChildEntities(parentEntity: number, outList?: IEntity[]): IEntity[];

    /**
     * 获取全部子实体。
     * @param parentEntity 父实体实例。
     * @param outList 可选输出列表，传入后会被复用。
     * @returns 子实体列表。
     */
    getChildEntities(parentEntity: IEntity, outList?: IEntity[]): IEntity[];

    /**
     * 挂接实体到父实体。
     * @param childEntity 子实体或子实体编号。
     * @param parentEntity 父实体或父实体编号。
     * @param userData 透传业务数据。
     */
    attachEntity(childEntity: number | IEntity, parentEntity: number | IEntity, userData?: Object): void;

    /**
     * 将实体从父实体分离。
     * @param childEntity 子实体或子实体编号。
     * @param userData 透传业务数据。
     */
    detachEntity(childEntity: number | IEntity, userData?: Object): void;

    /**
     * 分离指定父实体的全部子实体。
     * @param parentEntity 父实体或父实体编号。
     * @param userData 透传业务数据。
     */
    detachChildEntities(parentEntity: number | IEntity, userData?: Object): void;
}
