import { FLLoadAssetStatus } from "../asset/enum/fl-load-asset-status";
import { IAssetScope } from "../asset/interface/i-asset-scope";
import { IFLAssetModule } from "../asset/i-fl-asset-module";
import { FCEventHandler, FLEventHandler, FLEventHandlerType } from "../base/data-struct/type";
import { hasRuntimeProfilerTraceSinks, recordRuntimeProfilerTimelineEvent } from "../base/fl-runtime-profiler-trace";
import { FLErrorCollector } from "../base/framework/core/fl-error-collector";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { ReferencePool } from "../base/index";
import { IObjectPoolModule } from "../object-pool/i-object-pool-module";
import { Queue } from "../util/queue";
import { EntityGroup } from "./entity-group";
import { EntityInfo } from "./entity-info";
import { EntityInstanceObject } from "./entity-instance-object";
import { EntityStatus } from "./entity-status";
import { HideEntityCompleteEventArgs } from "./event-args/hide-entity-complete-event-args";
import { ShowEntityDependencyAssetEventArgs } from "./event-args/show-entity-dependency-event-args";
import { ShowEntityFailureEventArgs } from "./event-args/show-entity-failure-event-args";
import { ShowEntitySuccessEventArgs } from "./event-args/show-entity-success-event-args";
import { ShowEntityUpdateEventArgs } from "./event-args/show-entity-update-event-args";
import { IEntity } from "./interface/i-entity";
import { IEntityDiagnosticsGroupInfo, IEntityDiagnosticsInfo, IEntityDiagnosticsSnapshot } from "./interface/i-entity-diagnostics-snapshot";
import { IEntityGroup } from "./interface/i-entity-group";
import { IEntityGroupHelper } from "./interface/i-entity-group-helper";
import { IEntityCreateContext, IEntityHelper, IEntityPrefabLoadConfig } from "./interface/i-entity-helper";
import { IEntityModule } from "./interface/i-entity-module";
import { ShowEntityInfo } from "./show-entity-info";

type ShowEntityAsyncPending = {
    serialId: number | null;
    reject: (reason?: unknown) => void;
    resolve: (entity: IEntity) => void;
};

/*
 * @Author: Feeling
 * @Date: 2025-03-31 10:38:20
 * @LastEditTime: 2025-03-31 10:38:33
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\entity-manager.ts
 * @Description: 实体管理器。
*/
export class EntityModule extends FLFrameworkModule implements IEntityModule {

    private readonly _entityInfoMap: Map<number, EntityInfo>;
    private readonly _entityGroupMap: Map<string, EntityGroup>;
    private readonly _entityGroupList: EntityGroup[];
    private readonly _entityBeingLoadedMap: Map<number, number>;
    private readonly _entityToReleaseOnLoadSet: Set<number>;
    private readonly _entitySessionScopeMap: Map<IEntity, IAssetScope>;
    private readonly _showEntityAsyncPendingMap: Map<number, ShowEntityAsyncPending>;
    private readonly _recycleQueue: Queue<EntityInfo>;
    private _objectPoolManager: IObjectPoolModule;
    private _assetManager: IFLAssetModule;
    private _entityHelper: IEntityHelper;
    private _serialId: number;
    private _isShutdown: boolean;

    private _showEntitySuccessEventHandler: FCEventHandler<ShowEntitySuccessEventArgs>;
    private _showEntityFailureEventHandler: FCEventHandler<ShowEntityFailureEventArgs>;
    private _showEntityUpdateEventHandler: FCEventHandler<ShowEntityUpdateEventArgs>;
    private _showEntityDependencyAssetEventHandler: FCEventHandler<ShowEntityDependencyAssetEventArgs>;
    private _hideEntityCompleteEventHandler: FCEventHandler<HideEntityCompleteEventArgs>;

    constructor() {
        super();
        this.priority = 20;
        this._entityInfoMap = new Map();
        this._entityGroupMap = new Map();
        this._entityGroupList = [];
        this._entityBeingLoadedMap = new Map();
        this._entityToReleaseOnLoadSet = new Set();
        this._entitySessionScopeMap = new Map();
        this._showEntityAsyncPendingMap = new Map();
        this._recycleQueue = new Queue();
        this._objectPoolManager = null!;
        this._assetManager = null!;
        this._entityHelper = null!;
        this._serialId = 0;
        this._isShutdown = false;
        this._showEntitySuccessEventHandler = new FCEventHandler<ShowEntitySuccessEventArgs>();
        this._showEntityFailureEventHandler = new FCEventHandler<ShowEntityFailureEventArgs>();
        this._showEntityUpdateEventHandler = new FCEventHandler<ShowEntityUpdateEventArgs>();
        this._showEntityDependencyAssetEventHandler = new FCEventHandler<ShowEntityDependencyAssetEventArgs>();
        this._hideEntityCompleteEventHandler = new FCEventHandler<HideEntityCompleteEventArgs>();
    }

    public override get diagnosticModuleId(): string {
        return "entity";
    }

    public override init(): void {
        this._isShutdown = false;
    }


