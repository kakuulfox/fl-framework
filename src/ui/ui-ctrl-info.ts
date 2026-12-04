import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { IReference } from "../base/reference-pool/i-reference";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { IUICtrl } from "./i-ui-ctrl";

export class UICtrlInfo implements IReference {
    private _uiCtrl: IUICtrl = null!;
    private _paused: boolean = false;
    private _covered: boolean = false;
    /** @internal */
    public _lastGroupDepth: number = Number.NaN;
    /** @internal */
    public _lastDepthInGroup: number = -1;

    constructor() {
        this.clear();
    }

    get uiCtrl(): IUICtrl {
        return this._uiCtrl;
    }

    get paused(): boolean {
        return this._paused;
    }
    set paused(value: boolean) {
        this._paused = value;
    }

    get covered(): boolean {
        return this._covered;
    }
    set covered(value: boolean) {
        this._covered = value;
    }

    static create(uiCtrl: IUICtrl): UICtrlInfo {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI Ctrl is invalid.");
        }
        const uiCtrlInfo = ReferencePool.acquire(UICtrlInfo);
        uiCtrlInfo._uiCtrl = uiCtrl;
        uiCtrlInfo._paused = true;
        uiCtrlInfo._covered = true;
        uiCtrlInfo._lastGroupDepth = Number.NaN;
        uiCtrlInfo._lastDepthInGroup = -1;
        return uiCtrlInfo;
    }

    clear(): void {
        this._uiCtrl = null!;
        this._paused = false;
        this._covered = false;
        this._lastGroupDepth = Number.NaN;
        this._lastDepthInGroup = -1;
    }
}
