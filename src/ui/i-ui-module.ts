import { IFLAssetModule } from "../asset/i-fl-asset-module";
import { FLEventHandlerType } from "../base/data-struct/type";
import { IObjectPoolModule } from "../object-pool/i-object-pool-module";
import { CloseUICtrlCompleteEventArgs } from "./event-args/close-ui-ctrl-complete-event-args";
import { OpenUICtrlFailureEventArgs } from "./event-args/open-ui-ctrl-failure-event-args";
import { OpenUICtrlSuccessEventArgs } from "./event-args/open-ui-ctrl-success-event-args";
import { OpenUICtrlUpdateEventArgs } from "./event-args/open-ui-ctrl-update-event-args";
import { IUICtrl } from "./i-ui-ctrl";
import { IUICtrlHelper } from "./i-ui-ctrl-helper";
import { IUIDiagnosticsSnapshot } from "./i-ui-diagnostics-snapshot";
import { IUIFreezeBackend } from "./i-ui-freeze-backend";
import { IUIGroup } from "./i-ui-group";
import { IUIGroupHelper } from "./i-ui-group-helper";
import { OpenUICtrlDependencyAssetEventArgs } from "./index";
import { UIClosePolicy, UILayerName, UIMaskPolicy, UIModalPolicy, UINavigationPolicy } from "./ui-show-config";

/**
 * 用户关闭入口来源。
 */
export type UIUserCloseTrigger = "mask" | "back" | "escape" | "button";

/**
 * 基于 layer 驱动的 UI 打开选项。
 */
export interface OpenUICtrlOptions {
    /**
     * 显式 UI 分组名。
     * 未传入时模块会尝试根据 `targetLayer` 与 `UIShowConfig.layer/uiKind` 推导。
     */
    uiGroupName?: string;

    /**
     * 透传给 UI 控制器的用户数据。
     */
    userData?: Object;

    /**
     * 覆盖默认的 pause-covered 策略。
     */
    pauseCoveredUICtrl?: boolean;

    /**
     * 用于推导分组的显式目标层级。
     */
    targetLayer?: UILayerName;

    /**
     * 本次打开的遮罩策略覆盖项。
     */
    maskPolicyOverride?: Partial<UIMaskPolicy>;

    /**
     * 本次打开的 modal 策略覆盖项。
     */
    modalPolicyOverride?: Partial<UIModalPolicy>;

    /**
     * 本次打开的关闭策略覆盖项。
     */
    closePolicyOverride?: Partial<UIClosePolicy>;

    /**
     * 本次打开的导航策略覆盖项。
     */
    navigationPolicyOverride?: Partial<UINavigationPolicy>;
}

/**
 * 界面模块接口。
 */
export interface IUIModule {
    /**
     * 获取当前界面组数量。
     * @returns 已创建的界面组数量。
     */
    get uiGroupCount(): number;

    /**
     * 获取界面实例对象池自动释放间隔。
     * @returns 自动释放间隔秒数。
     */
    get instanceAutoReleaseInterval(): number;

    /**
     * 设置界面实例对象池自动释放间隔。
     * @param value 自动释放间隔秒数。
     */
    set instanceAutoReleaseInterval(value: number);

    /**
     * 获取界面实例对象池容量。
     * @returns 对象池容量。
     */
    get instanceCapacity(): number;

    /**
     * 设置界面实例对象池容量。
     * @param value 对象池容量。
     */
    set instanceCapacity(value: number);

    /**
     * 获取界面实例对象池过期时间。
     * @returns 过期时间秒数。
     */
    get instanceExpireTime(): number;

    /**
     * 设置界面实例对象池过期时间。
     * @param value 过期时间秒数。
     */
    set instanceExpireTime(value: number);

    /**
     * 获取界面实例对象池优先级。
     * @returns 对象池优先级。
     */
    get instancePriority(): number;

    /**
     * 设置界面实例对象池优先级。
     * @param value 对象池优先级。
     */
    set instancePriority(value: number);

    /** 打开界面成功事件。 */
    openUICtrlSuccess: FLEventHandlerType<OpenUICtrlSuccessEventArgs>;

    /** 打开界面失败事件。 */
    openUICtrlFail: FLEventHandlerType<OpenUICtrlFailureEventArgs>;

    /** 打开界面进度更新事件。 */
    openUICtrlUpdate: FLEventHandlerType<OpenUICtrlUpdateEventArgs>;

    /** 关闭界面完成事件。 */
    closeUICtrlComplete: FLEventHandlerType<CloseUICtrlCompleteEventArgs>;

    /** 打开界面时的依赖资源加载事件。 */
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
     * 设置 UI freeze 后端。
     * 传入 `null` 表示禁用截图冻结后端，运行时应回退到常规 modal 行为。
     * @param backend freeze 后端实例。
     */
    setFreezeBackend(backend: IUIFreezeBackend | null): void;

