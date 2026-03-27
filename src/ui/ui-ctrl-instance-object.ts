/*
 * @Author: Feeling
 * @Date: 2025-03-25 16:01:23
 * @LastEditTime: 2025-03-25 16:37:10
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\ui-ctrl-instance-object.ts
 * @Description: 
*/

import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { FLObjectBase } from "../object-pool/fl-object-base";

import { IUICtrlHelper } from "./i-ui-ctrl-helper";

export class UICtrlInstanceObject extends FLObjectBase {

    /**对应游戏引擎资源数据，例如cocos引擎中是cc.Asset */
    private _uiCtrlAsset: Object;
    private _uiCtrlHelper: IUICtrlHelper;

    constructor() {
        super();
        this._uiCtrlAsset = null;
        this._uiCtrlHelper = null;
    }

    static create(name: string, uiCtrlAsset: Object, uiCtrlInstance: Object, uiCtrlHelper: IUICtrlHelper): UICtrlInstanceObject {
        if (!uiCtrlAsset) {
            throw new FlFrameworkException("UICtrlInstanceObject uiCtrlAsset is invalid.");
        }
        if (!uiCtrlHelper) {
            throw new FlFrameworkException("UICtrlInstanceObject uiCtrlHelper is invalid.");
        }
        const uiCtrlInstanceObject = ReferencePool.acquire(UICtrlInstanceObject);
        uiCtrlInstanceObject.init(uiCtrlInstance, name);
        uiCtrlInstanceObject._uiCtrlAsset = uiCtrlAsset;
        uiCtrlInstanceObject._uiCtrlHelper = uiCtrlHelper;
        return uiCtrlInstanceObject;
    }

    override clear(): void {
        super.clear();
        this._uiCtrlAsset = null;
        this._uiCtrlHelper = null;
    }

    override release(isShutdowns: boolean): void {
        this._uiCtrlHelper?.releaseUICtrl(this._uiCtrlAsset, this.target);
    }

}
