import { _decorator, Component, Node } from "cc";
import { ui } from "../../../src/fl-framework-core";

const { ccclass } = _decorator;

/**
 * Cocos 默认 UI 控制器组件。
 */
@ccclass("CocosUICtrl")
export class CocosUICtrl extends Component implements ui.IUICtrl {
    private _uiid = 0;
    private _assetName = "";
    private _group: ui.IUIGroup = null;
    private _pauseCoveredUICtrl = false;
    private _depthInGroup = 0;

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

    /** 获取是否在被覆盖时暂停。 */
    get pauseCoverdUICtrl(): boolean {
        return this._pauseCoveredUICtrl;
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
    }

    /**
     * 显示 UI。
     * @param userData 用户数据。
     */
    onShow(userData?: Object): void {
        void userData;
        this.node.active = true;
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
        this.node.setSiblingIndex(uiGroupDepth + depthInGroup);
    }
}