    get entityCount(): number {
        return this._entityInfoMap.size;
    }
    get entityGroupCount(): number {
        return this._entityGroupMap.size;
    }
    showEntitySuccess: FLEventHandlerType<ShowEntitySuccessEventArgs> = {
        add: (value: FLEventHandler<ShowEntitySuccessEventArgs>) => {
            return this._showEntitySuccessEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<ShowEntitySuccessEventArgs>) => {
            this._showEntitySuccessEventHandler.unsubscribe(value);
        }
    };
    showEntityFailure: FLEventHandlerType<ShowEntityFailureEventArgs> = {
        add: (value: FLEventHandler<ShowEntityFailureEventArgs>) => {
            return this._showEntityFailureEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<ShowEntityFailureEventArgs>) => {
            this._showEntityFailureEventHandler.unsubscribe(value);
        }
    };
    showEntityUpdate: FLEventHandlerType<ShowEntityUpdateEventArgs> = {
        add: (value: FLEventHandler<ShowEntityUpdateEventArgs>) => {
            return this._showEntityUpdateEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<ShowEntityUpdateEventArgs>) => {
            this._showEntityUpdateEventHandler.unsubscribe(value);
        }
    };
    showEntityDependencyAsset: FLEventHandlerType<ShowEntityDependencyAssetEventArgs> = {
        add: (value: FLEventHandler<ShowEntityDependencyAssetEventArgs>) => {
            return this._showEntityDependencyAssetEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<ShowEntityDependencyAssetEventArgs>) => {
            this._showEntityDependencyAssetEventHandler.unsubscribe(value);
        }
    };
    hideEntityComplete: FLEventHandlerType<HideEntityCompleteEventArgs> = {
        add: (value: FLEventHandler<HideEntityCompleteEventArgs>) => {
            return this._hideEntityCompleteEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<HideEntityCompleteEventArgs>) => {
            this._hideEntityCompleteEventHandler.unsubscribe(value);
        }
    };

    /**
     * 实体管理器轮询。
     * @param elapseSeconds 逻辑流逝时间，以秒为单位。
     * @param realElapseSec 真实流逝时间，以秒为单位。
    */
    public override update(elapseSeconds: number, realElapseSec: number): void {
        this.drainRecycleQueue();
        const groups = this._entityGroupList;
        for (let i = 0; i < groups.length; i++) {
            groups[i].update(elapseSeconds, realElapseSec);
        }
    }

    /**
     * 销毁实体管理器。
    */
    override destroy() {
        super.destroy();
        this._isShutdown = true;

        const errorCollector = new FLErrorCollector();
        try {
            errorCollector.run(() => this.hideAllLoadedEntities());
            errorCollector.run(() => this.hideAllLoadingEntities());
            errorCollector.run(() => this.drainRecycleQueue());
        } finally {
            for (const scope of this._entitySessionScopeMap.values()) {
                this.disposeAssetScopeSafely(scope);
            }
            this._showEntitySuccessEventHandler.clear();
            this._showEntityFailureEventHandler.clear();
            this._showEntityUpdateEventHandler.clear();
            this._showEntityDependencyAssetEventHandler.clear();
            this._hideEntityCompleteEventHandler.clear();
            this._entityGroupMap.clear();
            this._entityGroupList.length = 0;
            this._entityInfoMap.clear();
            this._entityBeingLoadedMap.clear();
            this._entityToReleaseOnLoadSet.clear();
            this._entitySessionScopeMap.clear();
            this.rejectAllShowEntityAsyncPending(new FlFrameworkException("Entity module destroyed."));
            this._recycleQueue.clear();
        }

        errorCollector.throwIfAny();
    }


    /**
     * 设置对象池管理器。
     * @param objectPoolManager 对象池管理器。
    */
    setObjectPoolManager(objectPoolManager: IObjectPoolModule): void {
        if (!objectPoolManager) {
            throw new FlFrameworkException("ObjectPoolManager is invalid.");
        }
        this._objectPoolManager = objectPoolManager;
    }
    setObjectPoolModule(objectPoolManager: IObjectPoolModule): void {
        this.setObjectPoolManager(objectPoolManager);
    }
    setFLAssetManager(assetManager: IFLAssetModule): void {
        if (!assetManager) {
            throw new FlFrameworkException("FLAssetManager is invalid.");
        }
        this._assetManager = assetManager;
    }
    setAssetModule(assetManager: IFLAssetModule): void {
        this.setFLAssetManager(assetManager);
    }
    setEntityHelper(entityHelper: IEntityHelper): void {
        if (!entityHelper) {
            throw new FlFrameworkException("EntityHelper is invalid.");
        }
        this._entityHelper = entityHelper;
    }
    hasEntityGroup(entityGroupName: string): boolean {
        if (!entityGroupName) {
            throw new FlFrameworkException("Entity group name is invalid.");
        }
        return this._entityGroupMap.has(entityGroupName);
    }
    getEntityGroup(entityGroupName: string): IEntityGroup | null {
        if (!entityGroupName) {
            throw new FlFrameworkException("Entity group name is invalid.");
        }
        return this._entityGroupMap.get(entityGroupName) ?? null;
    }
    getAllEntityGroups(outList?: IEntityGroup[]): IEntityGroup[] {
        outList = outList || [];
        outList.length = 0;
        outList.push(...this._entityGroupMap.values());
        return outList;
    }
    addEntityGroup(entityGroupName: string, instanceAutoReleaseInterval: number, instanceCapacity: number, instanceExpireTime: number, instancePriority: number, entityGroupHelper: IEntityGroupHelper): boolean {
        if (!entityGroupName) {
            throw new FlFrameworkException("Entity group name is invalid.");
        }
        if (!entityGroupHelper) {
            throw new FlFrameworkException("Entity group helper is invalid.");
        }
        if (!this._objectPoolManager) {
            throw new FlFrameworkException("You must set object pool manager first.");
        }
        if (this.hasEntityGroup(entityGroupName)) {
            return false;
        }
        const createdGroup = new EntityGroup(entityGroupName, instanceAutoReleaseInterval, instanceCapacity, instanceExpireTime, instancePriority, entityGroupHelper, this._objectPoolManager);
        this._entityGroupMap.set(entityGroupName, createdGroup);
        this._entityGroupList.push(createdGroup);
        this.traceEntityEvent("entity.group.added", {
            entityGroupName,
            instanceAutoReleaseInterval,
            instanceCapacity,
            instanceExpireTime,
            instancePriority
        });
        return true;
    }
    hasEntity(entityId: number): boolean;
    hasEntity(entityAssetName: string): boolean;
    hasEntity(entityId: number | string): boolean {
        if (typeof entityId === "number") {
            return this._entityInfoMap.has(entityId);
        } else {
            if (!entityId) {
                throw new FlFrameworkException("Entity asset name is invalid.");
            }
            for (const entityInfo of this._entityInfoMap.values()) {
                if (entityInfo.entity.entityAssetName === entityId) {
                    return true;
                }
            }
        }
        return false;
    }
    getEntity(entityId: number): IEntity | null;
    getEntity(entityAssetName: string): IEntity | null;
    getEntity(entityId: number | string): IEntity | null {
        if (typeof entityId === "number") {
            let entityInfo = this._entityInfoMap.get(entityId);
            if (!entityInfo) {
                return null;
            }
            return entityInfo.entity;
        } else {
            if (!entityId) {
                throw new FlFrameworkException("Entity asset name is invalid.");
            }
            for (const entityInfo of this._entityInfoMap.values()) {
                if (entityInfo.entity.entityAssetName === entityId) {
                    return entityInfo.entity;
                }
            }
        }
        return null;
    }
    getEntities(entityAssetName: string, outList?: IEntity[]): IEntity[] {
        outList = outList || [];
        outList.length = 0;
        for (const entityInfo of this._entityInfoMap.values()) {
            if (entityInfo.entity.entityAssetName === entityAssetName) {
                outList.push(entityInfo.entity);
            }
        }
        return outList;
    }
    getAllLoadedEntities(outList?: IEntity[]): IEntity[] {
        outList = outList || [];
        outList.length = 0;
        for (const entityInfo of this._entityInfoMap.values()) {
            outList.push(entityInfo.entity);
        }
        return outList;
    }
    getAllLoadingEntityIds(outList?: number[]): number[] {
        outList = outList || [];
        outList.length = 0;
        outList.push(...this._entityBeingLoadedMap.keys());
        return outList;
    }

