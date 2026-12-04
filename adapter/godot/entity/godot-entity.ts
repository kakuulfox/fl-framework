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
     * 设置宿主节点位置。
     * @param position Godot Vector2、Vector3 或项目侧兼容的位置对象。
     */
    setPosition?(position: Object): void;
    /**
     * 设置宿主节点旋转。
     * @param rotation Godot 旋转数值或项目侧兼容的旋转对象。
     */
    setRotation?(rotation: number | Object): void;
    /**
     * 设置宿主节点缩放。
     * @param scale Godot Vector2、Vector3 或项目侧兼容的缩放对象。
     */
    setScale?(scale: Object): void;
    /**
     * 设置宿主节点整体变换。
     * @param transform Godot Transform 或项目侧兼容的变换对象。
     */
    setTransform?(transform: Object): void;
    /**
     * 设置宿主节点渲染层级。
     * @param zIndex Godot CanvasItem z_index 值。
     */
    setZIndex?(zIndex: number): void;
    /**
     * 设置宿主节点调制颜色。
     * @param modulate Godot Color 或项目侧兼容的颜色对象。
     */
    setModulate?(modulate: Object): void;
    /**
     * 播放宿主节点或子节点 AnimationPlayer 动画。
     * @param animationName 动画名称。
     * @param options 动画播放选项。
     */
    playAnimation?(animationName: string, options?: Object): void;
    /**
     * 停止宿主节点或子节点 AnimationPlayer 动画。
     * @param animationName 动画名称；默认实现可忽略。
     */
    stopAnimation?(animationName?: string): void;
    /**
     * 播放项目侧约定的 Tween。
     * @param tweenName Tween 名称。
     * @param state Tween 初始状态或参数。
     */
    playTween?(tweenName: string, state?: Object): void;
    /**
     * 向宿主节点发送表现提示。
     * @param cueName 提示名称。
     * @param payload 提示参数。
     */
    emitCue?(cueName: string, payload?: Object): void;
    /**
     * 批量同步宿主节点状态。
     * @param state 需要同步到宿主节点的状态对象。
     */
    applyState?(state: Object): void;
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
    private _entityGroup: fl.Entity.IEntityGroup = null!;

    /**
     * 创建默认 Godot 实体。
     * @param _handle 宿主实体句柄。
     * @param initialBundleName 初始资源包名称。
     */
    constructor(private readonly _handle: GodotEntityHandle, initialBundleName = "") {
        this._bundleName = initialBundleName || "";
    }

    /**
     * 注入运行时创建上下文中的逻辑包名。
     * @param bundleName 逻辑包名。
     */
    setRuntimeBundleName(bundleName?: string | null): void {
        if (bundleName) {
            this._bundleName = bundleName;
        }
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
        const userBundle = (userData as { bundleName?: string } | undefined)?.bundleName;
        if (userBundle) {
            this._bundleName = userBundle;
        }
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
