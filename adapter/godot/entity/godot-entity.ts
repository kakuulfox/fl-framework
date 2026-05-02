import * as fl from "../../../src/fl-framework-core";

/**
 * Godot 实体底层句柄约定。
 */
export interface GodotEntityHandle {
    /**
     * 设置宿主节点显隐。
     * @param visible 是否显示宿主节点。
     */
    setVisible?(visible: boolean): void;
    /**
     * 重设宿主父节点。
     * @param parent 新的父节点；传入 `null` 表示解除父子关系。
     */
    reparent?(parent: Object | null): void;
    /**
     * 销毁或释放宿主节点。
     */
    dispose?(): void;
}

/**
 * Godot 默认实体实现。
 * 当项目未提供自定义 entityFactory 时，框架会回退到该实现。
 */
export class GodotEntity implements fl.Entity.IEntity {
    private _entityId = 0;
    private _bundleName = "";
    private _entityAssetName = "";
    private _entityGroup: fl.Entity.IEntityGroup = null;

    /**
     * 创建默认 Godot 实体。
     * @param _handle 宿主实体句柄。
     */
    constructor(private readonly _handle: GodotEntityHandle) {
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
        this._handle.setVisible?.(true);
    }

    onRecycle(): void {
        this._handle.reparent?.(null);
        this._handle.setVisible?.(false);
    }

    onShow(userData?: Object): void {
        void userData;
        this._handle.setVisible?.(true);
    }

    onHide(isShutdown: boolean, userData: Object): void {
        void userData;
        this._handle.setVisible?.(false);
        if (isShutdown) {
            this._handle.reparent?.(null);
        }
    }

    onAttached(childEntity: fl.Entity.IEntity, userData: Object): void {
        void userData;
        (childEntity.handle as GodotEntityHandle).reparent?.(this._handle);
    }

    onDetached(childEntity: fl.Entity.IEntity, userData: Object): void {
        void userData;
        (childEntity.handle as GodotEntityHandle).reparent?.(null);
    }

    onAttachTo(parentEntity: fl.Entity.IEntity, userData: Object): void {
        void userData;
        this._handle.reparent?.(parentEntity.handle);
    }

    onDetachFrom(parentEntity: fl.Entity.IEntity, userData: Object): void {
        void parentEntity;
        void userData;
        this._handle.reparent?.(null);
    }

    onUpdate(elapseSeconds: number, realElapseSeconds: number): void {
        void elapseSeconds;
        void realElapseSeconds;
    }
}
