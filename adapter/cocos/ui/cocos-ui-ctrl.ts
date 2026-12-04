import { _decorator, BlockInputEvents, Component, Node } from "cc";
import { ui } from "../../../src/fl-framework-core";

const { ccclass } = _decorator;

/**
 * Cocos 默认 UI 控制器组件。
 */
@ccclass("CocosUICtrl")
export class CocosUICtrl extends Component implements ui.IUICtrl {
    private _uiid = 0;
    private _assetName = "";
    private _group: ui.IUIGroup = null!;
    private _pauseCoveredUICtrl = false;
    private _depthInGroup = 0;
    private _createContext: ui.IUICtrlCreateContext | null = null;

    /** 获取 UI 编号。 */
    get UIID(): number {
        return this._uiid;
    }

    /** 获取 UI 资源名。 */
    get uiCtrlAssetName(): string {
        return this._assetName;
    }

    /** 获取底层 UI 句柄。 */
    get uiHandler(): Object {
        return this.node;
    }

    /** 获取所属 UI 分组。 */
    get uiGroup(): ui.IUIGroup {
        return this._group;
    }

    /** 获取组内深度。 */
    get depthInGroup(): number {
        return this._depthInGroup;
    }

    /** 获取是否在被覆盖时暂停（保留历史拼写兼容）。 */
    get pauseCoverdUICtrl(): boolean {
        return this._pauseCoveredUICtrl;
    }

    /** 获取是否在被覆盖时暂停。 */
    get pauseCoveredUICtrl(): boolean {
        return this._pauseCoveredUICtrl;
    }

    /**
     * 框架解析出的运行时创建上下文。
     */
    protected get createContext(): ui.IUICtrlCreateContext | null {
        return this._createContext;
    }

    /**
     * 提供给宿主侧集成使用的只读运行时创建上下文。
     */
    public get runtimeCreateContext(): ui.IUICtrlCreateContext | null {
        return this._createContext;
    }

    /**
     * 绑定运行时创建上下文，供需要协议数据的子类使用。
     * @param context 已解析的运行时创建上下文。
     */
    public setCreateContext(context?: ui.IUICtrlCreateContext): void {
        this._createContext = context ?? null;
    }

    /**
     * 初始化 UI 控制器。
     * @param UIID UI 编号。
     * @param uiCtrlAssetName UI 资源名。
     * @param uiGroup 所属 UI 分组。
     * @param pauseCoverdUiCtrl 是否在被覆盖时暂停。
     * @param isNewInstance 是否为新实例。
     * @param userData 用户数据。
     */
    onInit(UIID: number, uiCtrlAssetName: string, uiGroup: ui.IUIGroup, pauseCoverdUiCtrl: boolean, isNewInstance: boolean, userData: Object): void {
        void isNewInstance;
        void userData;
        this._uiid = UIID;
        this._assetName = uiCtrlAssetName;
        this._group = uiGroup;
        this._pauseCoveredUICtrl = pauseCoverdUiCtrl;
        this.node.active = true;
        this.applyInputConsumePolicy();
    }

    /**
     * 显示 UI。
     * @param userData 用户数据。
     */
    onShow(userData?: Object): void {
        void userData;
        this.node.active = true;
        this.applyInputConsumePolicy();
    }

    /**
     * 回收 UI。
     */
    onRecycle(): void {
        this.node.removeFromParent();
        this.node.active = false;
    }

    /**
     * 关闭 UI。
     * @param isShutdown 是否处于框架关闭流程。
     * @param userData 用户数据。
     */
    onClose(isShutdown: boolean, userData?: Object): void {
        void userData;
        this.node.active = false;
        if (isShutdown) {
            this.node.removeFromParent();
        }
    }

    /** 暂停 UI。 */
    onPause(): void {
    }

    /** 恢复 UI。 */
    onResume(): void {
    }

    /** 被覆盖时回调。 */
    onCover(): void {
    }

    /** 取消覆盖时回调。 */
    onUncover(): void {
    }

    /** 被跨组 modal 覆盖时回调。 */
    onCoveredByModal(reason?: unknown): void {
        void reason;
    }

    /** 跨组 modal 解除覆盖时回调。 */
    onUncoveredByModal(reason?: unknown): void {
        void reason;
    }

    /** 需要暂停重特效时回调。 */
    onSuspendHeavyEffects(): void {
    }

    /** 允许恢复重特效时回调。 */
    onResumeHeavyEffects(): void {
    }

    /** 进入 freeze 会话时回调。 */
    onFreezeStart(reason?: unknown): void {
        void reason;
    }

    /** 退出 freeze 会话时回调。 */
    onFreezeEnd(reason?: unknown): void {
        void reason;
    }

    /**
     * 激活 UI。
     * @param userData 用户数据。
     */
    onActive(userData?: Object): void {
        void userData;
        this.node.active = true;
    }

    /**
     * 更新 UI。
     * @param elapseSeconds 逻辑时间增量。
     * @param realElapseSec 真实时间增量。
     */
    onUpdate(elapseSeconds: number, realElapseSec: number): void {
        void elapseSeconds;
        void realElapseSec;
    }

    /**
     * 深度变化回调。
     * @param uiGroupDepth UI 组深度。
     * @param depthInGroup 组内深度。
     */
    onDepthChanged(uiGroupDepth: number, depthInGroup: number): void {
        this._depthInGroup = depthInGroup;
        const sortOrder = uiGroupDepth + depthInGroup;
        (this.node as unknown as { __flSortOrder?: number }).__flSortOrder = sortOrder;

        const parent = this.node.parent as unknown as { children?: Array<{ __flSortOrder?: number }> } | null;
        const siblings = parent?.children;
        if (Array.isArray(siblings) && siblings.length > 1) {
            let targetIndex = 0;
            let selfIndex = -1;
            for (let i = 0; i < siblings.length; i += 1) {
                const sibling = siblings[i];
                if (sibling === (this.node as unknown)) {
                    selfIndex = i;
                    continue;
                }
                const siblingOrder = sibling.__flSortOrder;
                if (typeof siblingOrder === "number" && siblingOrder <= sortOrder) {
                    targetIndex += 1;
                } else if (siblingOrder === undefined) {
                    targetIndex += 1;
                }
            }
            if (selfIndex !== targetIndex) {
                this.node.setSiblingIndex(targetIndex);
            }
            return;
        }

        this.node.setSiblingIndex(Math.max(0, depthInGroup - 1));
    }

    private applyInputConsumePolicy(): void {
        if (this._createContext?.runtimeFeatures?.consumeInput) {
            this.node.getComponent(BlockInputEvents) ?? this.node.addComponent(BlockInputEvents);
        }
    }
}
