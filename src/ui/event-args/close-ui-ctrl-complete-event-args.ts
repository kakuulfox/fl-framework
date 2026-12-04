import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { IUIGroup } from "../i-ui-group";

export class CloseUICtrlCompleteEventArgs extends FlFrameworkEventArgs {
    private _serialId: number = 0;
    private _uiCtrlAssetName: string = null!;
    private _uiGroup: IUIGroup = null!;
    private _userData: Object | null = null;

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

    public get userData(): Object | null {
        return this._userData;
    }

    /**
     * 创建事件参数。
     * @param serialId 界面序列编号。
     * @param uiCtrlAssetName 界面资源名称。
     * @param uiGroup 界面所属的界面组。
     * @param userData 用户自定义数据。
     * @returns 事件参数。
     */
    static create(serialId: number, uiCtrlAssetName: string, uiGroup: IUIGroup, userData?: Object | null): CloseUICtrlCompleteEventArgs {
        const args = ReferencePool.acquire(CloseUICtrlCompleteEventArgs);
        args._serialId = serialId;
        args._uiCtrlAssetName = uiCtrlAssetName;
        args._uiGroup = uiGroup;
        args._userData = userData ?? null;
        return args;
    }

    override clear(): void {
        this._serialId = 0;
        this._uiCtrlAssetName = null!;
        this._uiGroup = null!;
        this._userData = null;
    }
}
