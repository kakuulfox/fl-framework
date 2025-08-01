
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { ReferencePool } from "../base/index";
import { FLObjectBase } from "../object-pool/index";
import { IEntityHelper } from "./interface/i-entity-helper";

/*
 * @Author: Feeling
 * @Date: 2025-03-30 17:35:45
 * @LastEditTime: 2025-03-31 16:32:59
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\entity-instance-object.ts
 * @Description: 
 */
export class EntityInstanceObject extends FLObjectBase {

    private _entityAsset: Object;
    private _entityHelper: IEntityHelper;

    constructor() {
        super();
        this._entityAsset = null;
        this._entityHelper = null;
    }

    static create(name: string, entityAsset: Object, entityInstance: Object, entityHelper: IEntityHelper): EntityInstanceObject {
        if (!entityAsset) {
            throw new FlFrameworkException("EntityInstanceObject entityAsset is invalid.");
        }
        if (!entityHelper) {
            throw new FlFrameworkException("EntityInstanceObject entityHelper is invalid.");
        }
        let instanceObject = ReferencePool.acquire(EntityInstanceObject);
        instanceObject.init(entityInstance, name);
        instanceObject._entityAsset = entityAsset;
        instanceObject._entityHelper = entityHelper;
        return instanceObject;
    }

    override release(isShutdowns: boolean): void {
        this._entityHelper.releaseEntity(this._entityAsset, this.target);
    }

    override clear(): void {
        super.clear();
        this._entityAsset = null;
        this._entityHelper = null;
    }

}