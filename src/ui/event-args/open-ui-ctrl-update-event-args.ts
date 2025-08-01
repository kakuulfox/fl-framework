/*
 * @Author: Feeling
 * @Date: 2025-03-25 11:10:40
 * @LastEditTime: 2025-04-22 11:03:57
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\event-args\open-ui-ctrl-update-event-args.ts
 * @Description: 
*/

import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
export class OpenUICtrlUpdateEventArgs extends FlFrameworkEventArgs {
    private _serialId: number;
    private _uiCtrlAssetName: string;
    private _uiGroupName: string;
    private _pauseCoveredUICtrl: boolean;
    private _progress: number;
    private _userData: Object;

    constructor() {
        super();
        this.clear();
    }


    /**
     * 获取界面组序列号。
     * 
     * @returns 返回界面组序列号。
    **/
    public get serialId(): number {
        return this._serialId;
    }

    /**
     * 获取界面资源名称。
     * 
     * @returns 返回界面资源名称。
    **/
    public get uiCtrlAssetName(): string {
        return this._uiCtrlAssetName;
    }

    /**
     * 获取界面组名称。
     * 
     * @returns 返回界面组名称。
    **/
    public get uiGroupName(): string {
        return this._uiGroupName;
    }

    /**
     * 获取是否暂停被覆盖的界面。
     * 
     * @returns 返回是否暂停被覆盖的界面。
    **/
    public get pauseCoveredUICtrl(): boolean {
        return this._pauseCoveredUICtrl;
    }

    /**
     * 获取进度。
     * 
     * @returns 返回进度。
    **/
    public get progress(): number {
        return this._progress;
    }

    /**
     * 获取用户自定义数据。
     * 
     * @returns 返回用户自定义数据。
    **/
    public get userData(): Object {
        return this._userData;
    }


    /**
     * 创建事件参数。
     * 
     * @param serialId 界面组序列号。
     * @param uiCtrlAssetName 界面资源名称。
     * @param uiGroupName 界面组名称。
     * @param pauseCoveredUICtrl 是否暂停被覆盖的界面。
     * @param progress 进度。
     * @param userData 用户自定义数据。
     * @returns 返回事件参数。
    **/
    static create(serialId: number, uiCtrlAssetName: string, uiGroupName: string, pauseCoveredUICtrl: boolean, progress: number, userData?: Object): OpenUICtrlUpdateEventArgs {
        let eventArgs = ReferencePool.acquire(OpenUICtrlUpdateEventArgs);
        eventArgs._serialId = serialId;
        eventArgs._uiCtrlAssetName = uiCtrlAssetName;
        eventArgs._uiGroupName = uiGroupName;
        eventArgs._pauseCoveredUICtrl = pauseCoveredUICtrl;
        eventArgs._progress = progress;
        eventArgs._userData = userData;
        return eventArgs;
    }

    override clear(): void {
        this._serialId = 0;
        this._uiCtrlAssetName = null;
        this._uiGroupName = null;
        this._pauseCoveredUICtrl = false;
        this._progress = 0;
        this._userData = null;
    }
}