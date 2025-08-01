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
export interface IUIModule {

    /**
     * 获取界面组数量。
    */
    get uiGroupCount(): number;

    /**
     * 获取或设置界面实例对象池自动释放可释放对象的间隔秒数。
    */
    get instanceAutoReleaseInterval(): number;
    set instanceAutoReleaseInterval(value: number);

    /**
     * 获取或设置界面组实例池容量。
    */
    get instanceCapacity(): number;
    set instanceCapacity(value: number);

    /**
     * 获取或设置界面实例对象池对象过期秒数。
    */
    get instanceExpireTime(): number;
    set instanceExpireTime(value: number);

    /**
     * 获取或设置界面实例对象池的优先级。
    */
    get instancePriority(): number;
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
     * 打开界面更新事件。
    */
    openUICtrlUpdate: FLEventHandlerType<OpenUICtrlUpdateEventArgs>;

    /**
     * 关闭界面完成事件
    */
    closeUICtrlComplete: FLEventHandlerType<CloseUICtrlCompleteEventArgs>;

    /**
     * 打开界面时加载依赖资源事件。
    */
    openUICtrlDependencyAsset: FLEventHandlerType<OpenUICtrlDependencyAssetEventArgs>;

    /**
     * 设置对象池管理器。
     * @param objectPoolManager 对象池管理器。
    */
    setObjectPoolModule(objectPoolManager: IObjectPoolModule): void;

    /**
     * 设置资源管理器。
     * @param flAssetManager 资源管理器。
    */
    setAssetModule(assetManager: IFLAssetModule): void;

    /**
     * 设置界面控制器辅助器。
     * @param uiCtrlHelper 界面控制器辅助器。
    */
    setUICtrlHelper(uiCtrlHelper: IUICtrlHelper): void;

    /**
     * 获取界面组。
     * @param uiGroupName 界面组名称。
     * @return {IUIGroup} 界面组。
    */
    getUIGroup(uiGroupName: string): IUIGroup;

    /**
     * 是否存在界面组。
     * @param uiGroupName 界面组名称。
     * @return {boolean} 界面组。
    */
    hasUIGroup(uiGroupName: string): boolean;

    /**
     * 增加界面组。
     * @param uiGroupName 界面组名称。
     * @param uiGroupHelper 界面组辅助器。
     * @param uiGroupDepth 界面组深度。
     * @return {boolean} 是否增加界面组成功。
    */
    addUIGroup(uiGroupName: string, uiGroupHelper: IUIGroupHelper, uiGroupDepth?: number): boolean;

    /**
     * 获取所有界面组。
     * @return {IUIGroup[]} 所有界面组。
    */
    getAllUIGroups(outList?: IUIGroup[]): IUIGroup[];


    /**
     * 是否存在界面。
     * @param uiCtrlAssetName 界面资源名称。
     * @param serialId 界面序列号。
     * @return {boolean} 是否存在界面。
    */
    hasUICtrl(uiCtrlAssetName: string): boolean;
    hasUICtrl(serialId: number): boolean;
    hasUICtrl(serialId: number | string): boolean;

    /**
     * 获取界面。
     * @param uiCtrlAssetName 界面资源名称。
     * @param serialId 界面序列号。
     * @return {IUICtrl} 界面。
    */
    getUICtrl(uiCtrlAssetName: string): IUICtrl;
    getUICtrl(serialId: number): IUICtrl;
    getUICtrl(serialId: number | string): IUICtrl;

    /**
     * 获取界面。
     * @param uiCtrlAssetName 界面资源名称。
     * @param outList 获取到的界面列表。
     * @return {IUICtrl[]} 界面。
    */
    getUICtrls(uiCtrlAssetName: string, outList?: IUICtrl[]): IUICtrl[];


    /**
     * 获取所有已加载的界面。
     * @param outList 获取到的界面列表。
     * @return {IUICtrl[]} 界面。
    */
    getAllLoadedUICtrls(outList?: IUICtrl[]): IUICtrl[];


    /**
     * 获取所有正在加载界面的序列编号。
     * @param outList 所有正在加载界面的序列编号。
     * @return {number[]} 所有正在加载界面的序列编号。
    */
    getAllLoadingUICtrlUIIDs(outList?: number[]): number[];


    /**
     * 是否正在加载界面。
     * @param uiCtrlAssetName 界面资源名称。
     * @param serialId 界面序列号。
     * @return {boolean} 是否正在加载界面。
    */
    isLoadingUICtrl(uiCtrlAssetName: string): boolean;
    isLoadingUICtrl(serialId: number): boolean;
    isLoadingUICtrl(serialId: number | string): boolean;


    /**
     * 是否有效界面。
     * @param uiCtrl 界面。
     * @return {boolean} 是否有效界面。
    */
    isValidUICtrl(uiCtrl: IUICtrl): boolean;


    /**
     * 打开界面。
     * @param UIID 界面编号
     * @param uiGroupName 界面组名称。
     * @param userData 用户自定义数据。
     * @param pauseCoveredUIForm 是否暂停被覆盖的界面。
     * @return {number} 界面序列号。
    */
    openUICtrl(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUIForm?: boolean): number;

    /**
     * 打开界面(同步)
     * @param UIID 
     * @param uiGroupName 
     * @param userData 
     * @param pauseCoveredUIForm 
    */
    openUICtrlAsync(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUIForm?: boolean): Promise<IUICtrl>;


    /**
     * 关闭界面。
     * @param uiCtrl 界面。
     * @param userData 用户自定义数据。
    */
    closeUICtrl(uiCtrl: IUICtrl, userData?: Object): void;

    /**
     * 关闭界面。
     * @param serialId 界面序列号。
     * @param userData 用户自定义数据。
    */
    closeUICtrl(serialId: number, userData?: Object): void;
    closeUICtrl(serialId: number | IUICtrl, userData?: Object): void;

    /**
     * 关闭所有已加载的界面。
     * @param userData 用户自定义数据。
    */
    closeAllLoadedUICtrls(userData?: Object): void;

    /**
     * 关闭所有已加载的界面。
     * @param userData 用户自定义数据。
    */
    closeAllLoadingUICtrls(): void;

    /**
     * 激活界面。
     * @param uiCtrl 界面。
     * @param userData 用户自定义数据。
    */
    activeUICtrl(uiCtrl: IUICtrl, userData?: Object): void;

    /**
     * 设置界面实例是否被锁定。
     * @param uiCtrlInstance 界面实例。
     * @param locked 是否被锁定。
    */
    setUICtrlInstanceLocked(uiCtrlInstance: Object, locked: boolean): void;

    /**
     * 设置界面实例的优先级。
     * @param uiCtrlInstance 界面实例。
     * @param priority 优先级。
    */
    setUICtrlInstancePriority(uiCtrlInstance: Object, priority: number): void;
}