import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/reference-pool/reference-pool";

export class OpenUICtrlDependencyAssetEventArgs extends FlFrameworkEventArgs {
    private _serialId: number = 0;
    private _uiCtrlAssetName: string = null!;
    private _uiGroupName: string = null!;
    private _pauseCoverdUiCtrl: boolean = false;
    private _dependencyAssetName: string = null!;
    private _loadedCount: number = 0;
    private _totalCount: number = 0;
    private _userData: Object | null = null;

    constructor() {
        super();
        this.clear();
    }

    /**
     * 获取序列ID。
     * @returns 返回序列ID。
     */
    public get serialId(): number {
        return this._serialId;
    }

    /**
     * 获取UI控件资源名称。
     * @returns 返回UI控件资源名称。
     */
    public get uiCtrlAssetName(): string {
        return this._uiCtrlAssetName;
    }

    /**
     * 获取UI组名称。
     * @returns 返回UI组名称。
     */
    public get uiGroupName(): string {
        return this._uiGroupName;
    }

    /**
     * 获取是否暂停覆盖的UI控件。
     * @returns 返回是否暂停覆盖的UI控件。
     */
    public get pauseCoverdUiCtrl(): boolean {
        return this._pauseCoverdUiCtrl;
    }

    /**
     * 获取依赖资源名称。
     * @returns 返回依赖资源名称。
     */
    public get dependencyAssetName(): string {
        return this._dependencyAssetName;
    }

    /**
     * 获取已加载的资源数量。
     * @returns 返回已加载的资源数量。
     */
    public get loadedCount(): number {
        return this._loadedCount;
    }

    /**
     * 获取总资源数量。
     * @returns 返回总资源数量。
     */
    public get totalCount(): number {
        return this._totalCount;
    }

    /**
     * 获取用户自定义数据。
     * @returns 返回用户自定义数据。
     */
    public get userData(): Object | null {
        return this._userData;
    }

    /**
     * 创建打开界面时加载依赖资源事件。
     * @param serialId 序列ID。
     * @param uiCtrlAssetName UI控件资源名称。
     * @param uiGroupName UI组名称。
     * @param pauseCoverdUiCtrl 是否暂停覆盖的UI控件。
     * @param dependencyAssetName 依赖资源名称。
     * @param loadedCount 已加载的资源数量。
     * @param totalCount 总资源数量。
     * @param userData 用户自定义数据。
     * @returns 返回一个初始化后的 `OpenUICtrlDependencyAssetEventArgs` 实例。
     */
    static create(serialId: number, uiCtrlAssetName: string, uiGroupName: string, pauseCoverdUiCtrl: boolean, dependencyAssetName: string, loadedCount: number, totalCount: number, userData?: Object | null): OpenUICtrlDependencyAssetEventArgs {
        const evt = ReferencePool.acquire(OpenUICtrlDependencyAssetEventArgs);
        evt._serialId = serialId;
        evt._uiCtrlAssetName = uiCtrlAssetName;
        evt._uiGroupName = uiGroupName;
        evt._pauseCoverdUiCtrl = pauseCoverdUiCtrl;
        evt._dependencyAssetName = dependencyAssetName;
        evt._loadedCount = loadedCount;
        evt._totalCount = totalCount;
        evt._userData = userData ?? null;
        return evt;
    }

    override clear(): void {
        this._serialId = 0;
        this._uiCtrlAssetName = null!;
        this._uiGroupName = null!;
        this._pauseCoverdUiCtrl = false;
        this._dependencyAssetName = null!;
        this._loadedCount = 0;
        this._totalCount = 0;
        this._userData = null;
    }
}
