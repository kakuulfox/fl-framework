import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkLinkedList } from "../base/framework/core/fl-framework-linkedlist";
import { IObjectPool } from "../object-pool/i-object-pool";
import { IObjectPoolModule } from "../object-pool/i-object-pool-module";
import { LinkedListNode } from "../util/linked-list";
import { EntityInstanceObject } from "./entity-instance-object";
import { IEntity } from "./interface/i-entity";
import { IEntityGroup } from "./interface/i-entity-group";
import { IEntityGroupHelper } from "./interface/i-entity-group-helper";

/*
 * @Author: Feeling
 * @Date: 2025-03-30 17:25:25
 * @LastEditTime: 2025-04-21 20:07:43
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\entity-group.ts
 * @Description: 实体组。
*/
export class EntityGroup implements IEntityGroup {

    private readonly _name: string;
    private readonly _entityGroupHelper: IEntityGroupHelper;
    private readonly _instancePool: IObjectPool<EntityInstanceObject>;
    private readonly _entityList: FLFrameworkLinkedList<IEntity>;
    private readonly _entityNodeByIdMap: Map<number, LinkedListNode<IEntity>>;
    private _cachedNode: LinkedListNode<IEntity> | null;

    constructor(groupName: string, instanceAutoReleaseInterval: number, instanceCapacity: number, instanceExpireTime: number, instancePriority: number, entityGroupHelper: IEntityGroupHelper, objectPoolManager: IObjectPoolModule) {
        if (!groupName) {
            throw new FlFrameworkException("Entity group name is invalid.");
        }
        if (!entityGroupHelper) {
            throw new FlFrameworkException("Entity group helper is invalid.");
        }
        this._name = groupName;
        this._entityGroupHelper = entityGroupHelper;
        const poolName = `Entity Instance Pool (${groupName})`;
        this._instancePool = objectPoolManager.hasObjectPool(EntityInstanceObject, poolName)
            ? objectPoolManager.getObjectPool(EntityInstanceObject, poolName)!
            : objectPoolManager.createSingleSpawnObjectPool(EntityInstanceObject, poolName, instanceAutoReleaseInterval, instanceCapacity, instanceExpireTime, instancePriority);
        this._entityList = new FLFrameworkLinkedList<IEntity>();
        this._entityNodeByIdMap = new Map<number, LinkedListNode<IEntity>>();
        this._cachedNode = null;
    }

    /**
     * 获取实体组名称。
    */
    get name(): string {
        return this._name;
    }

    /**
     * 获取实体组中实体数量。 
    */
    get entityCount(): number {
        return this._entityList.count;
    }

    /**
     * 获取或设置实体组实例对象池自动释放可释放对象的间隔秒数。
    */
    get instanceAutoReleaseInterval(): number {
        return this._instancePool.autoReleaseInterval;
    }
    set instanceAutoReleaseInterval(value: number) {
        this._instancePool.autoReleaseInterval = value;
    }
    /**
     * 获取或设置实体组实例对象池的容量。
    */
    get instanceCapacity(): number {
        return this._instancePool.capacity;
    }
    set instanceCapacity(value: number) {
        this._instancePool.capacity = value;
    }

    /**
     * 获取或设置实体组实例对象池对象过期秒数。
    */
    get instanceExpireTime(): number {
        return this._instancePool.expiredTime;
    }
    set instanceExpireTime(value: number) {
        this._instancePool.expiredTime = value;
    }

    /**
     * 获取或设置实体组实例对象池的优先级。
    */
    get instancePriority(): number {
        return this._instancePool.priority;
    }
    set instancePriority(value: number) {
        this._instancePool.priority = value;
    }
    get helper(): IEntityGroupHelper {
        return this._entityGroupHelper;
    }

    /**
     * 实体组更新。
     * @param elapseSeconds 逻辑流逝秒数。
     * @param realElapseSeconds 真实流逝秒数。
    */
    update(elapseSeconds: number, realElapseSeconds: number): void {
        let current = this._entityList.first;
        while (current) {
            this._cachedNode = current.next;
            current.value.onUpdate(elapseSeconds, realElapseSeconds);
            current = this._cachedNode;
            this._cachedNode = null;
        }
    }

