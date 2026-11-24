import { IReference } from "../base/reference-pool/i-reference";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { UIShowConfig } from "./ui-show-config";
import { UIGroup } from "./ui-group";

/*
 * @Author: Feeling
 * @Date: 2025-03-25 11:52:48
 * @LastEditTime: 2025-03-25 15:57:21
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\open-ui-ctrl-info.ts
 * @Description: 
 */
export class OpenUICtrlInfo implements IReference {

    private _uiid: number;
    private _sourceUIID: number;
    private _loadSerialId: number;
    private _uiGroup: UIGroup;
    private _pauseCoveredUICtrl: boolean;
    private _userData: Object;
    private _showConfig: UIShowConfig | null;

    constructor() {
        this.clear();
    }

    get UIID(): number {
        return this._uiid;
    }

    get sourceUIID(): number {
        return this._sourceUIID || this._uiid;
    }

    get loadSerialId(): number {
        return this._loadSerialId;
    }


    get uiGroup(): UIGroup {
        return this._uiGroup;
    }

    get pauseCoveredUICtrl(): boolean {
        return this._pauseCoveredUICtrl;
    }

    get userData(): Object {
        return this._userData;
    }

    get showConfig(): UIShowConfig | null {
        return this._showConfig;
    }

    static create(serialId: number, uiGroup: UIGroup, pauseCoveredUICtrl: boolean, userData: Object, showConfig?: UIShowConfig | null, sourceUIID?: number, loadSerialId = 0): OpenUICtrlInfo {
        let openUICtrlInfo = ReferencePool.acquire(OpenUICtrlInfo);
        openUICtrlInfo._uiid = serialId;
        openUICtrlInfo._sourceUIID = sourceUIID ?? serialId;
        openUICtrlInfo._loadSerialId = loadSerialId;
        openUICtrlInfo._uiGroup = uiGroup;
        openUICtrlInfo._pauseCoveredUICtrl = pauseCoveredUICtrl;
        openUICtrlInfo._userData = userData;
        openUICtrlInfo._showConfig = showConfig ?? null;
        return openUICtrlInfo;
    }

    clear(): void {
        this._uiid = 0;
        this._sourceUIID = 0;
        this._loadSerialId = 0;
        this._uiGroup = null;
        this._pauseCoveredUICtrl = false;
        this._userData = null;
        this._showConfig = null;
    }


}