    /**
     * 获取当前 UI freeze 后端。
     * @returns 当前已注入的 freeze 后端，未注入时返回 `null`。
     */
    getFreezeBackend(): IUIFreezeBackend | null;

    /**
     * 设置界面控制器辅助器。
     * @param uiCtrlHelper 界面控制器辅助器实例。
     */
    setUICtrlHelper(uiCtrlHelper: IUICtrlHelper): void;

    /**
     * 获取指定界面组。
     * @param uiGroupName 界面组名称。
     * @returns 界面组实例，不存在时返回 `null`。
     */
    getUIGroup(uiGroupName: string): IUIGroup | null;

    /**
     * 检查界面组是否存在。
     * @param uiGroupName 界面组名称。
     * @returns 是否存在对应界面组。
     */
    hasUIGroup(uiGroupName: string): boolean;

    /**
     * 新增界面组。
     * @param uiGroupName 界面组名称。
     * @param uiGroupHelper 界面组辅助器实例。
     * @param uiGroupDepth 界面组深度。
     * @returns 是否新增成功。
     */
    addUIGroup(uiGroupName: string, uiGroupHelper: IUIGroupHelper, uiGroupDepth?: number): boolean;

    /**
     * 获取全部界面组。
     * @param outList 可选输出列表，传入后会被复用。
     * @returns 界面组列表。
     */
    getAllUIGroups(outList?: IUIGroup[]): IUIGroup[];

    /**
     * 按资源名检查界面是否存在。
     * @param uiCtrlAssetName 界面资源名称。
     * @returns 是否存在对应界面。
     */
    hasUICtrl(uiCtrlAssetName: string): boolean;

    /**
     * 按编号检查界面是否存在。
     * @param serialId 界面编号。
     * @returns 是否存在对应界面。
     */
    hasUICtrl(serialId: number): boolean;

    /**
     * 按资源名或编号检查界面是否存在。
     * @param serialId 界面编号或资源名称。
     * @returns 是否存在对应界面。
     */
    hasUICtrl(serialId: number | string): boolean;

    /**
     * 按资源名获取界面实例。
     * @param uiCtrlAssetName 界面资源名称。
     * @returns 界面实例，不存在时返回 `null`。
     */
    getUICtrl(uiCtrlAssetName: string): IUICtrl | null;

    /**
     * 按编号获取界面实例。
     * @param serialId 界面编号。
     * @returns 界面实例，不存在时返回 `null`。
     */
    getUICtrl(serialId: number): IUICtrl | null;

    /**
     * 按资源名或编号获取界面实例。
     * @param serialId 界面编号或资源名称。
     * @returns 界面实例，不存在时返回 `null`。
     */
    getUICtrl(serialId: number | string): IUICtrl | null;

    /**
     * 获取指定资源名对应的全部界面实例。
     * @param uiCtrlAssetName 界面资源名称。
     * @param outList 可选输出列表，传入后会被复用。
     * @returns 界面实例列表。
     */
    getUICtrls(uiCtrlAssetName: string, outList?: IUICtrl[]): IUICtrl[];

    /**
     * 获取全部已加载界面。
     * @param outList 可选输出列表，传入后会被复用。
     * @returns 已加载界面列表。
     */
    getAllLoadedUICtrls(outList?: IUICtrl[]): IUICtrl[];

    /**
     * 获取全部正在加载的界面编号。
     * @param outList 可选输出列表，传入后会被复用。
     * @returns 正在加载的界面编号列表。
     */
    getAllLoadingUICtrlUIIDs(outList?: number[]): number[];

    /**
     * 导出当前 UI 模块诊断快照。
     * @returns UI 模块运行态诊断数据。
     */
    dumpDiagnosticsSnapshot(): IUIDiagnosticsSnapshot;

    /**
     * 查找当前最上层且响应指定用户关闭入口的 UI。
     * @param trigger 用户关闭入口。
     * @returns 命中的 UI；没有命中时返回 `null`。
     */
    findTopmostUserClosableUICtrl(trigger: UIUserCloseTrigger): IUICtrl | null;

    /**
     * 关闭当前最上层且响应指定用户关闭入口的 UI。
     * @param trigger 用户关闭入口。
     * @param userData 关闭时透传数据。
     * @returns 是否成功关闭。
     */
    closeTopmostUserClosableUICtrl(trigger: UIUserCloseTrigger, userData?: Object): boolean;

    /**
     * 以页面入栈语义打开 UI。
     * @param UIID 界面编号。
     * @param options 打开选项；模块会强制使用 Page 层和 Push 导航意图。
     * @returns 界面编号。
     */
    pushPage(UIID: number, options?: OpenUICtrlOptions): number;

    /**
     * 以页面入栈语义异步打开 UI。
     * @param UIID 界面编号。
     * @param options 打开选项；模块会强制使用 Page 层和 Push 导航意图。
     * @returns 打开的界面实例。
     */
    pushPageAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;

