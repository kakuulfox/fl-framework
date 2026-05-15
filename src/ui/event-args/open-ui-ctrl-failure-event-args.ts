import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/reference-pool/reference-pool";

/*
 * @Author: Feeling
 * @Date: 2025-03-25 10:42:37
 * @LastEditTime: 2025-03-29 17:02:22
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\event-args\open-ui-ctrl-failure-event-args.ts
 * @Description: 
 */
export class OpenUICtrlFailureEventArgs extends FlFrameworkEventArgs {

    private _serialId: number;
    private _uiCtrlAssetName: string;
    private _uiGroupName: string;
    private _pauseCoveredUICtrl: boolean;
    private _errorMsg: string;
    private _userData: Object;

    constructor() {
        super();
        this.clear();
    }

    override clear(): void {
        this._serialId = 0;
        this._uiCtrlAssetName = "";
        this._uiGroupName = "";
        this._pauseCoveredUICtrl = false;
        this._errorMsg = "";
        this._userData = null;
    }

    public get serialId(): number {
        return this._serialId;
    }

    public get uiCtrlAssetName(): string {
        return this._uiCtrlAssetName;
    }

    public get uiGroupName(): string {
        return this._uiGroupName;
    }

    public get pauseCoveredUICtrl(): boolean {
        return this._pauseCoveredUICtrl;
    }

    public get errorMsg(): string {
        return this._errorMsg;
    }

    public get userData(): Object {
        return this._userData;
    }

    /**
     * 创建事件。
     * 
     * @param serialId 界面序列ID。
     * @param uiCtrlAssetName 界面资源名称。
     * @param uiGroupName 界面组名称。
     * @param pauseCoveredUICtrl 是否暂停被覆盖的界面。
     * @param errorMsg 错误信息。
     * @param userData 用户自定义数据。
     * @returns 返回事件。
     * 
    **/
    static create(serialId: number, uiCtrlAssetName: string, uiGroupName: string, pauseCoveredUICtrl: boolean, errorMsg: string, userData?: Object): OpenUICtrlFailureEventArgs {
        let eventArgs = ReferencePool.acquire(OpenUICtrlFailureEventArgs);
        eventArgs._serialId = serialId;
        eventArgs._uiCtrlAssetName = uiCtrlAssetName;
        eventArgs._uiGroupName = uiGroupName;
        eventArgs._pauseCoveredUICtrl = pauseCoveredUICtrl;
        eventArgs._errorMsg = errorMsg;
        eventArgs._userData = userData;
        return eventArgs;
    }

}
