import { _decorator, Component, Node } from "cc";
import { Entity } from "../../../src/fl-framework-core";

const { ccclass } = _decorator;

/**
 * Cocos 默认实体组件。
 */
@ccclass("CocosEntity")
export class CocosEntity extends Component implements Entity.IEntity {
    private _entityId = 0;
    private _bundleName = "";
    private _entityAssetName = "";
    private _entityGroup: Entity.IEntityGroup = null!;

    /** 获取实体编号。 */
    get id(): number {
        return this._entityId;
    }

    /** 获取 bundle 名称。 */
    get bundleName(): string {
        return this._bundleName;
    }

    /** 获取实体资源名。 */
    get entityAssetName(): string {
        return this._entityAssetName;
    }

    /** 获取底层实体句柄。 */
    get handle(): Object {
        return this.node;
    }

    /** 获取所属实体分组。 */
    get entityGroup(): Entity.IEntityGroup {
        return this._entityGroup;
    }

    /**
     * 初始化实体。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名。
     * @param entityGroup 所属实体分组。
     * @param isNewInstance 是否为新实例。
     * @param userData 用户数据。
     */
    /**
     * 注入运行时创建上下文中的逻辑包名。
     * @param bundleName 逻辑包名。
     */
    setRuntimeBundleName(bundleName?: string | null): void {
        if (bundleName) {
            this._bundleName = bundleName;
        }
    }

    onInit(entityId: number, entityAssetName: string, entityGroup: Entity.IEntityGroup, isNewInstance: boolean, userData: Object): void {
        void isNewInstance;
        this._entityId = entityId;
        this._entityAssetName = entityAssetName;
        this._entityGroup = entityGroup;
        const userBundle = (userData as { bundleName?: string } | undefined)?.bundleName;
        if (userBundle) {
            this._bundleName = userBundle;
        }
        this.node.active = true;
    }

    /** 回收实体。 */
    onRecycle(): void {
        this.node.removeFromParent();
        this.node.active = false;
    }

    /**
     * 显示实体。
     * @param userData 用户数据。
     */
    onShow(userData?: Object): void {
        void userData;
        this.node.active = true;
    }

    /**
     * 隐藏实体。
     * @param isShutdown 是否处于框架关闭流程。
     * @param userData 用户数据。
     */
    onHide(isShutdown: boolean, userData: Object): void {
        void userData;
        this.node.active = false;
        if (isShutdown) {
            this.node.removeFromParent();
        }
    }

    /**
     * 子实体挂接到当前实体后回调。
     * @param childEntity 子实体。
     * @param userData 用户数据。
     */
    onAttached(childEntity: Entity.IEntity, userData: Object): void {
        void userData;
        const childNode = childEntity.handle as Node;
        childNode.setParent(this.node);
    }

    /**
     * 子实体从当前实体解绑后回调。
     * @param childEntity 子实体。
     * @param userData 用户数据。
     */
    onDetached(childEntity: Entity.IEntity, userData: Object): void {
        void userData;
        const childNode = childEntity.handle as Node;
        if (childNode.parent === this.node) {
            childNode.removeFromParent();
        }
    }

    /**
     * 当前实体挂到父实体后回调。
     * @param parentEntity 父实体。
     * @param userData 用户数据。
     */
    onAttachTo(parentEntity: Entity.IEntity, userData: Object): void {
        void userData;
        this.node.setParent(parentEntity.handle as Node);
    }

    /**
     * 当前实体从父实体解绑后回调。
     * @param parentEntity 父实体。
     * @param userData 用户数据。
     */
    onDetachFrom(parentEntity: Entity.IEntity, userData: Object): void {
        void userData;
        if (this.node.parent === (parentEntity.handle as Node)) {
            this.node.removeFromParent();
        }
    }

    /**
     * 更新实体。
     * @param elapseSeconds 逻辑时间增量。
     * @param realElapseSeconds 真实时间增量。
     */
    onUpdate(elapseSeconds: number, realElapseSeconds: number): void {
        void elapseSeconds;
        void realElapseSeconds;
    }
}
