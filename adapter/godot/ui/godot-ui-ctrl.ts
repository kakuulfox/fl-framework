import * as fl from "../../../src/fl-framework-core";

/**
 * Godot UI 控制器底层句柄约定。
 */
export interface GodotUIHandle {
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
     * 设置宿主显示深度。
     * @param depth 最终显示深度值。
     */
    setDepth?(depth: number): void;
    /**
     * 销毁或释放宿主节点。
     */
    dispose?(): void;
}

/**
 * Godot 默认 UI 控制器实现。
 * 当项目未提供自定义 ctrlFactory 时，框架会回退到该实现。
 */
export class GodotUICtrl implements fl.ui.IUICtrl {
    private _uiid = 0;
    private _assetName = "";
    private _group: fl.ui.IUIGroup = null;
    private _pauseCoveredUICtrl = false;
    private _depthInGroup = 0;

    /**
     * 创建默认 Godot UI 控制器。
     * @param _handle 宿主侧 UI 句柄。
     */
    constructor(private readonly _handle: GodotUIHandle) {
    }

    get UIID(): number {
        return this._uiid;
    }

    get uiCtrlAssetName(): string {
        return this._assetName;
    }

    get uiHandler(): Object {
        return this._handle;
    }

    get uiGroup(): fl.ui.IUIGroup {
        return this._group;
    }

    get depthInGroup(): number {
        return this._depthInGroup;
    }

    get pauseCoverdUICtrl(): boolean {
        return this._pauseCoveredUICtrl;
    }

    onInit(UIID: number, uiCtrlAssetName: string, uiGroup: fl.ui.IUIGroup, pauseCoverdUiCtrl: boolean, isNewInstance: boolean, userData: Object): void {
        void isNewInstance;
        void userData;
        this._uiid = UIID;
        this._assetName = uiCtrlAssetName;
        this._group = uiGroup;
        this._pauseCoveredUICtrl = pauseCoverdUiCtrl;
        this._handle.setVisible?.(true);
    }

    onShow(userData?: Object): void {
        void userData;
        this._handle.setVisible?.(true);
    }

    onRecycle(): void {
        this._handle.reparent?.(null);
        this._handle.setVisible?.(false);
    }

    onClose(isShutdown: boolean, userData?: Object): void {
        void userData;
        this._handle.setVisible?.(false);
        if (isShutdown) {
            this._handle.reparent?.(null);
        }
    }

    onPause(): void {
    }

    onResume(): void {
    }

    onCover(): void {
    }

    onUncover(): void {
    }

    onActive(userData?: Object): void {
        void userData;
        this._handle.setVisible?.(true);
    }

    onUpdate(elapseSeconds: number, realElapseSec: number): void {
        void elapseSeconds;
        void realElapseSec;
    }

    onDepthChanged(uiGroupDepth: number, depthInGroup: number): void {
        this._depthInGroup = depthInGroup;
        this._handle.setDepth?.(uiGroupDepth + depthInGroup);
    }
}
