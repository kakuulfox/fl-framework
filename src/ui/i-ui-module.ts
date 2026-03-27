import { IFLAssetModule } from "../asset/i-fl-asset-module";
import { FLEventHandler, FLEventHandlerType } from "../base/data-struct/type";
import { IObjectPoolModule } from "../object-pool/i-object-pool-module";
import { CloseUICtrlCompleteEventArgs } from "./event-args/close-ui-ctrl-complete-event-args";
import { OpenUICtrlFailureEventArgs } from "./event-args/open-ui-ctrl-failure-event-args";
import { OpenUICtrlSuccessEventArgs } from "./event-args/open-ui-ctrl-success-event-args";
import { OpenUICtrlUpdateEventArgs } from "./event-args/open-ui-ctrl-update-event-args";
import { IUICtrl } from "./i-ui-ctrl";
import { IUICtrlHelper } from "./i-ui-ctrl-helper";
import { IUIGroup } from "./i-ui-group";
import { IUIGroupHelper } from "./i-ui-group-helper";
import { OpenUICtrlDependencyAssetEventArgs } from "./index";

/*
 * @Author: Feeling
 * @Date: 2025-03-25 11:15:56
 * @LastEditTime: 2025-03-27 09:41:51
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\i-ui-manager.ts
 * @Description:
 */

/**
 * 界面模块接口。
 */
export interface IUIModule {
    /**
     * 当前界面分组数量。
     * @returns 已创建的界面分组数量。
     */
    get uiGroupCount(): number;

    /**
     * 界面实例自动释放间隔。
     * @returns 自动释放间隔秒数。
     */
    get instanceAutoReleaseInterval(): number;

    /**
     * 设置界面实例自动释放间隔。
     * @param value 自动释放间隔秒数。
     */
    set instanceAutoReleaseInterval(value: number);

    /**
     * 界面实例池容量。
     * @returns 实例池容量。
     */
    get instanceCapacity(): number;

    /**
     * 设置界面实例池容量。
     * @param value 实例池容量。
     */
    set instanceCapacity(value: number);

    /**
     * 界面实例过期时间。
     * @returns 实例过期秒数。
     */
    get instanceExpireTime(): number;

    /**
     * 设置界面实例过期时间。
     * @param value 实例过期秒数。
     */
    set instanceExpireTime(value: number);

    /**
     * 界面实例优先级。
     * @returns 实例优先级。
     */
    get instancePriority(): number;

    /**
     * 设置界面实例优先级。
     * @param value 实例优先级。
     */
    set instancePriority(value: number);

    /**
     * 打开界面成功事件。
     */
    openUICtrlSuccess: FLEventHandlerType<OpenUICtrlSuccessEventArgs>;

    /**
     * 打开界面失败事件。
     */
    openUICtrlFail: FLEventHandlerType<OpenUICtrlFailureEventArgs>;

    /**
     * 打开界面进度更新事件。
     */
    openUICtrlUpdate: FLEventHandlerType<OpenUICtrlUpdateEventArgs>;

    /**
     * 关闭界面完成事件。
     */
    closeUICtrlComplete: FLEventHandlerType<CloseUICtrlCompleteEventArgs>;

    /**
     * 打开界面时依赖资源加载事件。
     */
    openUICtrlDependencyAsset: FLEventHandlerType<OpenUICtrlDependencyAssetEventArgs>;

    /**
     * 设置对象池模块。
     * @param objectPoolManager 对象池模块实例。
     */
    setObjectPoolModule(objectPoolManager: IObjectPoolModule): void;

    /**
     * 设置资源模块。
     * @param assetManager 资源模块实例。
     */
    setAssetModule(assetManager: IFLAssetModule): void;

    /**
     * 设置界面控制器辅助器。
     * @param uiCtrlHelper 界面控制器辅助器实例。
     */
    setUICtrlHelper(uiCtrlHelper: IUICtrlHelper): void;

    /**
     * 获取指定界面分组。
     * @param uiGroupName 界面分组名称。
     * @returns 界面分组实例。
     */
    getUIGroup(uiGroupName: string): IUIGroup;

    /**
     * 检查界面分组是否存在。
     * @param uiGroupName 界面分组名称。
     * @returns 是否存在对应分组。
     */
    hasUIGroup(uiGroupName: string): boolean;

    /**
     * 创建界面分组。
     * @param uiGroupName 界面分组名称。
     * @param uiGroupHelper 界面分组辅助器实例。
     * @param uiGroupDepth 分组深度。
     * @returns 是否创建成功。
     */
    addUIGroup(uiGroupName: string, uiGroupHelper: IUIGroupHelper, uiGroupDepth?: number): boolean;

    /**
     * 获取全部界面分组。
     * @param outList 输出列表，传入后会复用该列表。
     * @returns 界面分组列表。
     */
    getAllUIGroups(outList?: IUIGroup[]): IUIGroup[];

    /**
     * 按资源名检查界面是否存在。
     * @param uiCtrlAssetName 界面资源名称。
     * @returns 是否存在对应界面。
     */
    hasUICtrl(uiCtrlAssetName: string): boolean;

