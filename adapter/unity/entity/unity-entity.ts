import * as fl from "../../../src/fl-framework-core";

/**
 * Unity 实体宿主句柄能力约定。
 */
export interface UnityEntityHandle {
    /**
     * 设置实体可见激活状态。
     * @param active 是否激活实体。
     */
    setActive?(active: boolean): void;
    /**
     * 将实体从当前父节点移除。
     */
    removeFromParent?(): void;
    /**
     * 设置实体父节点。
     * @param parent 新的父节点句柄；传入 `null` 表示挂到根节点。
     */
    setParent?(parent: Object | null): void;
}

export class UnityEntity implements fl.Entity.IEntity {
    private _entityId = 0;
    private _bundleName = "";
    private _entityAssetName = "";
    private _entityGroup: fl.Entity.IEntityGroup = null!;

    constructor(private readonly _handle: UnityEntityHandle) {
    }

    get id(): number {
        return this._entityId;
    }

    get bundleName(): string {
        return this._bundleName;
    }

    get entityAssetName(): string {
        return this._entityAssetName;
    }

    get handle(): Object {
        return this._handle;
    }

    get entityGroup(): fl.Entity.IEntityGroup {
        return this._entityGroup;
    }

    onInit(entityId: number, entityAssetName: string, entityGroup: fl.Entity.IEntityGroup, isNewInstance: boolean, userData: Object): void {
        void isNewInstance;
        this._entityId = entityId;
        this._entityAssetName = entityAssetName;
        this._entityGroup = entityGroup;
        this._bundleName = (userData as { bundleName?: string } | undefined)?.bundleName ?? "";
        this._handle.setActive?.(true);
    }

    onRecycle(): void {
        this._handle.removeFromParent?.();
        this._handle.setActive?.(false);
    }

    onShow(userData?: Object): void {
        void userData;
        this._handle.setActive?.(true);
    }

    onHide(isShutdown: boolean, userData: Object): void {
        void userData;
        this._handle.setActive?.(false);
        if (isShutdown) {
            this._handle.removeFromParent?.();
        }
    }

    onAttached(childEntity: fl.Entity.IEntity, userData: Object): void {
        void userData;
        (childEntity.handle as UnityEntityHandle).setParent?.(this._handle);
    }

    onDetached(childEntity: fl.Entity.IEntity, userData: Object): void {
        void userData;
        (childEntity.handle as UnityEntityHandle).removeFromParent?.();
    }

    onAttachTo(parentEntity: fl.Entity.IEntity, userData: Object): void {
        void userData;
        this._handle.setParent?.(parentEntity.handle);
    }

    onDetachFrom(parentEntity: fl.Entity.IEntity, userData: Object): void {
        void parentEntity;
        void userData;
        this._handle.removeFromParent?.();
    }

    onUpdate(elapseSeconds: number, realElapseSeconds: number): void {
        void elapseSeconds;
        void realElapseSeconds;
    }
}