    hasEntity(entityId: number): boolean;
    hasEntity(entityAssetName: string): boolean;
    hasEntity(entityId: number | string): boolean {
        if (typeof entityId === "number") {
            return this._entityNodeByIdMap.has(entityId);
        }
        for (let current = this._entityList.first; current != null; current = current.next) {
            if (current.value.entityAssetName === entityId) {
                return true;
            }
        }
        return false;
    }
    getEntity(entityId: number): IEntity | null;
    getEntity(entityAssetName: string): IEntity | null;
    getEntity(entityId: number | string): IEntity | null {
        if (typeof entityId === "number") {
            return this._entityNodeByIdMap.get(entityId)?.value ?? null;
        }
        for (let current = this._entityList.first; current != null; current = current.next) {
            if (current.value.entityAssetName === entityId) {
                return current.value;
            }
        }
        return null;
    }
    getEntities(entityId: number, outList?: IEntity[]): IEntity[];
    getEntities(entityAssetName: string, outList?: IEntity[]): IEntity[];
    getEntities(entityId: number | string, outList?: IEntity[]): IEntity[] {
        outList = outList || [];
        outList.length = 0;
        if (typeof entityId === "number") {
            const node = this._entityNodeByIdMap.get(entityId);
            if (node) {
                outList.push(node.value);
            }
        } else {
            for (let current = this._entityList.first; current != null; current = current.next) {
                if (current.value.entityAssetName === entityId) {
                    outList.push(current.value);
                }
            }
        }
        return outList;
    }
    getAllEntities(outList?: IEntity[]): IEntity[] {
        outList = outList || [];
        outList.length = 0;
        for (let current = this._entityList.first; current != null; current = current.next) {
            outList.push(current.value);
        }
        return outList;
    }

    /**
     * 往实体组增加实体。
     * @param entity 实体。
    */
    addEntity(entity: IEntity): void {
        if (!entity) {
            throw new FlFrameworkException(`Entity is invalid.`);
        }
        const node = this._entityList.addLast(entity);
        this._entityNodeByIdMap.set(entity.id, node);
    }

    /**
     * 从实体组移除实体。
     * @param entity 实体。
    */
    removeEntity(entity: IEntity): void {
        if (this._cachedNode && this._cachedNode.value === entity) {
            this._cachedNode = this._cachedNode.next;
        }
        const indexedNode = this._entityNodeByIdMap.get(entity.id);
        if (indexedNode && indexedNode.value === entity) {
            this._entityNodeByIdMap.delete(entity.id);
            this._entityList.remove(indexedNode);
            return;
        }
        if (!this._entityList.remove(entity)) {
            throw new FlFrameworkException(`Entity group ${this._name} not exists specified entity ${entity.id} ${entity.entityAssetName}.`);
        }
    }

    /**
     * 注册实体实例对象。
     * @param obj 实体实例对象。
     * @param spawned 实体实例对象是否已被获取。
    */
    registerEntityInstanceObject(obj: EntityInstanceObject, spawned: boolean) {
        this._instancePool.register(obj, spawned);
    }

    /**
     * 获取实体实例对象。
     * @param name 实体实例对象名称。
     * @returns 实体实例对象。
    */
    spawnEntityInstanceObject(name: string) {
        return this._instancePool.spawn(name);
    }

    unspawnEntity(entity: IEntity) {
        this._instancePool.unspawn(entity.handle);
    }

    releaseEntityInstanceObject(entityInstance: Object): void {
        if (!entityInstance) {
            throw new FlFrameworkException("entityInstance is null");
        }
        this._instancePool.unspawn(entityInstance);
        this._instancePool.releaseObject(entityInstance);
    }

    setEntityInstanceLocked(entityInstance: Object, locked: boolean): void {
        if (!entityInstance) {
            throw new FlFrameworkException("entityInstance is null");
        }
        this._instancePool.setLocked(entityInstance, locked);
    }
    setEntityInstancePriority(entityInstance: Object, priority: number): void {
        if (!entityInstance) {
            throw new FlFrameworkException("entityInstance is null");
        }
        this._instancePool.setPriority(entityInstance, priority);
    }
}