    /**
     * 按序列号检查界面是否存在。
     * @param serialId 序列编号。
     * @returns 是否存在对应界面。
     */
    hasUICtrl(serialId: number): boolean;

    /**
     * 按资源名或序列号检查界面是否存在。
     * @param serialId 序列编号或界面资源名称。
     * @returns 是否存在对应界面。
     */
    hasUICtrl(serialId: number | string): boolean;

    /**
     * 按资源名获取界面。
     * @param uiCtrlAssetName 界面资源名称。
     * @returns 界面控制器实例。
     */
    getUICtrl(uiCtrlAssetName: string): IUICtrl;

    /**
     * 按序列号获取界面。
     * @param serialId 序列编号。
     * @returns 界面控制器实例。
     */
    getUICtrl(serialId: number): IUICtrl;

    /**
     * 按资源名或序列号获取界面。
     * @param serialId 序列编号或界面资源名称。
     * @returns 界面控制器实例。
     */
    getUICtrl(serialId: number | string): IUICtrl;

    /**
     * 获取指定资源名对应的全部界面。
     * @param uiCtrlAssetName 界面资源名称。
     * @param outList 输出列表，传入后会复用该列表。
     * @returns 界面控制器列表。
     */
    getUICtrls(uiCtrlAssetName: string, outList?: IUICtrl[]): IUICtrl[];

    /**
     * 获取全部已加载界面。
     * @param outList 输出列表，传入后会复用该列表。
     * @returns 已加载界面列表。
     */
    getAllLoadedUICtrls(outList?: IUICtrl[]): IUICtrl[];

    /**
     * 获取全部正在加载的界面序列号。
     * @param outList 输出列表，传入后会复用该列表。
     * @returns 正在加载的界面序列号列表。
     */
    getAllLoadingUICtrlUIIDs(outList?: number[]): number[];

    /**
     * 按资源名检查界面是否正在加载。
     * @param uiCtrlAssetName 界面资源名称。
     * @returns 是否正在加载。
     */
    isLoadingUICtrl(uiCtrlAssetName: string): boolean;

    /**
     * 按序列号检查界面是否正在加载。
     * @param serialId 序列编号。
     * @returns 是否正在加载。
     */
    isLoadingUICtrl(serialId: number): boolean;

    /**
     * 按资源名或序列号检查界面是否正在加载。
     * @param serialId 序列编号或界面资源名称。
     * @returns 是否正在加载。
     */
    isLoadingUICtrl(serialId: number | string): boolean;

    /**
     * 检查界面实例是否有效。
     * @param uiCtrl 界面控制器实例。
     * @returns 是否为有效界面。
     */
    isValidUICtrl(uiCtrl: IUICtrl): boolean;

    /**
     * 打开界面。
     * @param UIID 界面编号。
     * @param uiGroupName 界面分组名称。
     * @param userData 用户自定义数据。
     * @param pauseCoveredUIForm 是否暂停被覆盖界面。
     * @returns 新打开界面的序列号。
     */
    openUICtrl(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUIForm?: boolean): number;

    /**
     * 异步打开界面。
     * @param UIID 界面编号。
     * @param uiGroupName 界面分组名称。
     * @param userData 用户自定义数据。
     * @param pauseCoveredUIForm 是否暂停被覆盖界面。
     * @returns 界面控制器异步结果。
     */
    openUICtrlAsync(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUIForm?: boolean): Promise<IUICtrl>;

    /**
     * 关闭指定界面。
     * @param uiCtrl 界面控制器实例。
     * @param userData 用户自定义数据。
     */
    closeUICtrl(uiCtrl: IUICtrl, userData?: Object): void;

    /**
     * 按序列号关闭界面。
     * @param serialId 序列编号。
     * @param userData 用户自定义数据。
     */
    closeUICtrl(serialId: number, userData?: Object): void;

    /**
     * 按序列号或实例关闭界面。
     * @param serialId 序列编号或界面实例。
     * @param userData 用户自定义数据。
     */
    closeUICtrl(serialId: number | IUICtrl, userData?: Object): void;

    /**
     * 关闭全部已加载界面。
     * @param userData 用户自定义数据。
     */
    closeAllLoadedUICtrls(userData?: Object): void;

    /**
     * 关闭全部正在加载的界面。
     */
    closeAllLoadingUICtrls(): void;

    /**
     * 激活指定界面。
     * @param uiCtrl 界面控制器实例。
     * @param userData 用户自定义数据。
     */
    activeUICtrl(uiCtrl: IUICtrl, userData?: Object): void;

    /**
     * 设置界面实例锁定状态。
     * @param uiCtrlInstance 界面实例对象。
     * @param locked 是否锁定。
     */
    setUICtrlInstanceLocked(uiCtrlInstance: Object, locked: boolean): void;

    /**
     * 设置界面实例优先级。
     * @param uiCtrlInstance 界面实例对象。
     * @param priority 优先级。
     */
    setUICtrlInstancePriority(uiCtrlInstance: Object, priority: number): void;
}
