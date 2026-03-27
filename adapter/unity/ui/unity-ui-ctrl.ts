import * as fl from "../../../src/fl-framework-core";

export interface UnityUIHandle {
    setActive?(active: boolean): void;
    removeFromParent?(): void;
    setParent?(parent: Object | null): void;
    setDepth?(depth: number): void;
}

export class UnityUICtrl implements fl.ui.IUICtrl {
    private _uiid = 0;
    private _assetName = "";
    private _group: fl.ui.IUIGroup = null;
    private _pauseCoveredUICtrl = false;
    private _depthInGroup = 0;

    constructor(private readonly _handle: UnityUIHandle) {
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
        this._handle.setActive?.(true);
    }

    onShow(userData?: Object): void {
        void userData;
        this._handle.setActive?.(true);
    }

    onRecycle(): void {
        this._handle.removeFromParent?.();
        this._handle.setActive?.(false);
    }

    onClose(isShutdown: boolean, userData?: Object): void {
        void userData;
        this._handle.setActive?.(false);
        if (isShutdown) {
            this._handle.removeFromParent?.();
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
        this._handle.setActive?.(true);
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