    dumpDiagnosticsSnapshot(): IEntityDiagnosticsSnapshot {
        const groups: IEntityDiagnosticsGroupInfo[] = [];
        for (const entityGroup of this._entityGroupMap.values()) {
            groups.push({
                entityCount: entityGroup.entityCount,
                instanceAutoReleaseInterval: entityGroup.instanceAutoReleaseInterval,
                instanceCapacity: entityGroup.instanceCapacity,
                instanceExpireTime: entityGroup.instanceExpireTime,
                instancePriority: entityGroup.instancePriority,
                name: entityGroup.name
            });
        }
        groups.sort((a, b) => a.name.localeCompare(b.name));

        const entities: IEntityDiagnosticsInfo[] = [];
        for (const entityInfo of this._entityInfoMap.values()) {
            const entity = entityInfo.entity;
            entities.push({
                assetName: entity.entityAssetName,
                bundleName: entity.bundleName,
                childEntityIds: entityInfo.getChildEntities().map((childEntity) => childEntity.id).sort((a, b) => a - b),
                entityId: entity.id,
                groupName: entity.entityGroup?.name ?? "",
                parentEntityId: entityInfo.parentEntity?.id ?? null,
                status: entityInfo.status
            });
        }
        entities.sort((a, b) => a.entityId - b.entityId);

        return {
            entities,
            entityCount: this._entityInfoMap.size,
            entityGroupCount: this._entityGroupMap.size,
            groups,
            loadingEntityCount: this._entityBeingLoadedMap.size,
            loadingEntityIds: Array.from(this._entityBeingLoadedMap.keys()).sort((a, b) => a - b),
            releaseOnLoadEntityCount: this._entityToReleaseOnLoadSet.size,
            releaseOnLoadEntityIds: Array.from(this._entityToReleaseOnLoadSet.values()).sort((a, b) => a - b)
        };
    }

    isLoadingEntity(entityId: number): boolean {
        return this._entityBeingLoadedMap.has(entityId);
    }
    isValidEntity(entity: IEntity): boolean {
        if (!entity) {
            return false;
        }
        return this.hasEntity(entity.id);
    }
    showEntity(entityId: number, entityAssetName: string, entityGroupName: string, priority?: number, userData?: Object): void {
        void priority;
        if (!this._assetManager) {
            throw new FlFrameworkException("You must set asset manager first.");
        }
        if (!this._entityHelper) {
            throw new FlFrameworkException("You must set entity helper first.");
        }
        if (!entityAssetName) {
            throw new FlFrameworkException("Entity asset name is invalid.");
        }
        if (!entityGroupName) {
            throw new FlFrameworkException("Entity group name is invalid.");
        }
        if (this.hasEntity(entityId)) {
            throw new FlFrameworkException(`Entity id ${entityId} is already exist.`);
        }
        if (this.isLoadingEntity(entityId)) {
            throw new FlFrameworkException(`Entity id ${entityId} is loading.`);
        }
        const entityGroup = <EntityGroup>this.getEntityGroup(entityGroupName);
        if (!entityGroup) {
            throw new FlFrameworkException(`Entity group ${entityGroupName} is invalid.`);
        }
        const prefabLoadConfig = this._entityHelper.getConfigByAssetName?.(entityAssetName) ?? null;
        const loadBundleName = prefabLoadConfig?.bundleName ?? null;
        const loadPrefabPath = prefabLoadConfig?.prefabPath ?? entityAssetName;
        const entityCacheAssetName = this.createEntityAssetCacheName(loadBundleName, loadPrefabPath);
        if (hasRuntimeProfilerTraceSinks()) {
            this.traceEntityEvent("entity.show.request", {
                bundleName: loadBundleName || "resources",
                entityAssetName,
                entityGroupName,
                entityId,
                prefabPath: loadPrefabPath
            });
        }
        const entityInstanceObject = entityGroup.spawnEntityInstanceObject(entityCacheAssetName);
        if (!entityInstanceObject) {
            //池子里没有，走资源加载逻辑
            let serialId = ++this._serialId;
            this._entityBeingLoadedMap.set(entityId, serialId);
            const pendingAsync = this._showEntityAsyncPendingMap.get(entityId);
            if (pendingAsync && pendingAsync.serialId === null) {
                pendingAsync.serialId = serialId;
            }
            const showEntityInfo = ShowEntityInfo.create(serialId, entityId, entityGroup, userData, entityAssetName, prefabLoadConfig);
            let loadCallbackInvoked = false;
            try {
                this._assetManager.loadPrefab(loadBundleName ?? "", loadPrefabPath, (handle) => {
                    loadCallbackInvoked = true;
                    const isSucceed = Boolean(handle?.isSucceed);
                    const loadedAsset = handle?.asset;
                    const loadedDuration = handle?.duration ?? 0;
                    const failStatus = handle?.status ?? FLLoadAssetStatus.AssetError;
                    const failMsg = handle?.error?.message ?? "Load entity failure.";
                    this.releaseAssetHandleSafely(handle);
                    if (isSucceed) {
                        this.loadAssetSuccessCallback(entityCacheAssetName, loadedAsset, loadedDuration, showEntityInfo);
                    } else {
                        this.loadAssetFailureCallback(entityCacheAssetName, failStatus, failMsg, showEntityInfo);
                    }
                });
            } catch (error) {
                if (loadCallbackInvoked) {
                    throw error;
                }

                const errorMessage = error instanceof Error ? error.message : String(error);
                this.loadAssetFailureCallback(entityCacheAssetName, FLLoadAssetStatus.AssetError, errorMessage, showEntityInfo);
            }
            return;
        }
        this.internalShowEntity(entityId, entityAssetName, entityGroup, entityInstanceObject.target, false, 0, userData ?? null, prefabLoadConfig);

    }