    /**
     * 替换当前栈顶页面。
     * @param UIID 界面编号。
     * @param options 打开选项；模块会强制使用 Page 层和 Replace 导航意图。
     * @returns 界面编号。
     */
    replacePage(UIID: number, options?: OpenUICtrlOptions): number;

    /**
     * 异步替换当前栈顶页面。
     * @param UIID 界面编号。
     * @param options 打开选项；模块会强制使用 Page 层和 Replace 导航意图。
     * @returns 打开的界面实例。
     */
    replacePageAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;

    /**
     * 关闭当前页面栈顶。
     * 根页面不会被此方法关闭。
     * @param userData 关闭时透传数据。
     * @returns 是否关闭了页面。
     */
    popPage(userData?: Object): boolean;

    /**
     * 回退到指定页面编号，关闭其上方所有页面。
     * @param UIID 目标页面编号。
     * @param userData 关闭时透传数据。
     * @returns 是否找到目标页面。
     */
    popToPage(UIID: number, userData?: Object): boolean;

    /**
     * 回退到指定路由，关闭其上方所有页面。
     * @param routeKey 目标页面路由键。
     * @param userData 关闭时透传数据。
     * @returns 是否找到目标路由。
     */
    popToRoute(routeKey: string, userData?: Object): boolean;

    /**
     * 重置页面栈，并打开新的根页面。
     * @param UIID 新根页面编号。
     * @param options 打开选项；模块会强制使用 Page 层和 Replace 导航意图。
     * @returns 界面编号。
     */
    resetPageStack(UIID: number, options?: OpenUICtrlOptions): number;

    /**
     * 异步重置页面栈，并打开新的根页面。
     * @param UIID 新根页面编号。
     * @param options 打开选项；模块会强制使用 Page 层和 Replace 导航意图。
     * @returns 打开的界面实例。
     */
    resetPageStackAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;

    /**
     * 按资源名检查界面是否正在加载。
     * @param uiCtrlAssetName 界面资源名称。
     * @returns 是否正在加载。
     */
    isLoadingUICtrl(uiCtrlAssetName: string): boolean;

    /**
     * 按编号检查界面是否正在加载。
     * @param serialId 界面编号。
     * @returns 是否正在加载。
     */
    isLoadingUICtrl(serialId: number): boolean;

    /**
     * 按资源名或编号检查界面是否正在加载。
     * @param serialId 界面编号或资源名称。
     * @returns 是否正在加载。
     */
    isLoadingUICtrl(serialId: number | string): boolean;

    /**
     * 检查界面实例是否仍然有效。
     * @param uiCtrl 界面实例。
     * @returns 是否有效。
     */
    isValidUICtrl(uiCtrl: IUICtrl): boolean;

    /**
     * 打开界面。
     * @param UIID 界面编号。
     * @param options 打开选项，可用于按 layer 推导分组。
     * @returns 界面编号。
     */
    openUICtrl(UIID: number, options?: OpenUICtrlOptions): number;

    /**
     * 打开界面。
     * @param UIID 界面编号。
     * @param uiGroupName 界面组名称。
     * @param userData 透传业务数据。
     * @param pauseCoveredUICtrl 是否暂停被覆盖界面。
     * @returns 界面编号。
     */
    openUICtrl(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUICtrl?: boolean): number;

    /**
     * 异步打开界面。
     * @param UIID 界面编号。
     * @param options 打开选项，可用于按 layer 推导分组。
     * @returns 界面实例。
     */
    openUICtrlAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;

    /**
     * 异步打开界面。
     * @param UIID 界面编号。
     * @param uiGroupName 界面组名称。
     * @param userData 透传业务数据。
     * @param pauseCoveredUICtrl 是否暂停被覆盖界面。
     * @returns 界面实例。
     */
    openUICtrlAsync(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUICtrl?: boolean): Promise<IUICtrl>;

    /**
     * 关闭指定界面。
     * @param uiCtrl 界面实例。
     * @param userData 透传业务数据。
     */
    closeUICtrl(uiCtrl: IUICtrl, userData?: Object): void;

    /**
     * 按编号关闭界面。
     * @param serialId 界面编号。
     * @param userData 透传业务数据。
     */
    closeUICtrl(serialId: number, userData?: Object): void;

    /**
     * 按编号或实例关闭界面。
     * @param serialId 界面编号或实例。
     * @param userData 透传业务数据。
     */
    closeUICtrl(serialId: number | IUICtrl, userData?: Object): void;

    /**
     * 关闭全部已加载界面。
     * @param userData 透传业务数据。
     */
    closeAllLoadedUICtrls(userData?: Object): void;

    /** 关闭全部正在加载的界面。 */
    closeAllLoadingUICtrls(): void;

    /**
     * 激活指定界面。
     * @param uiCtrl 界面实例。
     * @param userData 透传业务数据。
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
