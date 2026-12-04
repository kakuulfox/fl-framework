import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { IReference, ReferencePool } from "../base/index";
import { EntityStatus } from "./entity-status";
import { IEntity } from "./interface/i-entity";

export class EntityInfo implements IReference {
    private _entity: IEntity = null!;
    private _status: EntityStatus = EntityStatus.Unknown;
    private _parentEntity: IEntity | null = null;
    private _childEntities: IEntity[] = [];

    constructor(entity?: IEntity) {
        this._entity = entity!;
        this._status = EntityStatus.Unknown;
        this._parentEntity = null;
        this._childEntities = [];
    }

    get entity(): IEntity {
        return this._entity;
    }

    get status(): EntityStatus {
        return this._status;
    }

    set status(value: EntityStatus) {
        this._status = value;
    }

    get parentEntity(): IEntity | null {
        return this._parentEntity;
    }

    set parentEntity(value: IEntity | null) {
        this._parentEntity = value;
    }

    get childEntityCount(): number {
        return this._childEntities.length;
    }

    static create(entity: IEntity): EntityInfo {
        if (!entity) {
            throw new FlFrameworkException("entity is null");
        }
        const entityInfo = ReferencePool.acquire(EntityInfo);
        entityInfo._entity = entity;
        entityInfo._status = EntityStatus.WillInit;
        return entityInfo;
    }

    clear(): void {
        this._entity = null!;
        this._status = EntityStatus.Unknown;
        this._parentEntity = null;
        this._childEntities.length = 0;
    }

    getChildEntity(): IEntity | null {
        if (this._childEntities.length > 0) {
            return this._childEntities[0];
        }
        return null;
    }

    getChildEntities(outList?: IEntity[]): IEntity[] {
        outList = outList || [];
        outList.length = 0;
        outList.push(...this._childEntities);
        return outList;
    }

    addChildEntity(childEntity: IEntity): void {
        if (!childEntity) {
            throw new FlFrameworkException("childEntity is null");
        }
        if (this._childEntities.indexOf(childEntity) >= 0) {
            throw new FlFrameworkException("childEntity is already added");
        }
        this._childEntities.push(childEntity);
    }

    removeChildEntity(childEntity: IEntity): void {
        if (!childEntity) {
            throw new FlFrameworkException("childEntity is null");
        }
        const index = this._childEntities.indexOf(childEntity);
        if (index >= 0) {
            this._childEntities.splice(index, 1);
        }
    }
}