    showEntityAsync(entityId: number, entityAssetName: string, entityGroupName: string, priority?: number, userData?: Object): Promise<IEntity> {
        return new Promise<IEntity>((resolve, reject) => {
            if (this._showEntityAsyncPendingMap.has(entityId)) {
                reject(new FlFrameworkException(`Entity id ${entityId} is already waiting for async show.`));
                return;
            }

            this._showEntityAsyncPendingMap.set(entityId, { serialId: null, reject, resolve });
            try {
                this.showEntity(entityId, entityAssetName, entityGroupName, priority, userData);
            } catch (error) {
                if (this._showEntityAsyncPendingMap.get(entityId)?.resolve === resolve) {
                    this._showEntityAsyncPendingMap.delete(entityId);
                }
                reject(error);
            }
        });
    }

    hideEntity(entityId: number, userData?: Object): void;
    hideEntity(entity: IEntity, userData?: Object): void;
    hideEntity(entity: number | IEntity, userData?: Object): void {
        let entityId = -1;
        if (typeof entity === "number") {
            entityId = entity;
        } else {
            entityId = entity.id;
        }
        if (this.isLoadingEntity(entityId)) {
            const serialId = this._entityBeingLoadedMap.get(entityId);
            if (serialId != null) {
                this._entityToReleaseOnLoadSet.add(serialId);
            }
            this._entityBeingLoadedMap.delete(entityId);
            this.rejectShowEntityAsyncPending(entityId, new FlFrameworkException(`Entity id ${entityId} show was cancelled.`), serialId);
            this.traceEntityEvent("entity.load.cancelled", {
                entityId,
                serialId
            });
            return;
        }

        const entityInfo = this._entityInfoMap.get(entityId);
        if (!entityInfo) {
            throw new FlFrameworkException(`Entity id ${entityId} is invalid.`);
        }
        this.internalHideEntity(entityInfo, userData);
    }

    hideAllLoadedEntities(userData?: Object): void {
        const errorCollector = new FLErrorCollector();
        while (this._entityInfoMap.size > 0) {
            errorCollector.run(() => this.internalHideEntity(this._entityInfoMap.values().next().value!, userData));
        }
        errorCollector.throwIfAny();
    }

