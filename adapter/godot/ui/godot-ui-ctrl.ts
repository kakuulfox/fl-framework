import * as fl from "../../../src/fl-framework-core";

export interface GodotUIHandle {
    setVisible?(visible: boolean): void;
    reparent?(parent: Object | null): void;
    setDepth?(depth: number): void;
}

export class GodotUICtrl implements fl.ui.IUICtrl {
    private _uiid = 0;
    private _assetName = "";
    private _group: fl.ui.IUIGroup = null;
    private _pauseCoveredUICtrl = false;
    private _depthInGroup = 0;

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

