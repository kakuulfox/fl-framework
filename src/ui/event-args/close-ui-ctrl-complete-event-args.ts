import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { IUIGroup } from "../i-ui-group";

/*
 * @Author: Feeling
 * @Date: 2025-03-24 18:28:50
 * @LastEditTime: 2025-04-30 14:17:30
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\event-args\close-ui-ctrl-complete-event-args.ts
 * @Description: 
 */
export class CloseUICtrlCompleteEventArgs extends FlFrameworkEventArgs {

    private _serialId: number;
    private _uiCtrlAssetName: string;
    private _uiGroup: IUIGroup;
    private _userData: Object;


    private _uiBundleName: string;
    private _uiPrefabName: string;

    constructor() {
        super();
        this.clear();
    }

    public get serialId(): number {
        return this._serialId;
    }

    public get uiCtrlAssetName(): string {
        return this._uiCtrlAssetName;
    }

    public get uiGroup(): IUIGroup {
        return this._uiGroup;
    }

    public get userData(): Object {
        return this._userData;
    }

    /**
     * 创建事件参数。
     * @param serialId 界面序列编号。
     * @param uiCtrlAssetName 界面资源名称。
     * @param uiGroup 界面所属的界面组。
     * @param userData 用户自定义数据。
     * @return {CloseUICtrlCompleteEventArgs} 事件参数。
     */
    static create(serialId: number, uiCtrlAssetName: string, uiGroup: IUIGroup, userData?: Object): CloseUICtrlCompleteEventArgs {
        let args = ReferencePool.acquire(CloseUICtrlCompleteEventArgs);
        args._serialId = serialId;
        args._uiCtrlAssetName = uiCtrlAssetName;
        args._uiGroup = uiGroup;
        args._userData = userData;
        return args;
    }

    override clear(): void {
        this._serialId = 0;
        this._uiCtrlAssetName = null;
        this._uiGroup = null;
        this._userData = null;
    }



}