    hideAllLoadingEntities(): void {
        for (const [entityId, serialId] of this._entityBeingLoadedMap.entries()) {
            this._entityToReleaseOnLoadSet.add(serialId);
            this.rejectShowEntityAsyncPending(entityId, new FlFrameworkException(`Entity id ${entityId} show was cancelled.`), serialId);
        }
        this._entityBeingLoadedMap.clear();
    }
    getParentEntity(entityId: number): IEntity | null;
    getParentEntity(childEntity: IEntity): IEntity | null;
    getParentEntity(childEntity: number | IEntity): IEntity | null {
        let childEntityId = -1;
        if (typeof childEntity === "number") {
            childEntityId = childEntity;
        } else {
            childEntityId = childEntity.id;
        }
        let entityInfo = this.getEntityInfo(childEntityId);
        if (!entityInfo) {
            throw new FlFrameworkException(`Can not find child entity id ${childEntityId}`);
        }
        return entityInfo.parentEntity;
    }
    getChildEntityCount(parentEntityId: number): number {
        const parentEntityInfo = this.getEntityInfo(parentEntityId);
        if (!parentEntityInfo) {
            throw new FlFrameworkException(`Can not find parent entity id ${parentEntityId}`);
        }
        return parentEntityInfo.childEntityCount;
    }
    getChildEntity(parentEntity: number): IEntity | null;
    getChildEntity(parentEntity: IEntity): IEntity | null;
    getChildEntity(parentEntity: number | IEntity): IEntity | null {
        let parentEntityId = -1;
        if (typeof parentEntity === "number") {
            parentEntityId = parentEntity;
        } else {
            parentEntityId = parentEntity.id;
        }
        let entityInfo = this.getEntityInfo(parentEntityId);
        if (!entityInfo) {
            throw new FlFrameworkException(`Can not find child entity id ${parentEntityId}`);
        }
        return entityInfo.getChildEntity();
    }
    getChildEntities(parentEntity: number, outList?: IEntity[]): IEntity[];
    getChildEntities(parentEntity: IEntity, outList?: IEntity[]): IEntity[];
    getChildEntities(parentEntity: number | IEntity, outList?: IEntity[]): IEntity[] {
        outList = outList || [];
        outList.length = 0;
        let parentEntityId = -1;
        if (typeof parentEntity === "number") {
            parentEntityId = parentEntity;
        } else {
            parentEntityId = parentEntity.id;
        }
        let entityInfo = this.getEntityInfo(parentEntityId);
        if (!entityInfo) {
            throw new FlFrameworkException(`Can not find child entity id ${parentEntityId}`);
        }
        entityInfo.getChildEntities(outList);
        return outList;
    }
    attachEntity(childEntity: number | IEntity, parentEntity: number | IEntity, userData?: Object): void {
        let childEntityId = -1;
        let parentEntityId = -1;
        if (typeof childEntity === "number") {
            childEntityId = childEntity;
        } else {
            childEntityId = childEntity.id;
        }
        if (typeof parentEntity === "number") {
            parentEntityId = parentEntity;
        } else {
            parentEntityId = parentEntity.id;
        }

        if (childEntityId === parentEntityId) {
            throw new FlFrameworkException(`Can not attach child entity id ${childEntityId} to parent entity id ${parentEntityId}`);
        }
        let childEntityInfo = this.getEntityInfo(childEntityId);
        if (!childEntityInfo) {
            throw new FlFrameworkException(`Can not find child entity id ${childEntityId}`);
        }
        if (childEntityInfo.status >= EntityStatus.WillHide) {
            throw new FlFrameworkException(`Can not attach entity when child entity status is ${childEntityInfo.status}`);
        }
        let parentEntityInfo = this.getEntityInfo(parentEntityId);
        if (!parentEntityInfo) {
            throw new FlFrameworkException(`Can not find parent entity id ${parentEntityId}`);
        }
        if (parentEntityInfo.status >= EntityStatus.WillHide) {
            throw new FlFrameworkException(`Can not attach entity when parent entity status is ${parentEntityInfo.status}`);
        }
        let ancestorEntity: IEntity | null = parentEntityInfo.parentEntity;
        while (ancestorEntity) {
            if (ancestorEntity.id === childEntityId) {
                throw new FlFrameworkException(`Can not attach child entity id ${childEntityId} to descendant entity id ${parentEntityId}.`);
            }
            ancestorEntity = this.getEntityInfo(ancestorEntity.id)?.parentEntity ?? null;
        }
        const _childEntity = childEntityInfo.entity;
        const _parentEntity = parentEntityInfo.entity;
        this.detachEntity(childEntity, userData);
        childEntityInfo.parentEntity = _parentEntity;
        parentEntityInfo.addChildEntity(_childEntity);
        _parentEntity.onAttached(_childEntity, userData as Object);
        _childEntity.onAttachTo(_parentEntity, userData as Object);
        this.traceEntityEvent("entity.attached", {
            childEntityId,
            parentEntityId
        });
    }
    detachEntity(childEntity: number | IEntity, userData?: Object): void {
        let childEntityId = -1;
        if (typeof childEntity === "number") {
            childEntityId = childEntity;
        } else {
            childEntityId = childEntity.id;
        }
        const childEntityInfo = this.getEntityInfo(childEntityId);
        if (!childEntityInfo) {
            throw new FlFrameworkException(`Can not find child entity  ${childEntityId}`);
        }
        const parentEntity = childEntityInfo.parentEntity;
        if (!parentEntity) {
            return;
        }
        const parentEntityInfo = this.getEntityInfo(parentEntity.id);
        if (!parentEntityInfo) {
            throw new FlFrameworkException(`Can not find parent entity  ${parentEntity.id}`);
        }
        const entity = childEntityInfo.entity;
        childEntityInfo.parentEntity = null;
        parentEntityInfo.removeChildEntity(entity);
        parentEntity.onDetached(entity, userData as Object);
        entity.onDetachFrom(parentEntity, userData as Object);
        this.traceEntityEvent("entity.detached", {
            childEntityId,
            parentEntityId: parentEntity.id
        });
    }
    detachChildEntities(parentEntity: number | IEntity, userData?: Object): void {
        let entityId = -1;
        if (typeof parentEntity === "number") {
            entityId = parentEntity;
        } else {
            entityId = parentEntity.id;
        }
        const parentEntityInfo = this.getEntityInfo(entityId);
        if (!parentEntityInfo) {
            throw new FlFrameworkException(`Can not find parent entity ${entityId}.`);
        }
        while (parentEntityInfo.childEntityCount > 0) {
            const childEntity = parentEntityInfo.getChildEntity()!;
            this.detachEntity(childEntity.id, userData);
        }
    }


    private getEntityInfo(entityId: number): EntityInfo | undefined {
        return this._entityInfoMap.get(entityId);
    }

