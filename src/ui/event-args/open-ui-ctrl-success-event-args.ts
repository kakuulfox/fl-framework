import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { IUICtrl } from "../i-ui-ctrl";

export class OpenUICtrlSuccessEventArgs extends FlFrameworkEventArgs {
    private _uiCtrl: IUICtrl = null!;
    private _duration: number = 0;
    private _userData: Object | null = null;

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
    public get userData(): Object | null {
        return this._userData;
    }

    /**
     * 创建事件。
     * @param uiCtrl 要打开的界面。
     * @param duration 打开界面耗时。
     * @param userData 用户自定义数据。
     * @returns 返回事件。
     */
    static create(uiCtrl: IUICtrl, duration: number, userData?: Object | null): OpenUICtrlSuccessEventArgs {
        const eventArgs = ReferencePool.acquire(OpenUICtrlSuccessEventArgs);
        eventArgs._uiCtrl = uiCtrl;
        eventArgs._duration = duration;
        eventArgs._userData = userData ?? null;
        return eventArgs;
    }

    override clear(): void {
        this._uiCtrl = null!;
        this._duration = 0;
        this._userData = null;
    }
}
