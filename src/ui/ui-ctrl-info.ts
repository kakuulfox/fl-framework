import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { IReference } from "../base/reference-pool/i-reference";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { IUICtrl } from "./i-ui-ctrl";

/*
 * @Author: Feeling
 * @Date: 2025-03-25 13:53:58
 * @LastEditTime: 2025-03-25 13:56:21
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\ui-ctrl-info.ts
 * @Description: 
 */
export class UICtrlInfo implements IReference {
    private _uiCtrl: IUICtrl;
    private _paused: boolean;
    private _covered: boolean;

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
        return uiCtrlInfo;
    }

    clear(): void {
        this._uiCtrl = null;
        this._paused = false;
        this._covered = false;
    }

}