    internalShowEntity(entityId: number, entityAssetName: string, entityGroup: EntityGroup, entityInstance: Object, isNewInstance: boolean, duration: number, userData: Object | null, prefabLoadConfig?: IEntityPrefabLoadConfig | null) {
        let entity: IEntity | null = null;
        let sessionScope: IAssetScope | null = null;
        try {
            const context = this.buildEntityCreateContext(entityAssetName, prefabLoadConfig);
            entity = this._entityHelper.createEntity(entityInstance, entityGroup, userData as Object, context);
            if (!entity) {
                throw new FlFrameworkException(`Create entity failure, entity id ${entityId}, entity asset name ${entityAssetName}, entity group ${entityGroup.name}.`);
            }
            sessionScope = this.createAssetScopeSafely(`entity-session:${entityId}:${entityAssetName}`);
            if (sessionScope) {
                this._entitySessionScopeMap.set(entity, sessionScope);
            }
            let entityInfo = EntityInfo.create(entity);
            this._entityInfoMap.set(entityId, entityInfo);
            entityInfo.status = EntityStatus.WillInit;
            entity.onInit(entityId, entityAssetName, entityGroup, isNewInstance, userData as Object);
            entityInfo.status = EntityStatus.Inited;
            entityGroup.addEntity(entity);
            entityInfo.status = EntityStatus.WillShow;
            entity.onShow(userData ?? undefined);
            entityInfo.status = EntityStatus.Showed;
            if (!this._showEntitySuccessEventHandler.isEmpty) {
                const showEntitySuccessEventArgs = ShowEntitySuccessEventArgs.create(entity, duration, userData);
                this._showEntitySuccessEventHandler.fire(this, showEntitySuccessEventArgs);
                ReferencePool.release(showEntitySuccessEventArgs);
            }
            this.resolveShowEntityAsyncPending(entityId, entity);
            if (hasRuntimeProfilerTraceSinks()) {
                this.traceEntityEvent("entity.show.success", {
                    durationMs: duration,
                    entityAssetName,
                    entityGroupName: entityGroup.name,
                    entityId,
                    isNewInstance
                });
            }
        } catch (error) {
            this.disposeEntitySessionScope(entity, sessionScope);
            this.rollbackFailedEntityOpen(entityId, entityGroup, entity, entityInstance);
            if (!this._showEntityFailureEventHandler.isEmpty) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                const showEntityFailureEventArgs = ShowEntityFailureEventArgs.create(entityId, entityAssetName, entityGroup.name, errorMessage, userData);
                this._showEntityFailureEventHandler.fire(this, showEntityFailureEventArgs);
                ReferencePool.release(showEntityFailureEventArgs);
            }
            this.rejectShowEntityAsyncPending(entityId, error);
            this.traceEntityEvent("entity.show.failure", {
                entityAssetName,
                entityGroupName: entityGroup.name,
                entityId,
                error: error instanceof Error ? error.message : String(error)
            }, "error");
            throw error;
        }
    }

    private rollbackFailedEntityOpen(entityId: number, entityGroup: EntityGroup, entity: IEntity | null, entityInstance: Object): void {
        const entityInfo = this._entityInfoMap.get(entityId);
        if (entityInfo) {
            this._entityInfoMap.delete(entityId);
            ReferencePool.release(entityInfo);
        }

        if (entity) {
            this.disposeEntitySessionScope(entity);
            try {
                if (entityGroup.hasEntity(entity.id)) {
                    entityGroup.removeEntity(entity);
                }
            } catch {
            }
        }

        try {
            entityGroup.releaseEntityInstanceObject(entity ? entity.handle : entityInstance);
        } catch {
        }
    }

    internalHideEntity(entityInfo: EntityInfo, userData?: Object) {
        while (entityInfo.childEntityCount > 0) {
            const childEntity = entityInfo.getChildEntity()!;
            this.hideEntity(childEntity.id, userData);
        }
        if (entityInfo.status == EntityStatus.Hidden) {
            return;
        }
        const entity = entityInfo.entity;
        this.detachEntity(entity.id, userData);
        const entityGroup = <EntityGroup>entity.entityGroup;
        if (!entityGroup) {
            throw new FlFrameworkException(`Entity group is invalid.`);
        }

        entityInfo.status = EntityStatus.WillHide;
        let hideError: unknown = null;
        try {
            entity.onHide(this._isShutdown, userData as Object);
        } catch (error) {
            hideError = error;
        } finally {
            this.disposeEntitySessionScope(entity);
            entityInfo.status = EntityStatus.Hidden;
            entityGroup.removeEntity(entity);
            if (!this._entityInfoMap.delete(entity.id)) {
                throw new FlFrameworkException(`Entity info is unmanaged.`);
            }
            if (!this._hideEntityCompleteEventHandler.isEmpty) {
                const hideEntityCompleteEventArgs = HideEntityCompleteEventArgs.create(entity.id, entity.entityAssetName, entityGroup, userData);
                this._hideEntityCompleteEventHandler.fire(this, hideEntityCompleteEventArgs);
                ReferencePool.release(hideEntityCompleteEventArgs);
            }
            if (hasRuntimeProfilerTraceSinks()) {
                this.traceEntityEvent("entity.hide.complete", {
                    entityAssetName: entity.entityAssetName,
                    entityGroupName: entityGroup.name,
                    entityId: entity.id,
                    shutdown: this._isShutdown
                });
            }
            this._recycleQueue.enqueue(entityInfo);
        }
        if (hideError != null) {
            throw hideError;
        }
    }

    /**
     * 加载资源成功
     * @param assetName 
     * @param asset 
     * @param duration 
     * @param userData 
     * @returns 
    */
    loadAssetSuccessCallback(assetName: string, asset: Object, duration: number, userData: Object): void {
        let showEntityInfo = <ShowEntityInfo>userData;
        if (!showEntityInfo) {
            throw new FlFrameworkException(`Show entity info is invalid.`);
        }
        if (this._isShutdown || this._entityToReleaseOnLoadSet.has(showEntityInfo.serialId)) {
            this._entityToReleaseOnLoadSet.delete(showEntityInfo.serialId);
            if (this._entityBeingLoadedMap.get(showEntityInfo.entityId) === showEntityInfo.serialId) {
                this._entityBeingLoadedMap.delete(showEntityInfo.entityId);
            }
            this.rejectShowEntityAsyncPending(showEntityInfo.entityId, new FlFrameworkException(`Entity id ${showEntityInfo.entityId} show was cancelled.`), showEntityInfo.serialId);
            this.traceEntityEvent("entity.load.cancelled", {
                assetName,
                entityAssetName: showEntityInfo.entityAssetName,
                entityGroupName: showEntityInfo.entityGroup.name,
                entityId: showEntityInfo.entityId,
                serialId: showEntityInfo.serialId
            });
            ReferencePool.release(showEntityInfo);
            this._entityHelper.releaseEntity(asset, null!);
            return;
        }
        if (this._entityBeingLoadedMap.get(showEntityInfo.entityId) === showEntityInfo.serialId) {
            this._entityBeingLoadedMap.delete(showEntityInfo.entityId);
        }
        this.traceEntityEvent("entity.load.success", {
            assetName,
            durationMs: duration,
            entityAssetName: showEntityInfo.entityAssetName,
            entityGroupName: showEntityInfo.entityGroup.name,
            entityId: showEntityInfo.entityId,
            serialId: showEntityInfo.serialId
        });
        let entityInstanceObject: EntityInstanceObject | null = null;
        let instanceScope: IAssetScope | null = null;
        let rawEntityInstance: Object | null = null;
        let instanceRegistered = false;
        try {
            instanceScope = this.createAssetScopeSafely(`entity-instance:${assetName}`);
            this.retainLoadedAssetSafely(asset, instanceScope);
            rawEntityInstance = this._entityHelper.instantiateEntity(asset);
            entityInstanceObject = EntityInstanceObject.create(assetName, asset, rawEntityInstance, this._entityHelper, instanceScope);
            if (!entityInstanceObject) {
                throw new FlFrameworkException(`Create entity instance object ${assetName} failed.`);
            }
            showEntityInfo.entityGroup.registerEntityInstanceObject(entityInstanceObject, true);
            instanceRegistered = true;
        } catch (error) {
            if (!instanceRegistered) {
                if (rawEntityInstance != null) {
                    try {
                        this._entityHelper.releaseEntity(asset, rawEntityInstance);
                    } catch {
                    }
                }
                this.disposeAssetScopeSafely(instanceScope);
            }
            this.rejectShowEntityAsyncPending(showEntityInfo.entityId, error, showEntityInfo.serialId);
            ReferencePool.release(showEntityInfo);
            throw error;
        }
        try {
            this.internalShowEntity(showEntityInfo.entityId, showEntityInfo.entityAssetName || assetName, showEntityInfo.entityGroup, entityInstanceObject.target, true, duration, showEntityInfo.userData, showEntityInfo.prefabLoadConfig);
        } finally {
            ReferencePool.release(showEntityInfo);
        }
    }

    loadAssetFailureCallback(assetName: string, status: number, errorMsg: string, userData: Object): void {
        let showEntityInfo = <ShowEntityInfo>userData;
        if (!showEntityInfo) {
            throw new FlFrameworkException(`Show entity info is invalid.`);
        }
        if (this._isShutdown || this._entityToReleaseOnLoadSet.has(showEntityInfo.serialId)) {
            this._entityToReleaseOnLoadSet.delete(showEntityInfo.serialId);
            if (this._entityBeingLoadedMap.get(showEntityInfo.entityId) === showEntityInfo.serialId) {
                this._entityBeingLoadedMap.delete(showEntityInfo.entityId);
            }
            this.rejectShowEntityAsyncPending(showEntityInfo.entityId, new FlFrameworkException(`Entity id ${showEntityInfo.entityId} show was cancelled.`), showEntityInfo.serialId);
            ReferencePool.release(showEntityInfo);
            return;
        }
        if (this._entityBeingLoadedMap.get(showEntityInfo.entityId) === showEntityInfo.serialId) {
            this._entityBeingLoadedMap.delete(showEntityInfo.entityId);
        }
        const appendErrorMessage = `Load entity failure, asset name ${assetName}, status ${status}, error message ${errorMsg}.`;
        const failure = new FlFrameworkException(appendErrorMessage);
        this.traceEntityEvent("entity.load.failure", {
            assetName,
            entityAssetName: showEntityInfo.entityAssetName,
            entityGroupName: showEntityInfo.entityGroup.name,
            entityId: showEntityInfo.entityId,
            errorMsg,
            serialId: showEntityInfo.serialId,
            status
        }, "error");
        if (!this._showEntityFailureEventHandler.isEmpty) {
            const openUICtrlFailureEventArgs = ShowEntityFailureEventArgs.create(showEntityInfo.entityId, assetName, showEntityInfo.entityGroup.name, appendErrorMessage, showEntityInfo.userData);
            this._showEntityFailureEventHandler.fire(this, openUICtrlFailureEventArgs);
            ReferencePool.release(openUICtrlFailureEventArgs);
            ReferencePool.release(showEntityInfo);
            this.rejectShowEntityAsyncPending(showEntityInfo.entityId, failure, showEntityInfo.serialId);
            return;
        }
        ReferencePool.release(showEntityInfo);
        this.rejectShowEntityAsyncPending(showEntityInfo.entityId, failure, showEntityInfo.serialId);
        throw failure;
    }

    loadAssetUpdateCallback(assetName: string, progress: number, userData: Object): void {
        let showEntityInfo = <ShowEntityInfo>userData;
        if (!showEntityInfo) {
            throw new FlFrameworkException(`Show entity info is invalid.`);
        }
        if (!this._showEntityUpdateEventHandler.isEmpty) {
            const openUICtrlUpdateEventArgs = ShowEntityUpdateEventArgs.create(showEntityInfo.entityId, assetName, showEntityInfo.entityGroup.name, progress, showEntityInfo.userData);
            this._showEntityUpdateEventHandler.fire(this, openUICtrlUpdateEventArgs);
            ReferencePool.release(openUICtrlUpdateEventArgs);
            return;
        }
    }

    loadAssetDependencyAssetCallback(assetName: string, dependencyAssetName: string, loadedCount: number, totalCount: number, userData: Object): void {
        let showEntityInfo = <ShowEntityInfo>userData;
        if (!showEntityInfo) {
            throw new FlFrameworkException(`Show entity info is invalid.`);
        }
        if (!this._showEntityDependencyAssetEventHandler.isEmpty) {
            const showEntityDependencyAssetEventArgs = ShowEntityDependencyAssetEventArgs.create(showEntityInfo.entityId, assetName, showEntityInfo.entityGroup.name, dependencyAssetName, loadedCount, totalCount, showEntityInfo.userData);
            this._showEntityDependencyAssetEventHandler.fire(this, showEntityDependencyAssetEventArgs);
            ReferencePool.release(showEntityDependencyAssetEventArgs);
        }
    }

    private drainRecycleQueue(): void {
        if (this._recycleQueue.size <= 0) {
            return;
        }
        let firstError: unknown = null;
        while (this._recycleQueue.size > 0) {
            const entityInfo = this._recycleQueue.dequeue();
            if (!entityInfo) {
                continue;
            }

            const entity = entityInfo.entity;
            const entityGroup = <EntityGroup>entity?.entityGroup;
            if (!entityGroup) {
                ReferencePool.release(entityInfo);
                continue;
            }

            entityInfo.status = EntityStatus.WillRecycle;
            try {
                entity.onRecycle();
            } catch (error) {
                firstError ??= error;
            }

            entityInfo.status = EntityStatus.Recycled;
            try {
                entityGroup.unspawnEntity(entity);
            } catch (error) {
                firstError ??= error;
            }

            ReferencePool.release(entityInfo);
        }

        if (firstError !== null) {
            throw firstError;
        }
    }

    private buildEntityCreateContext(entityAssetName: string, prefabLoadConfig?: IEntityPrefabLoadConfig | null): IEntityCreateContext {
        const loadConfig = prefabLoadConfig ?? this._entityHelper.getConfigByAssetName?.(entityAssetName) ?? null;
        return {
            entityAssetName,
            bundleName: loadConfig?.bundleName ?? "resources",
            prefabPath: loadConfig?.prefabPath ?? entityAssetName
        };
    }

    private createEntityAssetCacheName(bundleName: string | null, prefabPath: string): string {
        return `${bundleName || "resources"}_${prefabPath}`;
    }

    private resolveShowEntityAsyncPending(entityId: number, entity: IEntity): void {
        const pending = this._showEntityAsyncPendingMap.get(entityId);
        if (!pending) {
            return;
        }

        this._showEntityAsyncPendingMap.delete(entityId);
        pending.resolve(entity);
    }

    private rejectShowEntityAsyncPending(entityId: number, reason: unknown, expectedSerialId?: number | null): void {
        const pending = this._showEntityAsyncPendingMap.get(entityId);
        if (!pending) {
            return;
        }
        if (expectedSerialId !== undefined && pending.serialId !== null && pending.serialId !== expectedSerialId) {
            return;
        }

        this._showEntityAsyncPendingMap.delete(entityId);
        pending.reject(reason);
    }

    private rejectAllShowEntityAsyncPending(reason: unknown): void {
        for (const entityId of Array.from(this._showEntityAsyncPendingMap.keys())) {
            this.rejectShowEntityAsyncPending(entityId, reason);
        }
    }

    private createAssetScopeSafely(name: string): IAssetScope | null {
        const assetManager = this._assetManager as IFLAssetModule & {
            createAssetScope?: (scopeName: string) => IAssetScope;
        };
        if (typeof assetManager?.createAssetScope !== "function") {
            return null;
        }

        return assetManager.createAssetScope(name);
    }

    private retainLoadedAssetSafely(asset: Object, scope: IAssetScope | null): void {
        if (!asset || !scope) {
            return;
        }

        const assetManager = this._assetManager as IFLAssetModule & {
            retainLoadedAsset?: (assetOrKey: Object | string, scopeOrId: IAssetScope | string) => unknown;
        };
        if (typeof assetManager?.retainLoadedAsset !== "function") {
            return;
        }

        assetManager.retainLoadedAsset(asset, scope);
    }

    private disposeAssetScopeSafely(scope: IAssetScope | null | undefined): void {
        if (!scope || scope.isDisposed) {
            return;
        }

        scope.dispose();
    }

    private disposeEntitySessionScope(entity: IEntity | null | undefined, fallbackScope?: IAssetScope | null): void {
        if (!entity) {
            this.disposeAssetScopeSafely(fallbackScope ?? null);
            return;
        }

        const sessionScope = this._entitySessionScopeMap.get(entity) ?? fallbackScope ?? null;
        this._entitySessionScopeMap.delete(entity);
        this.disposeAssetScopeSafely(sessionScope);
    }

    private releaseAssetHandleSafely(handle: unknown): void {
        if (!handle || typeof handle !== "object" || typeof (handle as { clear?: unknown }).clear !== "function") {
            return;
        }
        try {
            ReferencePool.release(handle as { clear(): void });
        } catch {
            // Custom test helpers may pass non-pooled handles.
        }
    }

    private traceEntityEvent(
        name: string,
        data: Readonly<Record<string, unknown>>,
        severity: "info" | "warning" | "error" = "info"
    ): void {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        recordRuntimeProfilerTimelineEvent({
            category: "entity",
            data,
            name,
            ownerId: String(data.entityId ?? data.childEntityId ?? data.entityGroupName ?? name),
            ownerType: data.entityId != null || data.childEntityId != null ? "entity" : "entity-group",
            severity,
            source: "EntityModule",
            tags: ["entity"]
        });
    }

}
