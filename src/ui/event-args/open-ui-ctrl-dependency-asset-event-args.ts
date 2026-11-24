import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { ReferencePool } from "../../base/reference-pool/reference-pool";

/*
 * @Author: Feeling
 * @Date: 2025-03-25 10:26:03
 * @LastEditTime: 2025-03-25 10:38:52
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\event-args\open-ui-ctrl-dependency-asset-event-args.ts
 * @Description: 
 */
export class OpenUICtrlDependencyAssetEventArgs extends FlFrameworkEventArgs {
    private _serialId: number;
    private _uiCtrlAssetName: string;
    private _uiGroupName: string;
    private _pauseCoverdUiCtrl: boolean;
    private _dependencyAssetName: string;
    private _loadedCount: number;
    private _totalCount: number;
    private _userData: Object;

    constructor() {
        super();
        this.clear();
    }

    /**
     * 获取序列ID。
     * 
     * @returns 返回序列ID。
    */
    public get serialId(): number {
        return this._serialId;
    }

    /**
     * 获取UI控件资源名称。
     * 
     * @returns 返回UI控件资源名称。
    */
    public get uiCtrlAssetName(): string {
        return this._uiCtrlAssetName;
    }

    /**
     * 获取UI组名称。
     * 
     * @returns 返回UI组名称。
    */
    public get uiGroupName(): string {
        return this._uiGroupName;
    }

    /**
     * 获取是否暂停覆盖的UI控件。
     * 
     * @returns 返回是否暂停覆盖的UI控件。
    */
    public get pauseCoverdUiCtrl(): boolean {
        return this._pauseCoverdUiCtrl;
    }

    /**
     * 获取依赖资源名称。
     * 
     * @returns 返回依赖资源名称。
    */
    public get dependencyAssetName(): string {
        return this._dependencyAssetName;
    }

    /**
     * 获取已加载的资源数量。
     * 
     * @returns 返回已加载的资源数量。
    */
    public get loadedCount(): number {
        return this._loadedCount;
    }

    /**
     * 获取总资源数量。
     * 
     * @returns 返回总资源数量。
    */
    public get totalCount(): number {
        return this._totalCount;
    }

    /**
     * 获取用户自定义数据。
     * 
     * @returns 返回用户自定义数据。
    */
    public get userData(): Object {
        return this._userData;
    }

    /**
     * 创建打开界面时加载依赖资源事件。
     * 
     * @param serialId - 序列ID，用于标识事件的唯一性。
     * @param uiCtrlAssetName - UI控件资源名称，表示与事件相关的UI控件资源。
     * @param uiGroupName - UI组名称，表示UI控件所属的组。
     * @param pauseCoverdUiCtrl - 是否暂停覆盖的UI控件，控制UI控件的显示行为。
     * @param dependencyAssetName - 依赖资源名称，表示UI控件所依赖的资源。
     * @param loadedCount - 已加载的资源数量，用于跟踪资源加载进度。
     * @param totalCount - 总资源数量，表示需要加载的资源总数。
     * @param userData - 用户自定义数据，可选参数，用于传递额外的用户信息。
     * 
     * @returns 返回一个初始化后的 `OpenUICtrlDependencyAssetEventArgs` 实例。
    */
    static create(serialId: number, uiCtrlAssetName: string, uiGroupName: string, pauseCoverdUiCtrl: boolean, dependencyAssetName: string, loadedCount: number, totalCount: number, userData?: Object): OpenUICtrlDependencyAssetEventArgs {
        let evt = ReferencePool.acquire(OpenUICtrlDependencyAssetEventArgs);
        evt._serialId = serialId;
        evt._uiCtrlAssetName = uiCtrlAssetName;
        evt._uiGroupName = uiGroupName;
        evt._pauseCoverdUiCtrl = pauseCoverdUiCtrl;
        evt._dependencyAssetName = dependencyAssetName;
        evt._loadedCount = loadedCount;
        evt._totalCount = totalCount;
        evt._userData = userData;
        return evt;
    }

    override clear(): void {
        this._serialId = 0;
        this._uiCtrlAssetName = null;
        this._uiGroupName = null;
        this._pauseCoverdUiCtrl = false;
        this._dependencyAssetName = null;
        this._loadedCount = 0;
        this._totalCount = 0;
        this._userData = null;
    }
}