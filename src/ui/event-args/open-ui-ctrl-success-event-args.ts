import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { IUICtrl } from "../i-ui-ctrl";

/*
 * @Author: Feeling
 * @Date: 2025-03-25 10:38:38
 * @LastEditTime: 2025-03-25 10:41:14
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\event-args\open-ui-ctrl-success-event-args.ts
 * @Description: 打开界面成功事件。
 */
export class OpenUICtrlSuccessEventArgs extends FlFrameworkEventArgs {

    private _uiCtrl: IUICtrl;
    private _duration: number;
    private _userData: Object;

    constructor() {
        super();
        this.clear();
    }

    /**
     * 获取打开成功的界面。
    */
    public get uiCtrl(): IUICtrl {
        return this._uiCtrl;
    }

    /**
     * 获取打开界面耗时。
    */
    public get duration(): number {
        return this._duration;
    }

    /**
     * 获取用户自定义数据。
    */
    public get userData(): Object {
        return this._userData;
    }

    /**
     * 创建事件。
     * 
     * @param uiCtrl 要打开的界面。
     * @param duration 打开界面耗时。
     * @param userData 用户自定义数据。
     * @returns 返回事件。
    */
    static create(uiCtrl: IUICtrl, duration: number, userData?: Object): OpenUICtrlSuccessEventArgs {
        let eventArgs = ReferencePool.acquire(OpenUICtrlSuccessEventArgs);
        eventArgs._uiCtrl = uiCtrl;
        eventArgs._duration = duration;
        eventArgs._userData = userData;
        return eventArgs;
    }

    override clear(): void {
        this._uiCtrl = null;
        this._duration = 0;
        this._userData = null;
    }
}