/*
 * @Author: Feeling
 * @Date: 2025-03-25 16:32:58
 * @LastEditTime: 2025-09-07 01:40:09
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\ui-module.ts
 * @Description: UI module.
 */

import { IFLAssetModule } from "../asset/i-fl-asset-module";
import { IAssetScope } from "../asset/interface/i-asset-scope";
import { FLLoadAssetStatus } from "../asset/enum/fl-load-asset-status";
import { FCEventHandler, FLEventHandler, FLEventHandlerType } from "../base/data-struct/type";
import { hasRuntimeProfilerTraceSinks, recordRuntimeProfilerTimelineEvent } from "../base/fl-runtime-profiler-trace";
import { FLErrorCollector } from "../base/framework/core/fl-error-collector";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { IObjectPool } from "../object-pool/i-object-pool";
import { IObjectPoolModule } from "../object-pool/i-object-pool-module";
import { Queue } from "../util/queue";
import { CloseUICtrlCompleteEventArgs } from "./event-args/close-ui-ctrl-complete-event-args";
import { OpenUICtrlDependencyAssetEventArgs } from "./event-args/open-ui-ctrl-dependency-asset-event-args";
import { OpenUICtrlFailureEventArgs } from "./event-args/open-ui-ctrl-failure-event-args";
import { OpenUICtrlSuccessEventArgs } from "./event-args/open-ui-ctrl-success-event-args";
import { OpenUICtrlUpdateEventArgs } from "./event-args/open-ui-ctrl-update-event-args";
import { IUICtrl } from "./i-ui-ctrl";
import { IUICtrlCreateContext, IUICtrlHelper } from "./i-ui-ctrl-helper";
import { IUIDiagnosticsCtrlInfo, IUIDiagnosticsGroupInfo, IUIDiagnosticsNavigationEntry, IUIDiagnosticsSnapshot } from "./i-ui-diagnostics-snapshot";
import { IUIFreezeBackend } from "./i-ui-freeze-backend";
import { IUIGroup } from "./i-ui-group";
import { IUIGroupHelper } from "./i-ui-group-helper";
import { IUIModule, OpenUICtrlOptions, UIUserCloseTrigger } from "./i-ui-module";
import { OpenUICtrlInfo } from "./open-ui-ctrl-info";
import { UICtrlInstanceObject } from "./ui-ctrl-instance-object";
import { UIGroup } from "./ui-group";
import { UIFreezeCoordinator } from "./ui-freeze-coordinator";
import { UIModalCoordinator } from "./ui-modal-coordinator";
import {
    cloneUINavigationPolicy,
    getUILayerGroupName,
    normalizeUIShowConfig,
    parseUILayerName,
    resolvePauseCoveredUICtrl,
    resolveUILayerName,
    UIDuplicateOpenPolicy,
    UIClosePolicy,
    UIKind,
    UILayerName,
    UIMaskPolicy,
    UIModalPolicy,
    UINavigationIntent,
    UINavigationPolicy,
    UIShowConfig
} from "./ui-show-config";

/**
 * UI 打开参数解析结果。
 */
interface ResolvedOpenUICtrlOptions {
    /**
     * 目标 UI 分组。
     */
    uiGroup: UIGroup;

    /**
     * 透传用户数据。
     */
    userData?: Object;

    /**
     * 是否暂停被覆盖界面。
     */
    pauseCoveredUICtrl: boolean;

    /**
     * 运行时归一化后的 UI 显示配置。
     */
    showConfig: UIShowConfig;
}

/**
 * 已应用到单个 UI 的 modal 状态。
 */
interface AppliedUIModalState {
    /**
     * 当前 UI 是否被上层 modal 覆盖。
     */
    coveredByModal: boolean;

    /**
     * 当前 UI 是否暂停了重特效。
     */
    heavyEffectsSuspended: boolean;
}

/**
 * 运行时 UI 导航条目。
 */
interface RuntimeUINavigationEntry {
    /**
     * 创建该运行时实例的 UI 配置编号。
     */
    sourceUIID: number;

    /**
     * 打开顺序，数值越大越新。
     */
    openOrder: number;

    /**
     * 业务路由键。
     */
    routeKey: string | null;

    /**
     * 打开意图。
     */
    intent: UINavigationIntent | null;

    /**
     * 重复打开策略。
     */
    duplicatePolicy: UIDuplicateOpenPolicy | null;

    /**
     * 弹窗优先级。
     */
    popupPriority: number | null;

    /**
     * 弹窗合并键。
     */
    popupMergeKey: string | null;

    /**
     * 弹窗互斥组。
     */
    popupMutexGroup: string | null;

    /**
     * 当前弹窗是否由调度器管理。
     */
    popupQueued: boolean;

    /**
     * 弹窗调度请求编号。
     */
    popupQueueId: number | null;

    /**
     * 弹窗进入队列的时间戳。
     */
    popupEnqueuedAt: number | null;

    /**
     * 弹窗队列请求过期时间戳。
     */
    popupExpiresAt: number | null;

    /**
     * 是否允许中断同互斥组内优先级更低的弹窗。
     */
    popupInterruptLowerPriority: boolean;
}

/**
 * 异步弹窗队列监听器。
 */
interface RuntimeUIPopupQueueListener {
    /**
     * 弹窗打开成功时触发的完成回调。
     */
    resolve: (uiCtrl: IUICtrl) => void;
    /**
     * 弹窗排队失败、过期或清理时触发的失败回调。
     */
    reject: (error: unknown) => void;
}

/**
 * 运行时弹窗队列条目。
 */
interface RuntimeUIPopupQueueEntry {
    /**
     * 队列请求编号。
     */
    queueId: number;
    /**
     * 创建该弹窗的 UI 配置编号。
     */
    sourceUIID: number;
    /**
     * 本次弹窗实例的运行时编号。
     */
    runtimeUIID: number;
    /**
     * 已解析的打开参数。
     */
    openOptions: ResolvedOpenUICtrlOptions;
    /**
     * 进入队列的时间戳。
     */
    enqueuedAt: number;
    /**
     * 队列请求过期时间戳。
     */
    expiresAt: number | null;
    /**
     * 等待异步打开结果的监听器列表。
     */
    listeners: RuntimeUIPopupQueueListener[];
}

/**
 * 已打开弹窗实例关联的队列元信息。
 */
interface RuntimeUIPopupQueueMeta {
    /**
     * 队列请求编号。
     */
    queueId: number;
    /**
     * 进入队列的时间戳。
     */
    enqueuedAt: number;
    /**
     * 队列请求过期时间戳。
     */
    expiresAt: number | null;
}

export class UIModule extends FLFrameworkModule implements IUIModule {

    private readonly _uiGroupMap: Map<string, UIGroup>;
    private readonly _uiGroupList: UIGroup[];
    private readonly _loadedUICtrlByIdMap: Map<number, IUICtrl>;
    private readonly _uiCtrlBeingLoadedMap: Map<number, string>;
    private readonly _uiCtrlToReleaseOnLoadMap: Map<number, number>;
    private readonly _uiCtrlLoadingSerialMap: Map<number, number>;
    private readonly _uiCtrlLoadingLayerMap: Map<number, UILayerName | undefined>;
    private readonly _uiCtrlSessionScopeMap: Map<IUICtrl, IAssetScope>;
    private readonly _uiCtrlRuntimeConfigMap: Map<IUICtrl, UIShowConfig>;
    private readonly _uiCtrlSourceUIIDMap: Map<IUICtrl, number>;
    private readonly _uiCtrlLoadingSourceMap: Map<number, number>;
    private readonly _uiCtrlLoadingPromiseMap: Map<number, Promise<IUICtrl>>;
    private readonly _uiCtrlLoadingListenersMap: Map<number, RuntimeUIPopupQueueListener[]>;
    private readonly _uiCtrlPendingPopupQueueMap: Map<number, RuntimeUIPopupQueueMeta>;
    private readonly _uiCtrlAppliedModalStateMap: Map<IUICtrl, AppliedUIModalState>;
    private readonly _uiNavigationEntryMap: Map<IUICtrl, RuntimeUINavigationEntry>;
    private readonly _modalPauseBaselineMap: Map<string, boolean>;
    private readonly _popupQueue: RuntimeUIPopupQueueEntry[];
    private readonly _recycleQueue: Queue<IUICtrl>;
    private readonly _freezeCoordinator: UIFreezeCoordinator;
    private readonly _modalCoordinator: UIModalCoordinator;
    private _objectPoolManager: IObjectPoolModule;
    private _assetManager: IFLAssetModule;
    private _uiFreezeBackend: IUIFreezeBackend | null;
    private _instancePool: IObjectPool<UICtrlInstanceObject>;
    private _uiCtrlHelper: IUICtrlHelper;
    private _isShutdown: boolean;
    private _nextLoadSerialId: number;
    private _nextNavigationOpenOrder: number;
    private _nextStackedRuntimeUIID: number;
    private _nextPopupQueueId: number;
    private _isProcessingPopupQueue: boolean;
    private _isInterruptingPopup: boolean;

    private _openUICtrlSuccessEventHandler: FCEventHandler<OpenUICtrlSuccessEventArgs>;
    private _openUICtrlFailureEventHandler: FCEventHandler<OpenUICtrlFailureEventArgs>;
    private _openUICtrlUpdateEventHandler: FCEventHandler<OpenUICtrlUpdateEventArgs>;
    private _openUICtrlDependencyAssetEventHandler: FCEventHandler<OpenUICtrlDependencyAssetEventArgs>;
    private _closeUICtrlCompleteEventHandler: FCEventHandler<CloseUICtrlCompleteEventArgs>;

    constructor() {
        super();
        this.priority = 10;
        this._uiGroupMap = new Map();
        this._uiGroupList = [];
        this._loadedUICtrlByIdMap = new Map();
        this._uiCtrlBeingLoadedMap = new Map();
        this._uiCtrlToReleaseOnLoadMap = new Map();
        this._uiCtrlLoadingSerialMap = new Map();
        this._uiCtrlLoadingLayerMap = new Map();
        this._uiCtrlSessionScopeMap = new Map();
        this._uiCtrlRuntimeConfigMap = new Map();
        this._uiCtrlSourceUIIDMap = new Map();
        this._uiCtrlLoadingSourceMap = new Map();
        this._uiCtrlLoadingPromiseMap = new Map();
        this._uiCtrlLoadingListenersMap = new Map();
        this._uiCtrlPendingPopupQueueMap = new Map();
        this._uiCtrlAppliedModalStateMap = new Map();
        this._uiNavigationEntryMap = new Map();
        this._modalPauseBaselineMap = new Map();
        this._popupQueue = [];
        this._recycleQueue = new Queue();
        this._freezeCoordinator = new UIFreezeCoordinator({
            onSessionActivated: (uiCtrl, session) => {
                this.notifyFreezeSessionStarted(uiCtrl, session);
            },
            onSessionReleased: (uiCtrl, session) => {
                this.notifyFreezeSessionEnded(uiCtrl, session);
            }
        });
        this._modalCoordinator = new UIModalCoordinator();
        this._objectPoolManager = null!;
        this._assetManager = null!;
        this._uiFreezeBackend = null;
        this._uiCtrlHelper = null!;
        this._instancePool = null!;
        this._isShutdown = false;
        this._nextLoadSerialId = 1;
        this._nextNavigationOpenOrder = 1;
        this._nextStackedRuntimeUIID = -1;
        this._nextPopupQueueId = 1;
        this._isProcessingPopupQueue = false;
        this._isInterruptingPopup = false;
        this._openUICtrlSuccessEventHandler = new FCEventHandler<OpenUICtrlSuccessEventArgs>();
        this._openUICtrlFailureEventHandler = new FCEventHandler<OpenUICtrlFailureEventArgs>();
        this._openUICtrlUpdateEventHandler = new FCEventHandler<OpenUICtrlUpdateEventArgs>();
        this._openUICtrlDependencyAssetEventHandler = new FCEventHandler<OpenUICtrlDependencyAssetEventArgs>();
        this._closeUICtrlCompleteEventHandler = new FCEventHandler<CloseUICtrlCompleteEventArgs>();
    }

    public override get diagnosticModuleId(): string {
        return "ui";
    }

    public override init(): void {
        this._isShutdown = false;
    }


    /**
     * 获取所有UI组数量。
    */
    get uiGroupCount(): number {
        return this._uiGroupMap.size;
    }

    /**
     * 获取或设置界面实例对象池自动释放可释放对象的间隔秒数。
    */
    get instanceAutoReleaseInterval(): number {
        return this._instancePool.autoReleaseInterval;
    }
    set instanceAutoReleaseInterval(value: number) {
        this._instancePool.autoReleaseInterval = value;
    }

    /**
     * 获取或设置界面实例对象池容量。
    */
    get instanceCapacity(): number {
        return this._instancePool.capacity;
    }
    set instanceCapacity(value: number) {
        this._instancePool.capacity = value;
    }

    /**
     * 获取或设置界面实例对象池过期时间。
    */
    get instanceExpireTime(): number {
        return this._instancePool.expiredTime;
    }
    set instanceExpireTime(value: number) {
        this._instancePool.expiredTime = value;
    }

    /**
     * 获取或设置界面实例对象池优先级。
    */
    get instancePriority(): number {
        return this._instancePool.priority;
    }
    set instancePriority(value: number) {
        this._instancePool.priority = value;
    }
    openUICtrlSuccess: FLEventHandlerType<OpenUICtrlSuccessEventArgs> = {
        add: (value: FLEventHandler<OpenUICtrlSuccessEventArgs>) => {
            return this._openUICtrlSuccessEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<OpenUICtrlSuccessEventArgs>) => {
            this._openUICtrlSuccessEventHandler.unsubscribe(value);
        }
    };
    openUICtrlFail: FLEventHandlerType<OpenUICtrlFailureEventArgs> = {
        add: (value: FLEventHandler<OpenUICtrlFailureEventArgs>) => {
            return this._openUICtrlFailureEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<OpenUICtrlFailureEventArgs>) => {
            this._openUICtrlFailureEventHandler.unsubscribe(value);
        }
    };
    openUICtrlUpdate: FLEventHandlerType<OpenUICtrlUpdateEventArgs> = {
        add: (value: FLEventHandler<OpenUICtrlUpdateEventArgs>) => {
            return this._openUICtrlUpdateEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<OpenUICtrlUpdateEventArgs>) => {
            this._openUICtrlUpdateEventHandler.unsubscribe(value);
        }
    }
    closeUICtrlComplete: FLEventHandlerType<CloseUICtrlCompleteEventArgs> = {
        add: (value: FLEventHandler<CloseUICtrlCompleteEventArgs>) => {
            return this._closeUICtrlCompleteEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<CloseUICtrlCompleteEventArgs>) => {
            this._closeUICtrlCompleteEventHandler.unsubscribe(value);
        }
    }
    openUICtrlDependencyAsset: FLEventHandlerType<OpenUICtrlDependencyAssetEventArgs> = {
        add: (value: FLEventHandler<OpenUICtrlDependencyAssetEventArgs>) => {
            return this._openUICtrlDependencyAssetEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<OpenUICtrlDependencyAssetEventArgs>) => {
            this._openUICtrlDependencyAssetEventHandler.unsubscribe(value);
        }
    }

    /**
     * 更新 UI 模块状态。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSec 真实流逝时间，单位秒。
    */
    public override update(elapseSeconds: number, realElapseSec: number): void {
        this.drainRecycleQueue();
        if (this._popupQueue.length > 0) {
            this.dropExpiredPopupQueueEntries();
            this.processPopupQueue();
        }
        const groups = this._uiGroupList;
        for (let i = 0; i < groups.length; i++) {
            groups[i].update(elapseSeconds, realElapseSec);
        }
    }

    public override destroy(): void {
        this._isShutdown = true;
        const errorCollector = new FLErrorCollector();
        try {
            errorCollector.run(() => this.closeAllLoadedUICtrls());
            errorCollector.run(() => this.closeAllLoadingUICtrls());
            errorCollector.run(() => this.drainRecycleQueue());
        } finally {
            for (const scope of this._uiCtrlSessionScopeMap.values()) {
                this.disposeAssetScopeSafely(scope);
            }
            this._freezeCoordinator.releaseAll();
            this.restoreModalPausedGroups();
            this._openUICtrlSuccessEventHandler.clear();
            this._openUICtrlFailureEventHandler.clear();
            this._openUICtrlUpdateEventHandler.clear();
            this._openUICtrlDependencyAssetEventHandler.clear();
            this._closeUICtrlCompleteEventHandler.clear();
            this._uiGroupMap.clear();
            this._uiGroupList.length = 0;
            this._loadedUICtrlByIdMap.clear();
            this._uiCtrlBeingLoadedMap.clear();
            this._uiCtrlToReleaseOnLoadMap.clear();
            this._uiCtrlLoadingSerialMap.clear();
            this._uiCtrlLoadingLayerMap.clear();
            this._uiCtrlSessionScopeMap.clear();
            this._uiCtrlRuntimeConfigMap.clear();
            this._uiCtrlSourceUIIDMap.clear();
            this._uiCtrlLoadingSourceMap.clear();
            this.rejectAndClearLoadingListeners("UIModule destroyed while UI was loading.");
            this._uiCtrlLoadingPromiseMap.clear();
            this._uiCtrlPendingPopupQueueMap.clear();
            this._uiCtrlAppliedModalStateMap.clear();
            this._uiNavigationEntryMap.clear();
            this._uiFreezeBackend = null;
            this._modalPauseBaselineMap.clear();
            this.rejectAndClearPopupQueue("ui.module.destroy");
            this._recycleQueue.clear();
            this._nextLoadSerialId = 1;
            this._nextNavigationOpenOrder = 1;
            this._nextStackedRuntimeUIID = -1;
            this._nextPopupQueueId = 1;
            this._isProcessingPopupQueue = false;
            this._isInterruptingPopup = false;
        }
        errorCollector.throwIfAny();
    }

    /**
     * 设置对象池管理器。
     * @param objectPoolManager 对象池管理器。
    */
    setObjectPoolModule(objectPoolManager: IObjectPoolModule): void {
        if (!objectPoolManager) {
            throw new FlFrameworkException("ObjectPoolModule is invalid.");
        }
        this._objectPoolManager = objectPoolManager;
        this._instancePool = this._objectPoolManager.hasObjectPool(UICtrlInstanceObject, "UI Instance Pool")
            ? this._objectPoolManager.getObjectPool(UICtrlInstanceObject, "UI Instance Pool")!
            : this._objectPoolManager.createSingleSpawnObjectPool(UICtrlInstanceObject, "UI Instance Pool");
    }
    /**
     * 设置资源管理器。
     * @param assetManager 资源管理器。
    */
    setAssetModule(assetManager: IFLAssetModule): void {
        if (!assetManager) {
            throw new FlFrameworkException("FLAssetModule is invalid.");
        }
        this._assetManager = assetManager;
    }

    /**
     * 设置 UI freeze 后端。
     * @param backend freeze 后端实例，传入 `null` 表示禁用该能力。
     */
    setFreezeBackend(backend: IUIFreezeBackend | null): void {
        if (this._uiFreezeBackend === backend) {
            return;
        }

        this._freezeCoordinator.releaseAll();
        this._uiFreezeBackend = backend ?? null;
        if (this._uiGroupMap.size > 0) {
            this.refreshModalState();
        }
    }

    /**
     * 获取当前 UI freeze 后端。
     * @returns 已注入的 freeze 后端。
     */
    getFreezeBackend(): IUIFreezeBackend | null {
        return this._uiFreezeBackend;
    }

    /**
     * 设置界面控制器辅助器。
     * @param uiCtrlHelper 界面控制器辅助器。
    */
    setUICtrlHelper(uiCtrlHelper: IUICtrlHelper): void {
        if (!uiCtrlHelper) {
            throw new FlFrameworkException("UICtrlHelper is invalid.");
        }
        this._uiCtrlHelper = uiCtrlHelper;
    }

    /**
     * 获取界面组。
     * @param uiGroupName 界面组名称。
     */
    getUIGroup(uiGroupName: string): IUIGroup | null {
        if (!uiGroupName) {
            throw new FlFrameworkException("uiGroupName is invalid.");
        }
        return this._uiGroupMap.get(uiGroupName) ?? null;
    }
    /**
     * 是否存在界面组。
     * @param uiGroupName 
     * @returns 
    */
    hasUIGroup(uiGroupName: string): boolean {
        if (!uiGroupName) {
            throw new FlFrameworkException("uiGroupName is invalid.");
        }
        return this._uiGroupMap.has(uiGroupName);
    }

    /**
     * 增加界面组。
     * @param uiGroupName 界面组名称。
     * @param uiGroupHelper 界面组辅助器。
     * @param uiGroupDepth 界面组深度。
     * @return {boolean} 是否增加界面组成功。
    */
    addUIGroup(uiGroupName: string, uiGroupHelper: IUIGroupHelper, uiGroupDepth?: number): boolean {
        if (!uiGroupName) {
            throw new FlFrameworkException("uiGroupName is invalid.");
        }
        if (!uiGroupHelper) {
            throw new FlFrameworkException("uiGroupHelper is invalid.");
        }
        uiGroupDepth = uiGroupDepth || 0;
        if (this.hasUIGroup(uiGroupName)) {
            return false;
        }
        const createdGroup = new UIGroup(uiGroupName, uiGroupDepth, uiGroupHelper);
        this._uiGroupMap.set(uiGroupName, createdGroup);
        this._uiGroupList.push(createdGroup);
        if (hasRuntimeProfilerTraceSinks()) {
            this.traceUIEvent("ui.group.added", {
                depth: uiGroupDepth,
                groupName: uiGroupName
            });
        }
        return true;
    }

    /**
     * 获取所有界面组。
     * @param outList 获取到的界面组列表。
     * @return {IUIGroup[]} 所有界面组。
    */
    getAllUIGroups(outList?: IUIGroup[]): IUIGroup[] {
        outList = outList || [];
        outList.length = 0;
        for (let i = 0; i < this._uiGroupList.length; i++) {
            outList.push(this._uiGroupList[i]);
        }
        return outList;
    }

    /**
     * 检查界面是否存在。
     * 支持通过界面资源名或界面序列号查询。
     * @return {boolean} 是否存在界面。
    */
    hasUICtrl(uiCtrlAssetName: string): boolean;
    hasUICtrl(UIID: number): boolean;
    hasUICtrl(UIID: string | number): boolean {
        if (typeof UIID === "number") {
            if (!UIID) {
                if (this._uiGroupList.length > 0) {
                    throw new FlFrameworkException("UI ctrl asset name is invalid.");
                }
                return false;
            }
            return this._loadedUICtrlByIdMap.has(UIID);
        }
        if (!UIID) {
            throw new FlFrameworkException("uiCtrlAssetName is invalid.");
        }
        for (let i = 0; i < this._uiGroupList.length; i++) {
            if (this._uiGroupList[i].hasUICtrl(UIID)) {
                return true;
            }
        }
        return false;
    }

    /**
     * 获取界面。
     * 通过资源名或序列号获取界面。
     * @return {IUICtrl} 界面。
    */
    getUICtrl(uiCtrlAssetName: string): IUICtrl | null;
    getUICtrl(UIID: number): IUICtrl | null;
    getUICtrl(UIID: string | number): IUICtrl | null {
        if (typeof UIID === "number") {
            if (!UIID) {
                if (this._uiGroupList.length > 0) {
                    throw new FlFrameworkException("UI ctrl asset name is invalid.");
                }
                return null;
            }
            return this._loadedUICtrlByIdMap.get(UIID) ?? null;
        }
        if (!UIID) {
            throw new FlFrameworkException("uiCtrlAssetName is invalid.");
        }
        for (let i = 0; i < this._uiGroupList.length; i++) {
            const uiCtrl = this._uiGroupList[i].getUICtrl(UIID);
            if (uiCtrl) {
                return uiCtrl;
            }
        }
        return null;
    }

    /**
     * 获取界面。
     * 根据资源名获取全部界面实例。
     * @return {IUICtrl[]} 界面。
    */
    getUICtrls(uiCtrlAssetName: string, outList?: IUICtrl[]): IUICtrl[] {
        if (!uiCtrlAssetName) {
            throw new FlFrameworkException("uiCtrlAssetName is invalid.");
        }
        outList = outList || [];
        outList.length = 0;
        for (let i = 0; i < this._uiGroupList.length; i++) {
            this._uiGroupList[i].getUICtrls(uiCtrlAssetName, outList);
        }
        return outList;
    }

    /**
     * 获取所有已加载的界面。
     * @param outList 获取到的界面列表。
     * @return {IUICtrl[]} 所有界面。
    */
    getAllLoadedUICtrls(outList?: IUICtrl[]): IUICtrl[] {
        outList = outList || [];
        outList.length = 0;
        for (let i = 0; i < this._uiGroupList.length; i++) {
            this._uiGroupList[i].internalGetAllUICtrls(outList);
        }
        return outList;
    }

    /**
     * 获取所有正在加载界面的序列编号。
     * @param outList 所有正在加载界面的序列编号。
     * @return {number[]} 所有正在加载界面的序列编号。
    */
    getAllLoadingUICtrlUIIDs(outList?: number[]): number[] {
        outList = outList || [];
        outList.length = 0;
        for (const [key] of this._uiCtrlBeingLoadedMap) {
            outList.push(key);
        }
        return outList;
    }

    dumpDiagnosticsSnapshot(): IUIDiagnosticsSnapshot {
        const groups: IUIDiagnosticsGroupInfo[] = [];
        const loadedUICtrls: IUIDiagnosticsCtrlInfo[] = [];
        const navigationEntries: IUIDiagnosticsNavigationEntry[] = [];
        const popupQueueEntries = this.createDiagnosticsPopupQueueEntries();
        for (const uiGroup of this._uiGroupMap.values()) {
            const currentUICtrl = uiGroup.currentUICtrl;
            groups.push({
                currentAssetName: currentUICtrl?.uiCtrlAssetName ?? null,
                currentUIId: currentUICtrl?.UIID ?? null,
                depth: uiGroup.depth,
                name: uiGroup.name,
                pause: uiGroup.pause,
                uiCtrlCount: uiGroup.uiCtrlCount
            });

            for (const uiCtrl of uiGroup.internalGetAllUICtrls()) {
                const uiCtrlInfo = uiGroup.getUICtrlInfo(uiCtrl);
                const modalState = this._uiCtrlAppliedModalStateMap.get(uiCtrl);
                const navigationEntry = this.createDiagnosticsNavigationEntry(uiCtrl, uiGroup, uiCtrl.depthInGroup);
                loadedUICtrls.push({
                    assetName: uiCtrl.uiCtrlAssetName,
                    covered: uiCtrlInfo?.covered ?? false,
                    coveredByModal: modalState?.coveredByModal ?? false,
                    depthInGroup: uiCtrl.depthInGroup,
                    groupName: uiGroup.name,
                    heavyEffectsSuspended: modalState?.heavyEffectsSuspended ?? false,
                    pauseCoveredUICtrl: uiCtrl.pauseCoveredUICtrl ?? uiCtrl.pauseCoverdUICtrl,
                    paused: uiCtrlInfo?.paused ?? false,
                    sourceUIId: this.resolveSourceUIID(uiCtrl),
                    uiId: uiCtrl.UIID
                });
                navigationEntries.push(navigationEntry);
            }
        }

        groups.sort((a, b) => a.depth - b.depth || a.name.localeCompare(b.name));
        loadedUICtrls.sort((a, b) => a.groupName.localeCompare(b.groupName) || b.depthInGroup - a.depthInGroup || a.uiId - b.uiId);
        navigationEntries.sort((a, b) => this.compareDiagnosticsNavigationEntries(a, b));

        return {
            freezeBackendReady: this._uiFreezeBackend != null,
            groups,
            hudStack: navigationEntries.filter((entry) => entry.uiKind === UIKind.HUD || entry.layer === UILayerName.HUD),
            loadedUICtrlCount: loadedUICtrls.length,
            loadedUICtrls,
            loadingUICtrlCount: this._uiCtrlBeingLoadedMap.size,
            loadingUIIds: Array.from(this._uiCtrlBeingLoadedMap.keys()).sort((a, b) => a - b),
            navigationStack: navigationEntries,
            overlayStack: navigationEntries.filter((entry) => entry.uiKind === UIKind.Overlay || entry.layer === UILayerName.Overlay),
            pageStack: navigationEntries.filter((entry) => entry.uiKind === UIKind.Page || entry.layer === UILayerName.Page),
            popupQueue: popupQueueEntries,
            popupStack: navigationEntries.filter((entry) => entry.uiKind === UIKind.Popup || entry.layer === UILayerName.Popup),
            releaseOnLoadUICtrlCount: this._uiCtrlToReleaseOnLoadMap.size,
            releaseOnLoadUIIds: Array.from(this._uiCtrlToReleaseOnLoadMap.values()).sort((a, b) => a - b),
            toastStack: navigationEntries.filter((entry) => entry.uiKind === UIKind.Toast || entry.layer === UILayerName.Toast),
            uiGroupCount: this._uiGroupMap.size
        };
    }

    findTopmostUserClosableUICtrl(trigger: UIUserCloseTrigger): IUICtrl | null {
        const candidates = this.getAllLoadedUICtrls()
            .filter((uiCtrl) => this.isUserCloseAllowed(uiCtrl, trigger))
            .sort((a, b) => this.compareTopmostUICtrl(a, b));
        return candidates[0] ?? null;
    }

    closeTopmostUserClosableUICtrl(trigger: UIUserCloseTrigger, userData?: Object): boolean {
        const uiCtrl = this.findTopmostUserClosableUICtrl(trigger);
        if (!uiCtrl) {
            return false;
        }

        this.closeUICtrl(uiCtrl, userData);
        return true;
    }

    pushPage(UIID: number, options?: OpenUICtrlOptions): number {
        return this.openUICtrl(UIID, this.createPageNavigationOpenOptions(options, UINavigationIntent.Push));
    }

    pushPageAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl> {
        return this.openUICtrlAsync(UIID, this.createPageNavigationOpenOptions(options, UINavigationIntent.Push));
    }

    replacePage(UIID: number, options?: OpenUICtrlOptions): number {
        const pageOptions = this.createPageNavigationOpenOptions(options, UINavigationIntent.Replace);
        const previousTopPage = this.getTopmostLayerUICtrl(UILayerName.Page);
        if (previousTopPage) {
            this.closeUICtrl(previousTopPage, pageOptions.userData);
            this.drainRecycleQueue();
        }
        return this.openUICtrl(UIID, pageOptions);
    }

    async replacePageAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl> {
        const pageOptions = this.createPageNavigationOpenOptions(options, UINavigationIntent.Replace);
        const previousTopPage = this.getTopmostLayerUICtrl(UILayerName.Page);
        if (previousTopPage && (previousTopPage.UIID === UIID || this.resolveSourceUIID(previousTopPage) === UIID)) {
            this.closeUICtrl(previousTopPage, pageOptions.userData);
            this.drainRecycleQueue();
            return this.openUICtrlAsync(UIID, pageOptions);
        }

        const uiCtrl = await this.openUICtrlAsync(UIID, pageOptions);
        if (previousTopPage && previousTopPage !== uiCtrl && this.hasUICtrl(previousTopPage.UIID)) {
            this.closeUICtrl(previousTopPage, pageOptions.userData);
        }
        return uiCtrl;
    }

    popPage(userData?: Object): boolean {
        const pages = this.getLayerUICtrlsTopFirst(UILayerName.Page);
        if (pages.length <= 1) {
            return false;
        }

        this.closeUICtrl(pages[0], userData);
        return true;
    }

    popToPage(UIID: number, userData?: Object): boolean {
        return this.popToPageByPredicate((uiCtrl) => uiCtrl.UIID === UIID || this.resolveSourceUIID(uiCtrl) === UIID, userData);
    }

    popToRoute(routeKey: string, userData?: Object): boolean {
        if (!routeKey) {
            throw new FlFrameworkException("UI route key is invalid.");
        }

        return this.popToPageByPredicate((uiCtrl) => this._uiNavigationEntryMap.get(uiCtrl)?.routeKey === routeKey, userData);
    }

    resetPageStack(UIID: number, options?: OpenUICtrlOptions): number {
        const pageOptions = this.createPageNavigationOpenOptions(options, UINavigationIntent.Replace);
        this.closeLoadedUICtrls(this.getLayerUICtrlsTopFirst(UILayerName.Page), pageOptions.userData);
        this.drainRecycleQueue();
        return this.openUICtrl(UIID, pageOptions);
    }

    async resetPageStackAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl> {
        const pageOptions = this.createPageNavigationOpenOptions(options, UINavigationIntent.Replace);
        this.closeLoadedUICtrls(this.getLayerUICtrlsTopFirst(UILayerName.Page), pageOptions.userData);
        this.drainRecycleQueue();
        return this.openUICtrlAsync(UIID, pageOptions);
    }

    /**
     * 检查界面是否正在加载。
     * 支持通过界面资源名或界面序列号查询。
     * @return {boolean} 是否正在加载界面。
    */
    isLoadingUICtrl(uiCtrlAssetName: string): boolean;
    isLoadingUICtrl(UIID: number): boolean;
    isLoadingUICtrl(UIID: number | string): boolean {
        if (typeof UIID === "string" && !UIID) {
            throw new FlFrameworkException("uiCtrlAssetName is invalid.");
        }
        if (typeof UIID === "number") {
            return this._uiCtrlBeingLoadedMap.has(UIID);
        }
        for (const value of this._uiCtrlBeingLoadedMap.values()) {
            if (value === UIID) {
                return true;
            }
        }
        return false;
    }

    /**
     * 是否有效界面。
     * @param uiCtrl 界面。
     * @return {boolean} 是否有效界面。
    */
    isValidUICtrl(uiCtrl: IUICtrl): boolean {
        if (!uiCtrl) {
            return false;
        }
        return this.hasUICtrl(uiCtrl.UIID);
    }

    /**
     * 打开指定的界面控制器。
     * @param UIID 界面唯一编号。
     * @param options 基于 layer 的打开选项。
     * @returns 打开的界面控制器序列号。
    */
    openUICtrl(UIID: number, options?: OpenUICtrlOptions): number;

    /**
     * 打开指定的界面控制器。
     * @param UIID 界面唯一编号。
     * @param uiGroupName 界面组名称。
     * @param userData 旧签名下透传给界面控制器的用户数据。
     * @param pauseCoveredUICtrl 旧签名下是否暂停被覆盖界面。
     * @returns 打开的界面控制器序列号。
    */
    openUICtrl(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUICtrl?: boolean): number;
    openUICtrl(UIID: number, uiGroupNameOrOptions?: string | OpenUICtrlOptions, userData?: Object, pauseCoveredUICtrl?: boolean): number {
        if (!this._assetManager) {
            throw new FlFrameworkException("You must set asset manager first.");
        }
        if (!this._uiCtrlHelper) {
            throw new FlFrameworkException("You must set ui ctrl helper first.");
        }
        if (!this._instancePool) {
            throw new FlFrameworkException("You must set object pool module first.");
        }
        const showConfig = this._uiCtrlHelper.getUICtrlShowConfig(UIID);
        if (!showConfig) {
            throw new FlFrameworkException(`UI ctrl ${UIID} is not exist.`);
        }
        const openOptions = this.resolveOpenUICtrlOptions(showConfig, uiGroupNameOrOptions, userData, pauseCoveredUICtrl);
        const duplicatePolicy = openOptions.showConfig.navigationPolicy?.duplicatePolicy ?? UIDuplicateOpenPolicy.Reject;
        const loadingRuntimeId = this.findLoadingRuntimeUIIDBySourceUIID(UIID);
        if (loadingRuntimeId !== null && duplicatePolicy === UIDuplicateOpenPolicy.FocusExisting) {
            return loadingRuntimeId;
        }
        const duplicateUICtrl = this.prepareDuplicateOpen(UIID, openOptions);
        if (duplicateUICtrl) {
            return duplicateUICtrl.UIID;
        }
        const runtimeUIID = this.createRuntimeUIIDForOpen(UIID, openOptions);
        const scheduledResult = this.trySchedulePopupOpen(UIID, runtimeUIID, openOptions);
        if (scheduledResult.scheduled) {
            return scheduledResult.uiCtrl?.UIID ?? scheduledResult.entry?.runtimeUIID ?? runtimeUIID;
        }

        this.startOpenUICtrl(runtimeUIID, UIID, openOptions);
        return runtimeUIID;

    }

    /**
     * 异步打开指定的界面控制器。
     * @param UIID 界面唯一编号。
     * @param options 基于 layer 的打开选项。
     * @returns 打开的界面控制器实例。
     */
    openUICtrlAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;

    /**
     * 异步打开指定的界面控制器。
     * @param UIID 界面唯一编号。
     * @param uiGroupName 界面组名称。
     * @param userData 旧签名下透传给界面控制器的用户数据。
     * @param pauseCoveredUICtrl 旧签名下是否暂停被覆盖界面。
     * @returns 打开的界面控制器实例。
     */
    openUICtrlAsync(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUICtrl?: boolean): Promise<IUICtrl>;
    async openUICtrlAsync(UIID: number, uiGroupNameOrOptions?: string | OpenUICtrlOptions, userData?: Object, pauseCoveredUICtrl?: boolean): Promise<IUICtrl> {
        if (!this._assetManager) {
            throw new FlFrameworkException("You must set asset manager first.");
        }
        if (!this._uiCtrlHelper) {
            throw new FlFrameworkException("You must set ui ctrl helper first.");
        }
        if (!this._instancePool) {
            throw new FlFrameworkException("You must set object pool module first.");
        }

        const showConfig = this._uiCtrlHelper.getUICtrlShowConfig(UIID);
        if (!showConfig) {
            throw new FlFrameworkException(`UI ctrl ${UIID} is not exist.`);
        }
        const openOptions = this.resolveOpenUICtrlOptions(showConfig, uiGroupNameOrOptions, userData, pauseCoveredUICtrl);
        const duplicatePolicy = openOptions.showConfig.navigationPolicy?.duplicatePolicy ?? UIDuplicateOpenPolicy.Reject;
        const loadingRuntimeId = this.findLoadingRuntimeUIIDBySourceUIID(UIID);
        if (loadingRuntimeId !== null && duplicatePolicy === UIDuplicateOpenPolicy.FocusExisting) {
            const inFlight = this._uiCtrlLoadingPromiseMap.get(loadingRuntimeId);
            if (inFlight) {
                return inFlight;
            }
            return new Promise<IUICtrl>((resolve, reject) => {
                const list = this._uiCtrlLoadingListenersMap.get(loadingRuntimeId) ?? [];
                list.push({ resolve, reject });
                this._uiCtrlLoadingListenersMap.set(loadingRuntimeId, list);
            });
        }
        const duplicateUICtrl = this.prepareDuplicateOpen(UIID, openOptions);
        if (duplicateUICtrl) {
            return duplicateUICtrl;
        }
        const runtimeUIID = this.createRuntimeUIIDForOpen(UIID, openOptions);
        const scheduledResult = this.trySchedulePopupOpen(UIID, runtimeUIID, openOptions);
        if (scheduledResult.uiCtrl) {
            return scheduledResult.uiCtrl;
        }
        if (scheduledResult.scheduled) {
            return new Promise<IUICtrl>((resolve, reject) => {
                scheduledResult.entry?.listeners.push({ reject, resolve });
            });
        }

        return this.startOpenUICtrlAsync(runtimeUIID, UIID, openOptions);
    }

    /**
     * 关闭指定的界面控制器。
     * @param userData 关闭时透传的用户数据。
    */
    closeUICtrl(uiCtrl: IUICtrl, userData?: Object): void;
    closeUICtrl(UIID: number, userData?: Object): void;
    closeUICtrl(UIID: number | IUICtrl, userData?: Object): void {
        let uiCtrl: IUICtrl | null;
        if (typeof UIID === "number") {
            if (this.isLoadingUICtrl(UIID)) {
                const loadSerialId = this._uiCtrlLoadingSerialMap.get(UIID);
                if (loadSerialId != null) {
                    this._uiCtrlToReleaseOnLoadMap.set(loadSerialId, UIID);
                }
                this.clearLoadingTrackingForUIID(UIID);
                this.processPopupQueue();
                return;
            }
            uiCtrl = this.getUICtrl(UIID);
            if (!uiCtrl) {
                if (this.cancelQueuedPopupByUIID(UIID)) {
                    return;
                }
                throw new FlFrameworkException(`UI ctrl ${UIID} is not exist.`);
            }
        } else {
            uiCtrl = UIID;
        }
        if (!uiCtrl) {
            throw new FlFrameworkException(`UI ctrl is not exist.`);
        }
        const uiGroup = <UIGroup>uiCtrl.uiGroup;
        if (!uiGroup) {
            throw new FlFrameworkException(`UI group is not exist.`);
        }
        uiGroup.removeUICtrl(uiCtrl);
        if (this._loadedUICtrlByIdMap.get(uiCtrl.UIID) === uiCtrl) {
            this._loadedUICtrlByIdMap.delete(uiCtrl.UIID);
        }
        this._freezeCoordinator.releaseForUICtrl(uiCtrl);
        let closeError: unknown = null;
        try {
            uiCtrl.onClose(this._isShutdown, userData);
        } catch (error) {
            closeError = error;
        } finally {
            this.disposeUICtrlSessionScope(uiCtrl);
            this._uiCtrlRuntimeConfigMap.delete(uiCtrl);
            this._uiCtrlSourceUIIDMap.delete(uiCtrl);
            this._uiCtrlPendingPopupQueueMap.delete(uiCtrl.UIID);
            this._uiCtrlAppliedModalStateMap.delete(uiCtrl);
            this._uiNavigationEntryMap.delete(uiCtrl);
            uiGroup.refresh();
            this.refreshModalState();
            if (!this._closeUICtrlCompleteEventHandler.isEmpty) {
                const closeUICtrlCompleteEventArgs = CloseUICtrlCompleteEventArgs.create(uiCtrl.UIID, uiCtrl.uiCtrlAssetName, uiGroup, userData);
                this._closeUICtrlCompleteEventHandler.fire(this, closeUICtrlCompleteEventArgs);
                ReferencePool.release(closeUICtrlCompleteEventArgs);
            }
            if (hasRuntimeProfilerTraceSinks()) {
                this.traceUIEvent("ui.close.complete", {
                    assetName: uiCtrl.uiCtrlAssetName,
                    groupName: uiGroup.name,
                    shutdown: this._isShutdown,
                    uiId: uiCtrl.UIID
                });
            }
            this._recycleQueue.enqueue(uiCtrl);
            this.processPopupQueue();
        }
        if (closeError != null) {
            throw closeError;
        }
    }

    /**
     * 关闭所有已加载的界面控制器。
     * @param userData 可选的用户数据，将传递给每个界面控制器的关闭事件。
    */
    closeAllLoadedUICtrls(userData?: Object): void {
        this.rejectAndClearPopupQueue("ui.close_all_loaded");
        const uiCtrlList = this.getAllLoadedUICtrls();
        const errorCollector = new FLErrorCollector();
        for (const uiCtrl of uiCtrlList) {
            if (!this.hasUICtrl(uiCtrl.UIID)) {
                continue;
            }
            errorCollector.run(() => this.closeUICtrl(uiCtrl, userData));
        }
        errorCollector.throwIfAny();
    }

    /**
     * 关闭所有正在加载的界面。
    */
    closeAllLoadingUICtrls(): void {
        for (const [uiId, loadSerialId] of this._uiCtrlLoadingSerialMap.entries()) {
            this._uiCtrlToReleaseOnLoadMap.set(loadSerialId, uiId);
        }
        this._uiCtrlBeingLoadedMap.clear();
        this._uiCtrlLoadingSourceMap.clear();
        this._uiCtrlLoadingSerialMap.clear();
        this._uiCtrlLoadingLayerMap.clear();
        this._uiCtrlPendingPopupQueueMap.clear();
    }

    /**
     * 激活指定的界面控制器。
     * 该方法用于将指定的界面控制器置于激活状态，可能会涉及到界面的显示、焦点处理等操作。
     * 目前该方法尚未实现，调用时会抛出错误。
     * @param uiCtrl 要激活的界面控制器实例。
     * @param userData 可选的用户数据，可用于在激活界面控制器时传递额外信息。
    */
    activeUICtrl(uiCtrl: IUICtrl, userData?: Object): void {
        if (!uiCtrl) {
            throw new FlFrameworkException("uiCtrl is invalid.");
        }
        const uiGroup = <UIGroup>uiCtrl.uiGroup;
        if (!uiGroup) {
            throw new FlFrameworkException(`UI group is not exist.`);
        }
        uiGroup.activeUICtrl(uiCtrl, userData);
        uiGroup.refresh();
        uiCtrl.onActive(userData);
        this.refreshModalState();
    }
    /**
     * 设置界面实例是否被加锁。
     * @param uiCtrlInstance 要设置是否被加锁的界面实例。
     * @param locked 界面实例是否被加锁。
    */
    setUICtrlInstanceLocked(uiCtrlInstance: Object, locked: boolean): void {
        if (!uiCtrlInstance) {
            throw new FlFrameworkException("uiCtrlInstance is invalid.");
        }
        this._instancePool.setLocked(uiCtrlInstance, locked);
    }

    /**
     * 设置界面实例的优先级。
     * @param uiCtrlInstance 要设置优先级的界面实例。
     * @param priority 界面实例优先级。
     */
    setUICtrlInstancePriority(uiCtrlInstance: Object, priority: number): void {
        if (!uiCtrlInstance) {
            throw new FlFrameworkException("uiCtrlInstance is invalid.");
        }
        this._instancePool.setPriority(uiCtrlInstance, priority);
    }

    /**
     * @param UIID 
     * @param assetName 
     * @param asset 
     * @param duration 
     * @param userData 
     * @returns 
     */
    loadAssetSuccessCallback(UIID: number, assetName: string, asset: Object, duration: number, userData: Object): IUICtrl | null {
        let openUICtrlInfo = <OpenUICtrlInfo>userData;
        if (!openUICtrlInfo) {
            throw new FlFrameworkException(`Open ui ctrl info is invalid.`);
        }
        const isCurrentLoad = !openUICtrlInfo.loadSerialId
            || this._uiCtrlLoadingSerialMap.get(openUICtrlInfo.UIID) === openUICtrlInfo.loadSerialId;
        if (this._isShutdown || (openUICtrlInfo.loadSerialId > 0 && this._uiCtrlToReleaseOnLoadMap.has(openUICtrlInfo.loadSerialId))) {
            if (openUICtrlInfo.loadSerialId > 0) {
                this._uiCtrlToReleaseOnLoadMap.delete(openUICtrlInfo.loadSerialId);
            }
            if (isCurrentLoad) {
                this.clearLoadingTrackingForUIID(openUICtrlInfo.UIID);
                this._uiCtrlPendingPopupQueueMap.delete(openUICtrlInfo.UIID);
            }
            this.traceUIEvent("ui.load.cancelled", {
                assetName,
                groupName: openUICtrlInfo.uiGroup.name,
                uiId: openUICtrlInfo.UIID
            });
            ReferencePool.release(openUICtrlInfo);
            this._uiCtrlHelper.releaseUICtrl(asset, null!);
            this.processPopupQueue();
            return null;
        }
        if (isCurrentLoad) {
            this.clearLoadingTrackingForUIID(openUICtrlInfo.UIID);
        }
        this.traceUIEvent("ui.load.success", {
            assetName,
            durationMs: duration,
            groupName: openUICtrlInfo.uiGroup.name,
            uiId: openUICtrlInfo.UIID
        });
        let uiCtrlInstanceObject: UICtrlInstanceObject | null = null;
        let instanceScope: IAssetScope | null = null;
        let rawInstance: Object | null = null;
        let instanceRegistered = false;
        try {
            instanceScope = this.createAssetScopeSafely(`ui-instance:${assetName}`);
            this.retainLoadedAssetSafely(asset, instanceScope);
            rawInstance = this._uiCtrlHelper.instantiateUICtrl(asset);
            uiCtrlInstanceObject = UICtrlInstanceObject.create(assetName, asset, rawInstance, this._uiCtrlHelper, instanceScope);
            if (!uiCtrlInstanceObject) {
                throw new FlFrameworkException(`Create ui ctrl instance object ${assetName} failed.`);
            }
            this._instancePool.register(uiCtrlInstanceObject, true);
            instanceRegistered = true;
        } catch (error) {
            if (!instanceRegistered) {
                if (rawInstance != null) {
                    try {
                        this._uiCtrlHelper.releaseUICtrl(asset, rawInstance);
                    } catch {
                    }
                }
                this.disposeAssetScopeSafely(instanceScope);
            }
            ReferencePool.release(openUICtrlInfo);
            this.processPopupQueue();
            throw error;
        }
        try {
            return this.internalOpenUICtrl(UIID, openUICtrlInfo.sourceUIID, assetName, openUICtrlInfo.uiGroup, uiCtrlInstanceObject.target, openUICtrlInfo.pauseCoveredUICtrl, true, duration, openUICtrlInfo.userData, openUICtrlInfo.showConfig ?? undefined);
        } finally {
            ReferencePool.release(openUICtrlInfo);
            this.processPopupQueue();
        }
    }

    loadAssetFailureCallback(assetName: string, status: number, errorMsg: string, userData: Object): IUICtrl | null {
        let openUICtrlInfo = <OpenUICtrlInfo>userData;
        if (!openUICtrlInfo) {
            throw new FlFrameworkException(`Open ui ctrl info is invalid.`);
        }
        const isCurrentLoad = !openUICtrlInfo.loadSerialId
            || this._uiCtrlLoadingSerialMap.get(openUICtrlInfo.UIID) === openUICtrlInfo.loadSerialId;
        if (this._isShutdown || (openUICtrlInfo.loadSerialId > 0 && this._uiCtrlToReleaseOnLoadMap.has(openUICtrlInfo.loadSerialId))) {
            if (openUICtrlInfo.loadSerialId > 0) {
                this._uiCtrlToReleaseOnLoadMap.delete(openUICtrlInfo.loadSerialId);
            }
            if (isCurrentLoad) {
                this.clearLoadingTrackingForUIID(openUICtrlInfo.UIID);
                this._uiCtrlPendingPopupQueueMap.delete(openUICtrlInfo.UIID);
            }
            ReferencePool.release(openUICtrlInfo);
            this.processPopupQueue();
            return null;
        }
        if (isCurrentLoad) {
            this.clearLoadingTrackingForUIID(openUICtrlInfo.UIID);
            this._uiCtrlPendingPopupQueueMap.delete(openUICtrlInfo.UIID);
        }
        const appendErrorMessage = `Load UI form failure, asset name ${assetName}, status ${status}, error message ${errorMsg}.`;
        this.traceUIEvent("ui.load.failure", {
            assetName,
            errorMsg,
            groupName: openUICtrlInfo.uiGroup.name,
            status,
            uiId: openUICtrlInfo.UIID
        }, "error");
        if (!this._openUICtrlFailureEventHandler.isEmpty) {
            const openUICtrlFailureEventArgs = OpenUICtrlFailureEventArgs.create(openUICtrlInfo.UIID, assetName, openUICtrlInfo.uiGroup.name, openUICtrlInfo.pauseCoveredUICtrl, appendErrorMessage, openUICtrlInfo.userData);
            this._openUICtrlFailureEventHandler.fire(this, openUICtrlFailureEventArgs);
            ReferencePool.release(openUICtrlFailureEventArgs);
            ReferencePool.release(openUICtrlInfo);
            this.processPopupQueue();
            return null;
        }
        ReferencePool.release(openUICtrlInfo);
        this.processPopupQueue();
        throw new FlFrameworkException(appendErrorMessage);
    }

    loadAssetUpdateCallback(assetName: string, progress: number, userData: Object): void {
        let openUICtrlInfo = <OpenUICtrlInfo>userData;
        if (!openUICtrlInfo) {
            throw new FlFrameworkException(`Open ui ctrl info is invalid.`);
        }
        if (!this._openUICtrlUpdateEventHandler.isEmpty) {
            const openUICtrlUpdateEventArgs = OpenUICtrlUpdateEventArgs.create(openUICtrlInfo.UIID, assetName, openUICtrlInfo.uiGroup.name, openUICtrlInfo.pauseCoveredUICtrl, progress, openUICtrlInfo.userData);
            this._openUICtrlUpdateEventHandler.fire(this, openUICtrlUpdateEventArgs);
            ReferencePool.release(openUICtrlUpdateEventArgs);
            return;
        }
    }

    loadAssetDependencyAssetCallback(assetName: string, dependencyAssetName: string, loadedCount: number, totalCount: number, userData: Object): void {
        let openUICtrlInfo = <OpenUICtrlInfo>userData;
        if (!openUICtrlInfo) {
            throw new FlFrameworkException(`Open ui ctrl info is invalid.`);
        }
        if (!this._openUICtrlDependencyAssetEventHandler.isEmpty) {
            const openUICtrlDependencyAssetEventArgs = OpenUICtrlDependencyAssetEventArgs.create(openUICtrlInfo.UIID, assetName, openUICtrlInfo.uiGroup.name, openUICtrlInfo.pauseCoveredUICtrl, dependencyAssetName, loadedCount, totalCount, openUICtrlInfo.userData);
            this._openUICtrlDependencyAssetEventHandler.fire(this, openUICtrlDependencyAssetEventArgs);
            ReferencePool.release(openUICtrlDependencyAssetEventArgs);
        }
    }

    internalOpenUICtrl(UIID: number, sourceUIID: number, uiFormAssetName: string, uiGroup: UIGroup, uiFormInstance: Object, pauseCoveredUICtrl: boolean, isNewInstance: boolean, duration: number, userData?: Object | null, showConfig?: UIShowConfig): IUICtrl {
        let uiCtrl: IUICtrl | null = null;
        let sessionScope: IAssetScope | null = null;
        try {
            const context = this.buildUICtrlCreateContext(UIID, sourceUIID, uiFormAssetName, showConfig);
            uiCtrl = this._uiCtrlHelper.createUICtrl(uiFormInstance, uiGroup, userData as Object, context);
            if (!uiCtrl) {
                throw new FlFrameworkException(`Create ui ctrl ${uiFormAssetName} failed.`);
            }
            sessionScope = this.createAssetScopeSafely(`ui-session:${UIID}:${uiFormAssetName}`);
            if (sessionScope) {
                this._uiCtrlSessionScopeMap.set(uiCtrl, sessionScope);
            }
            const runtimeShowConfig: UIShowConfig = showConfig
                ? (showConfig.pauseCovered === pauseCoveredUICtrl ? showConfig : { ...showConfig, pauseCovered: pauseCoveredUICtrl })
                : {
                    ...contextToShowConfig(context),
                    pauseCovered: pauseCoveredUICtrl
                };
            this._uiCtrlRuntimeConfigMap.set(uiCtrl, runtimeShowConfig);
            this._uiCtrlSourceUIIDMap.set(uiCtrl, sourceUIID);
            const queueMeta = this._uiCtrlPendingPopupQueueMap.get(UIID) ?? null;
            this._uiCtrlPendingPopupQueueMap.delete(UIID);
            this._uiNavigationEntryMap.set(uiCtrl, this.createRuntimeNavigationEntry(sourceUIID, runtimeShowConfig.navigationPolicy, queueMeta));
            uiCtrl.onInit(UIID, uiFormAssetName, uiGroup, pauseCoveredUICtrl, isNewInstance, userData as Object);
            uiGroup.addUICtrl(uiCtrl);
            this._loadedUICtrlByIdMap.set(uiCtrl.UIID, uiCtrl);
            uiCtrl.onShow(userData ?? undefined);
            uiGroup.refresh();
            this.refreshModalState();
            if (!this._openUICtrlSuccessEventHandler.isEmpty) {
                const openUICtrlSuccessEventArgs = OpenUICtrlSuccessEventArgs.create(uiCtrl, duration, userData);
                this._openUICtrlSuccessEventHandler.fire(this, openUICtrlSuccessEventArgs);
                ReferencePool.release(openUICtrlSuccessEventArgs);
            }
            if (hasRuntimeProfilerTraceSinks()) {
                this.traceUIEvent("ui.open.success", {
                    assetName: uiFormAssetName,
                    durationMs: duration,
                    groupName: uiGroup.name,
                    isNewInstance,
                    pauseCoveredUICtrl,
                    uiId: UIID
                });
            }
            return uiCtrl;
        } catch (error) {
            this._uiCtrlPendingPopupQueueMap.delete(UIID);
            this.disposeUICtrlSessionScope(uiCtrl, sessionScope);
            if (uiCtrl) {
                if (this._loadedUICtrlByIdMap.get(uiCtrl.UIID) === uiCtrl) {
                    this._loadedUICtrlByIdMap.delete(uiCtrl.UIID);
                }
                this._uiCtrlRuntimeConfigMap.delete(uiCtrl);
                this._uiCtrlSourceUIIDMap.delete(uiCtrl);
                this._uiCtrlAppliedModalStateMap.delete(uiCtrl);
                this._uiNavigationEntryMap.delete(uiCtrl);
            }
            this.rollbackFailedUICtrlOpen(uiGroup, uiCtrl, uiFormInstance, userData as Object);
            if (!this._openUICtrlFailureEventHandler.isEmpty) {
                const openUICtrlFailureEventArgs = OpenUICtrlFailureEventArgs.create(UIID, uiFormAssetName, uiGroup.name, pauseCoveredUICtrl, error instanceof Error ? error.toString() : String(error), userData);
                this._openUICtrlFailureEventHandler.fire(this, openUICtrlFailureEventArgs);
                ReferencePool.release(openUICtrlFailureEventArgs);
            }
            this.traceUIEvent("ui.open.failure", {
                assetName: uiFormAssetName,
                error: error instanceof Error ? error.message : String(error),
                groupName: uiGroup.name,
                isNewInstance,
                uiId: UIID
            }, "error");
            throw error;
        }
    }

    private startOpenUICtrl(runtimeUIID: number, sourceUIID: number, openOptions: ResolvedOpenUICtrlOptions, queueEntry?: RuntimeUIPopupQueueEntry | null): IUICtrl | null {
        const uiCtrlAssetName = openOptions.showConfig.prefabPath;
        const bundleName = openOptions.showConfig.bundleName;
        if (!uiCtrlAssetName) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }

        const assetPath = `${bundleName || "resources"}_${uiCtrlAssetName}`;
        this.markPendingPopupQueue(runtimeUIID, queueEntry);
        this.traceUIEvent("ui.open.request", {
            assetName: uiCtrlAssetName,
            assetPath,
            bundleName: bundleName || "resources",
            groupName: openOptions.uiGroup.name,
            layer: openOptions.showConfig.layer,
            sourceUIId: sourceUIID,
            uiId: runtimeUIID,
            uiKind: openOptions.showConfig.uiKind
        });
        const uiCtrlInstanceObject = this._instancePool.spawn(assetPath);
        if (!uiCtrlInstanceObject) {
            const loadSerialId = this._nextLoadSerialId++;
            const targetLayer = resolveUILayerName(openOptions.showConfig.layer, openOptions.showConfig.uiKind)
                ?? this.tryParseLayerName(openOptions.uiGroup.name);
            this._uiCtrlBeingLoadedMap.set(runtimeUIID, assetPath);
            this._uiCtrlLoadingSourceMap.set(runtimeUIID, sourceUIID);
            this._uiCtrlLoadingSerialMap.set(runtimeUIID, loadSerialId);
            this._uiCtrlLoadingLayerMap.set(runtimeUIID, targetLayer);
            const showData = OpenUICtrlInfo.create(runtimeUIID, openOptions.uiGroup, openOptions.pauseCoveredUICtrl, openOptions.userData, openOptions.showConfig, sourceUIID, loadSerialId);
            let loadCallbackInvoked = false;
            try {
                this._assetManager.loadPrefab(bundleName, uiCtrlAssetName, (handle) => {
                    loadCallbackInvoked = true;
                    const isSucceed = Boolean(handle?.isSucceed);
                    const loadedAsset = handle?.asset;
                    const loadedDuration = handle?.duration ?? 0;
                    const failStatus = handle?.status ?? FLLoadAssetStatus.AssetError;
                    const failMsg = handle?.error?.message ?? "Load UI ctrl failure.";
                    this.releaseAssetHandleSafely(handle);
                    if (isSucceed) {
                        const opened = this.loadAssetSuccessCallback(runtimeUIID, assetPath, loadedAsset, loadedDuration, showData);
                        this.settleLoadingListeners(runtimeUIID, opened, opened ? null : new FlFrameworkException(`UI ctrl ${runtimeUIID} open was cancelled.`));
                    } else {
                        this.loadAssetFailureCallback(assetPath, failStatus, failMsg, showData);
                        this.settleLoadingListeners(runtimeUIID, null, new FlFrameworkException(failMsg));
                    }
                });
            } catch (error) {
                if (loadCallbackInvoked) {
                    throw error;
                }

                const errorMessage = error instanceof Error ? error.message : String(error);
                this.loadAssetFailureCallback(assetPath, FLLoadAssetStatus.AssetError, errorMessage, showData);
                this.settleLoadingListeners(runtimeUIID, null, error);
            }
            return null;
        }

        return this.internalOpenUICtrl(
            runtimeUIID,
            sourceUIID,
            assetPath,
            openOptions.uiGroup,
            uiCtrlInstanceObject.target,
            openOptions.pauseCoveredUICtrl,
            false,
            0,
            openOptions.userData,
            openOptions.showConfig
        );
    }

    private async startOpenUICtrlAsync(runtimeUIID: number, sourceUIID: number, openOptions: ResolvedOpenUICtrlOptions, queueEntry?: RuntimeUIPopupQueueEntry | null): Promise<IUICtrl> {
        const uiCtrlAssetName = openOptions.showConfig.prefabPath;
        const bundleName = openOptions.showConfig.bundleName;
        if (!uiCtrlAssetName) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }

        const assetPath = `${bundleName || "resources"}_${uiCtrlAssetName}`;
        this.markPendingPopupQueue(runtimeUIID, queueEntry);
        this.traceUIEvent("ui.open.request", {
            assetName: uiCtrlAssetName,
            assetPath,
            bundleName: bundleName || "resources",
            groupName: openOptions.uiGroup.name,
            layer: openOptions.showConfig.layer,
            sourceUIId: sourceUIID,
            uiId: runtimeUIID,
            uiKind: openOptions.showConfig.uiKind
        });
        const uiCtrlInstanceObject = this._instancePool.spawn(assetPath);
        if (uiCtrlInstanceObject) {
            return this.internalOpenUICtrl(
                runtimeUIID,
                sourceUIID,
                assetPath,
                openOptions.uiGroup,
                uiCtrlInstanceObject.target,
                openOptions.pauseCoveredUICtrl,
                false,
                0,
                openOptions.userData,
                openOptions.showConfig
            );
        }

        const loadSerialId = this._nextLoadSerialId++;
        const targetLayer = resolveUILayerName(openOptions.showConfig.layer, openOptions.showConfig.uiKind)
            ?? this.tryParseLayerName(openOptions.uiGroup.name);
        this._uiCtrlBeingLoadedMap.set(runtimeUIID, assetPath);
        this._uiCtrlLoadingSourceMap.set(runtimeUIID, sourceUIID);
        this._uiCtrlLoadingSerialMap.set(runtimeUIID, loadSerialId);
        this._uiCtrlLoadingLayerMap.set(runtimeUIID, targetLayer);
        const showData = OpenUICtrlInfo.create(runtimeUIID, openOptions.uiGroup, openOptions.pauseCoveredUICtrl, openOptions.userData, openOptions.showConfig, sourceUIID, loadSerialId);

        const loadPromise = (async (): Promise<IUICtrl> => {
            let handle;
            try {
                handle = await this._assetManager.loadPrefabAsync(bundleName, uiCtrlAssetName);
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                this.loadAssetFailureCallback(assetPath, FLLoadAssetStatus.AssetError, errorMessage, showData);
                const ex = new FlFrameworkException(`Load UI ctrl failure, asset name ${assetPath}, status ${FLLoadAssetStatus.AssetError}, error message ${errorMessage}.`);
                this.settleLoadingListeners(runtimeUIID, null, ex);
                throw ex;
            }
            const isSucceed = Boolean(handle?.isSucceed);
            const loadedAsset = handle?.asset;
            const loadedDuration = handle?.duration ?? 0;
            const failStatus = handle?.status ?? FLLoadAssetStatus.AssetError;
            const failMsg = handle?.error?.message ?? "Load UI ctrl failure.";
            this.releaseAssetHandleSafely(handle);
            if (isSucceed) {
                const uiCtrl = this.loadAssetSuccessCallback(runtimeUIID, assetPath, loadedAsset, loadedDuration, showData);
                if (uiCtrl) {
                    this.settleLoadingListeners(runtimeUIID, uiCtrl, null);
                    return uiCtrl;
                }
                const cancelEx = new FlFrameworkException(`UI ctrl ${runtimeUIID} open was cancelled.`);
                this.settleLoadingListeners(runtimeUIID, null, cancelEx);
                throw cancelEx;
            }
            this.loadAssetFailureCallback(assetPath, failStatus, failMsg, showData);
            const failEx = new FlFrameworkException(`Load UI ctrl failure, asset name ${assetPath}, status ${failStatus}, error message ${failMsg}.`);
            this.settleLoadingListeners(runtimeUIID, null, failEx);
            throw failEx;
        })();

        this._uiCtrlLoadingPromiseMap.set(runtimeUIID, loadPromise);
        try {
            return await loadPromise;
        } finally {
            if (this._uiCtrlLoadingPromiseMap.get(runtimeUIID) === loadPromise) {
                this._uiCtrlLoadingPromiseMap.delete(runtimeUIID);
            }
        }
    }

    private resolveOpenUICtrlOptions(
        showConfig: UIShowConfig,
        uiGroupNameOrOptions?: string | OpenUICtrlOptions,
        legacyUserData?: Object,
        legacyPauseCoveredUICtrl?: boolean
    ): ResolvedOpenUICtrlOptions {
        const normalizedShowConfig = normalizeUIShowConfig(showConfig);
        if (typeof uiGroupNameOrOptions === "string") {
            const resolvedShowConfig = {
                ...normalizedShowConfig,
                pauseCovered: legacyPauseCoveredUICtrl ?? resolvePauseCoveredUICtrl(normalizedShowConfig)
            };
            return {
                uiGroup: this.getRequiredUIGroup(uiGroupNameOrOptions),
                userData: legacyUserData,
                pauseCoveredUICtrl: resolvedShowConfig.pauseCovered ?? false,
                showConfig: resolvedShowConfig
            };
        }

        const options = uiGroupNameOrOptions ?? {};
        const resolvedShowConfig = normalizeUIShowConfig(showConfig, {
            layer: options.targetLayer,
            maskPolicy: options.maskPolicyOverride,
            modalPolicy: options.modalPolicyOverride,
            closePolicy: options.closePolicyOverride,
            navigationPolicy: options.navigationPolicyOverride,
            pauseCovered: options.pauseCoveredUICtrl
        });
        const resolvedLayer = resolvedShowConfig.layer;
        const resolvedGroupName = options.uiGroupName ?? this.inferUIGroupNameByLayer(resolvedLayer);
        return {
            uiGroup: this.getRequiredUIGroup(resolvedGroupName, resolvedLayer),
            userData: options.userData,
            pauseCoveredUICtrl: resolvedShowConfig.pauseCovered ?? false,
            showConfig: resolvedShowConfig
        };
    }

    private inferUIGroupNameByLayer(layer?: UILayerName): string | null {
        return getUILayerGroupName(layer) ?? null;
    }

    private getRequiredUIGroup(uiGroupName?: string | null, layer?: UILayerName): UIGroup {
        if (!uiGroupName) {
            throw new FlFrameworkException("UI group name is invalid. Pass uiGroupName explicitly or configure UIShowConfig.layer/uiKind.");
        }

        const uiGroup = <UIGroup>this.getUIGroup(uiGroupName);
        if (!uiGroup) {
            if (layer) {
                throw new FlFrameworkException(`UI group inferred from layer ${layer} is not exist.`);
            }

            throw new FlFrameworkException(`UI group ${uiGroupName} is not exist.`);
        }

        return uiGroup;
    }

    private buildUICtrlCreateContext(UIID: number, sourceUIID: number, uiFormAssetName: string, showConfig?: UIShowConfig | null): IUICtrlCreateContext {
        if (showConfig) {
            return {
                UIID,
                sourceUIID,
                uiCtrlAssetName: uiFormAssetName,
                bundleName: showConfig.bundleName || "resources",
                prefabPath: showConfig.prefabPath || uiFormAssetName,
                uiKind: showConfig.uiKind,
                layer: resolveUILayerName(showConfig.layer, showConfig.uiKind),
                maskPolicy: cloneMaskPolicy(showConfig.maskPolicy),
                modalPolicy: cloneModalPolicy(showConfig.modalPolicy),
                closePolicy: cloneClosePolicy(showConfig.closePolicy),
                runtimeFeatures: showConfig.runtimeFeatures ? { ...showConfig.runtimeFeatures } : undefined,
                navigationPolicy: cloneUINavigationPolicy(showConfig.navigationPolicy)
            };
        }

        try {
            const resolvedShowConfig = normalizeUIShowConfig(this._uiCtrlHelper.getUICtrlShowConfig(UIID));
            return {
                UIID,
                sourceUIID,
                uiCtrlAssetName: uiFormAssetName,
                bundleName: resolvedShowConfig?.bundleName || "resources",
                prefabPath: resolvedShowConfig?.prefabPath || uiFormAssetName,
                uiKind: resolvedShowConfig?.uiKind,
                layer: resolveUILayerName(resolvedShowConfig?.layer, resolvedShowConfig?.uiKind),
                maskPolicy: cloneMaskPolicy(resolvedShowConfig?.maskPolicy),
                modalPolicy: cloneModalPolicy(resolvedShowConfig?.modalPolicy),
                closePolicy: cloneClosePolicy(resolvedShowConfig?.closePolicy),
                runtimeFeatures: resolvedShowConfig?.runtimeFeatures ? { ...resolvedShowConfig.runtimeFeatures } : undefined,
                navigationPolicy: cloneUINavigationPolicy(resolvedShowConfig?.navigationPolicy)
            };
        } catch {
            return {
                UIID,
                sourceUIID,
                uiCtrlAssetName: uiFormAssetName,
                bundleName: "resources",
                prefabPath: uiFormAssetName,
                uiKind: UIKind.Page,
                layer: UILayerName.Page
            };
        }
    }

    private refreshModalState(): void {
        const layerStateMap = this._modalCoordinator.buildLayerState(this._uiGroupMap.values(), (uiCtrl) => this.resolveRuntimeShowConfig(uiCtrl));
        for (const uiGroup of this._uiGroupMap.values()) {
            const layer = this.resolveLayerForGroup(uiGroup);
            const layerState = layer ? layerStateMap.get(layer) : undefined;
            this.applyModalPauseToGroup(uiGroup, Boolean(layerState?.isPausedByModal));
        }

        const loadedUICtrls = this.getAllLoadedUICtrls();
        const aliveUICtrlSet = new Set<IUICtrl>(loadedUICtrls);
        for (const uiCtrl of loadedUICtrls) {
            const showConfig = this.resolveRuntimeShowConfig(uiCtrl);
            const layer = resolveUILayerName(showConfig?.layer, showConfig?.uiKind) ?? this.tryParseLayerName(uiCtrl.uiGroup?.name);
            const layerState = layer ? layerStateMap.get(layer) : undefined;
            const nextState: AppliedUIModalState = {
                coveredByModal: Boolean(layerState?.isCoveredByModal),
                heavyEffectsSuspended: Boolean(layerState?.isHeavyEffectsSuspended)
            };
            const previousState = this._uiCtrlAppliedModalStateMap.get(uiCtrl) ?? {
                coveredByModal: false,
                heavyEffectsSuspended: false
            };

            if (!previousState.coveredByModal && nextState.coveredByModal) {
                uiCtrl.onCoveredByModal?.(layerState);
            } else if (previousState.coveredByModal && !nextState.coveredByModal) {
                uiCtrl.onUncoveredByModal?.(layerState);
            }

            if (!previousState.heavyEffectsSuspended && nextState.heavyEffectsSuspended) {
                uiCtrl.onSuspendHeavyEffects?.();
            } else if (previousState.heavyEffectsSuspended && !nextState.heavyEffectsSuspended) {
                uiCtrl.onResumeHeavyEffects?.();
            }

            if (nextState.coveredByModal || nextState.heavyEffectsSuspended) {
                this._uiCtrlAppliedModalStateMap.set(uiCtrl, nextState);
            } else {
                this._uiCtrlAppliedModalStateMap.delete(uiCtrl);
            }
        }

        for (const uiCtrl of [...this._uiCtrlAppliedModalStateMap.keys()]) {
            if (!aliveUICtrlSet.has(uiCtrl)) {
                this._uiCtrlAppliedModalStateMap.delete(uiCtrl);
            }
        }

        this._freezeCoordinator.reconcile(
            loadedUICtrls,
            layerStateMap,
            (uiCtrl) => this.resolveRuntimeShowConfig(uiCtrl),
            this._uiFreezeBackend
        );
    }

    private notifyFreezeSessionStarted(uiCtrl: IUICtrl, session: unknown): void {
        this.traceUIEvent("ui.freeze.started", {
            assetName: uiCtrl.uiCtrlAssetName,
            groupName: uiCtrl.uiGroup?.name,
            hasSession: session != null,
            uiId: uiCtrl.UIID
        });
        try {
            uiCtrl.onFreezeStart?.(session);
        } catch {
        }
    }

    private notifyFreezeSessionEnded(uiCtrl: IUICtrl, session: unknown): void {
        this.traceUIEvent("ui.freeze.ended", {
            assetName: uiCtrl.uiCtrlAssetName,
            groupName: uiCtrl.uiGroup?.name,
            hasSession: session != null,
            uiId: uiCtrl.UIID
        });
        try {
            uiCtrl.onFreezeEnd?.(session);
        } catch {
        }
    }

    private resolveRuntimeShowConfig(uiCtrl: IUICtrl): UIShowConfig | null {
        if (!uiCtrl) {
            return null;
        }

        const runtimeConfig = this._uiCtrlRuntimeConfigMap.get(uiCtrl);
        if (runtimeConfig) {
            return runtimeConfig;
        }

        try {
            return normalizeUIShowConfig(this._uiCtrlHelper.getUICtrlShowConfig(uiCtrl.UIID));
        } catch {
            return null;
        }
    }

    private resolveLayerForGroup(uiGroup: UIGroup): UILayerName | undefined {
        if (!uiGroup) {
            return undefined;
        }

        const currentUICtrl = uiGroup.currentUICtrl;
        const currentShowConfig = currentUICtrl ? this.resolveRuntimeShowConfig(currentUICtrl) : null;
        const resolvedFromCtrl = currentUICtrl
            ? resolveUILayerName(currentShowConfig?.layer, currentShowConfig?.uiKind)
            : undefined;
        return resolvedFromCtrl ?? this.tryParseLayerName(uiGroup.name);
    }

    private applyModalPauseToGroup(uiGroup: UIGroup, shouldPause: boolean): void {
        const groupName = uiGroup.name;
        if (shouldPause) {
            if (!this._modalPauseBaselineMap.has(groupName)) {
                this._modalPauseBaselineMap.set(groupName, uiGroup.pause);
            }
            if (!uiGroup.pause) {
                uiGroup.pause = true;
            }
            return;
        }

        if (!this._modalPauseBaselineMap.has(groupName)) {
            return;
        }

        const baselinePause = this._modalPauseBaselineMap.get(groupName) ?? false;
        this._modalPauseBaselineMap.delete(groupName);
        if (uiGroup.pause !== baselinePause) {
            uiGroup.pause = baselinePause;
        }
    }

    private restoreModalPausedGroups(): void {
        for (const [groupName, baselinePause] of this._modalPauseBaselineMap) {
            const uiGroup = this._uiGroupMap.get(groupName);
            if (uiGroup && uiGroup.pause !== baselinePause) {
                uiGroup.pause = baselinePause;
            }
        }
        this._modalPauseBaselineMap.clear();
    }

    private tryParseLayerName(name?: string | null): UILayerName | undefined {
        return parseUILayerName(name);
    }

    private prepareDuplicateOpen(sourceUIID: number, openOptions: ResolvedOpenUICtrlOptions): IUICtrl | null {
        const duplicatePolicy = openOptions.showConfig.navigationPolicy?.duplicatePolicy ?? UIDuplicateOpenPolicy.Reject;
        const loadingRuntimeId = this.findLoadingRuntimeUIIDBySourceUIID(sourceUIID);
        if (loadingRuntimeId !== null && duplicatePolicy !== UIDuplicateOpenPolicy.StackNew) {
            if (duplicatePolicy === UIDuplicateOpenPolicy.ReplaceExisting) {
                this.closeUICtrl(loadingRuntimeId, openOptions.userData);
            } else {
                throw new FlFrameworkException(`UI ctrl ${sourceUIID} is loading.`);
            }
        }

        const existingUICtrl = this.getLoadedUICtrlsBySourceUIID(sourceUIID)[0] ?? null;
        if (!existingUICtrl) {
            if (!openOptions.showConfig.navigationPolicy?.popupMergeKey) {
                const queuedEntry = this.findQueuedPopupBySourceUIID(sourceUIID);
                if (queuedEntry) {
                    if (duplicatePolicy === UIDuplicateOpenPolicy.Reject) {
                        throw new FlFrameworkException(`UI ctrl ${sourceUIID} is already exist.`);
                    }
                    if (duplicatePolicy === UIDuplicateOpenPolicy.ReplaceExisting) {
                        this.cancelQueuedPopupEntry(queuedEntry, "ui.popup.replaced");
                    }
                }
            }
            return null;
        }

        switch (duplicatePolicy) {
            case UIDuplicateOpenPolicy.Reject:
                throw new FlFrameworkException(`UI ctrl ${sourceUIID} is already exist.`);
            case UIDuplicateOpenPolicy.FocusExisting:
                this.activeUICtrl(existingUICtrl, openOptions.userData);
                this.traceUIEvent("ui.open.duplicate.focus", {
                    assetName: existingUICtrl.uiCtrlAssetName,
                    duplicatePolicy,
                    groupName: existingUICtrl.uiGroup?.name,
                    sourceUIId: sourceUIID,
                    uiId: existingUICtrl.UIID
                });
                return existingUICtrl;
            case UIDuplicateOpenPolicy.ReplaceExisting:
                this.closeUICtrl(existingUICtrl, openOptions.userData);
                this.drainRecycleQueue();
                this.traceUIEvent("ui.open.duplicate.replace", {
                    assetName: existingUICtrl.uiCtrlAssetName,
                    duplicatePolicy,
                    groupName: existingUICtrl.uiGroup?.name,
                    sourceUIId: sourceUIID,
                    uiId: existingUICtrl.UIID
                });
                return null;
            case UIDuplicateOpenPolicy.StackNew:
                this.traceUIEvent("ui.open.duplicate.stack_new", {
                    assetName: existingUICtrl.uiCtrlAssetName,
                    duplicatePolicy,
                    groupName: existingUICtrl.uiGroup?.name,
                    sourceUIId: sourceUIID,
                    uiId: existingUICtrl.UIID
                });
                return null;
            default:
                throw new FlFrameworkException(`UI ctrl ${sourceUIID} duplicate policy ${duplicatePolicy} is invalid.`);
        }
    }

    private createRuntimeUIIDForOpen(sourceUIID: number, openOptions: ResolvedOpenUICtrlOptions): number {
        const duplicatePolicy = openOptions.showConfig.navigationPolicy?.duplicatePolicy ?? UIDuplicateOpenPolicy.Reject;
        if (
            duplicatePolicy !== UIDuplicateOpenPolicy.StackNew
            || (!this.hasUICtrl(sourceUIID) && !this.isSourceUIIDLoading(sourceUIID) && !this.isSourceUIIDQueued(sourceUIID))
        ) {
            return sourceUIID;
        }

        return this.allocateStackedRuntimeUIID();
    }

    private allocateStackedRuntimeUIID(): number {
        while (
            this.hasUICtrl(this._nextStackedRuntimeUIID)
            || this.isLoadingUICtrl(this._nextStackedRuntimeUIID)
            || this.isRuntimeUIIDQueued(this._nextStackedRuntimeUIID)
        ) {
            this._nextStackedRuntimeUIID -= 1;
        }

        return this._nextStackedRuntimeUIID--;
    }

    private resolveSourceUIID(uiCtrl: IUICtrl): number {
        if (!uiCtrl) {
            return 0;
        }

        return this._uiCtrlSourceUIIDMap.get(uiCtrl) ?? uiCtrl.UIID;
    }

    private isSourceUIIDLoading(sourceUIID: number): boolean {
        return this.findLoadingRuntimeUIIDBySourceUIID(sourceUIID) !== null;
    }

    private findLoadingRuntimeUIIDBySourceUIID(sourceUIID: number): number | null {
        for (const [runtimeUIID, loadingSourceUIID] of this._uiCtrlLoadingSourceMap.entries()) {
            if (loadingSourceUIID === sourceUIID) {
                return runtimeUIID;
            }
        }

        return null;
    }

    private settleLoadingListeners(runtimeUIID: number, uiCtrl: IUICtrl | null, error: unknown): void {
        const listeners = this._uiCtrlLoadingListenersMap.get(runtimeUIID);
        if (!listeners || listeners.length === 0) {
            return;
        }
        this._uiCtrlLoadingListenersMap.delete(runtimeUIID);
        for (const listener of listeners) {
            if (uiCtrl) {
                listener.resolve(uiCtrl);
            } else {
                listener.reject(error ?? new FlFrameworkException(`UI ctrl ${runtimeUIID} failed to open.`));
            }
        }
    }

    private releaseAssetHandleSafely(handle: unknown): void {
        if (handle && typeof (handle as { clear?: unknown }).clear === "function") {
            try {
                ReferencePool.release(handle as any);
            } catch {
                // Ignore plain non-pooled mock handles in unit tests.
            }
        }
    }

    private getLoadedUICtrlsBySourceUIID(sourceUIID: number): IUICtrl[] {
        return this.getAllLoadedUICtrls()
            .filter((uiCtrl) => this.resolveSourceUIID(uiCtrl) === sourceUIID)
            .sort((a, b) => this.compareTopmostUICtrl(a, b));
    }

    private markPendingPopupQueue(runtimeUIID: number, queueEntry?: RuntimeUIPopupQueueEntry | null): void {
        if (!queueEntry) {
            this._uiCtrlPendingPopupQueueMap.delete(runtimeUIID);
            return;
        }

        this._uiCtrlPendingPopupQueueMap.set(runtimeUIID, {
            enqueuedAt: queueEntry.enqueuedAt,
            expiresAt: queueEntry.expiresAt,
            queueId: queueEntry.queueId
        });
    }

    private trySchedulePopupOpen(
        sourceUIID: number,
        runtimeUIID: number,
        openOptions: ResolvedOpenUICtrlOptions
    ): { scheduled: boolean; uiCtrl?: IUICtrl; entry?: RuntimeUIPopupQueueEntry } {
        if (!this.shouldSchedulePopupOpen(openOptions.showConfig)) {
            return { scheduled: false };
        }

        this.dropExpiredPopupQueueEntries();
        const navigationPolicy = openOptions.showConfig.navigationPolicy;
        const popupMergeKey = navigationPolicy?.popupMergeKey;
        if (popupMergeKey) {
            const loadedMergedPopup = this.findLoadedPopupByMergeKey(popupMergeKey);
            if (loadedMergedPopup) {
                this.activeUICtrl(loadedMergedPopup, openOptions.userData);
                this.traceUIEvent("ui.popup.merge.loaded", {
                    mergeKey: popupMergeKey,
                    sourceUIId: sourceUIID,
                    uiId: loadedMergedPopup.UIID
                });
                return { scheduled: true, uiCtrl: loadedMergedPopup };
            }

            const queuedMergedPopup = this.findQueuedPopupByMergeKey(popupMergeKey);
            if (queuedMergedPopup) {
                this.traceUIEvent("ui.popup.merge.queued", {
                    mergeKey: popupMergeKey,
                    queueId: queuedMergedPopup.queueId,
                    sourceUIId: sourceUIID,
                    uiId: queuedMergedPopup.runtimeUIID
                });
                return { scheduled: true, entry: queuedMergedPopup };
            }
        }

        const topPopup = this.getTopmostLayerUICtrl(UILayerName.Popup);
        const hasLoadingPopup = this.hasLoadingPopupInLayer();
        if (!topPopup && !hasLoadingPopup && !this._isProcessingPopupQueue) {
            return { scheduled: false };
        }

        if (topPopup && !hasLoadingPopup) {
            const topPolicy = this.resolveRuntimeShowConfig(topPopup)?.navigationPolicy;
            const sameMutexGroup = navigationPolicy?.popupMutexGroup
                && topPolicy?.popupMutexGroup
                && navigationPolicy.popupMutexGroup === topPolicy.popupMutexGroup;
            const newPriority = navigationPolicy?.popupPriority ?? 0;
            const topPriority = topPolicy?.popupPriority ?? 0;
            if (sameMutexGroup && navigationPolicy?.popupInterruptLowerPriority === true && newPriority > topPriority) {
                this.traceUIEvent("ui.popup.interrupt", {
                    mutexGroup: navigationPolicy.popupMutexGroup,
                    sourceUIId: sourceUIID,
                    targetUIId: topPopup.UIID,
                    targetPriority: topPriority,
                    uiId: runtimeUIID,
                    uiPriority: newPriority
                });
                this._isInterruptingPopup = true;
                try {
                    this.closeUICtrl(topPopup, {
                        by: runtimeUIID,
                        reason: "popup-interrupt"
                    });
                    this.drainRecycleQueue();
                } finally {
                    this._isInterruptingPopup = false;
                }
                return { scheduled: false };
            }
        }

        const now = Date.now();
        const expireMs = navigationPolicy?.popupExpireMs ?? 0;
        const entry: RuntimeUIPopupQueueEntry = {
            enqueuedAt: now,
            expiresAt: expireMs > 0 ? now + expireMs : null,
            listeners: [],
            openOptions,
            queueId: this._nextPopupQueueId++,
            runtimeUIID,
            sourceUIID
        };
        this._popupQueue.push(entry);
        this._popupQueue.sort((a, b) => this.comparePopupQueueEntries(a, b));
        this.traceUIEvent("ui.popup.queued", {
            expiresAt: entry.expiresAt,
            mutexGroup: navigationPolicy?.popupMutexGroup ?? null,
            priority: navigationPolicy?.popupPriority ?? 0,
            queueId: entry.queueId,
            sourceUIId: sourceUIID,
            uiId: runtimeUIID
        });
        return { scheduled: true, entry };
    }

    private shouldSchedulePopupOpen(showConfig: UIShowConfig): boolean {
        if (showConfig.navigationPolicy?.popupQueue === false) {
            return false;
        }

        return showConfig.uiKind === UIKind.Popup
            || showConfig.layer === UILayerName.Popup
            || showConfig.navigationPolicy?.intent === UINavigationIntent.Popup;
    }

    private comparePopupQueueEntries(a: RuntimeUIPopupQueueEntry, b: RuntimeUIPopupQueueEntry): number {
        const aPolicy = a.openOptions.showConfig.navigationPolicy;
        const bPolicy = b.openOptions.showConfig.navigationPolicy;
        return (bPolicy?.popupPriority ?? 0) - (aPolicy?.popupPriority ?? 0)
            || a.enqueuedAt - b.enqueuedAt
            || a.queueId - b.queueId;
    }

    private findLoadedPopupByMergeKey(popupMergeKey: string): IUICtrl | null {
        return this.getLayerUICtrlsTopFirst(UILayerName.Popup)
            .find((uiCtrl) => this.resolveRuntimeShowConfig(uiCtrl)?.navigationPolicy?.popupMergeKey === popupMergeKey) ?? null;
    }

    private findQueuedPopupByMergeKey(popupMergeKey: string): RuntimeUIPopupQueueEntry | null {
        return this._popupQueue.find((entry) => entry.openOptions.showConfig.navigationPolicy?.popupMergeKey === popupMergeKey) ?? null;
    }

    private findQueuedPopupBySourceUIID(sourceUIID: number): RuntimeUIPopupQueueEntry | null {
        return this._popupQueue.find((entry) => entry.sourceUIID === sourceUIID) ?? null;
    }

    private isSourceUIIDQueued(sourceUIID: number): boolean {
        return this._popupQueue.some((entry) => entry.sourceUIID === sourceUIID);
    }

    private isRuntimeUIIDQueued(runtimeUIID: number): boolean {
        return this._popupQueue.some((entry) => entry.runtimeUIID === runtimeUIID);
    }

    private hasLoadingPopupInLayer(): boolean {
        if (this._uiCtrlLoadingLayerMap.size <= 0) {
            return false;
        }
        for (const layer of this._uiCtrlLoadingLayerMap.values()) {
            if (layer === UILayerName.Popup) {
                return true;
            }
        }
        return false;
    }

    private hasAnyLoadedLayerUICtrl(layer: UILayerName): boolean {
        const groups = this._uiGroupList;
        for (let i = 0; i < groups.length; i++) {
            const group = groups[i];
            if (group.uiCtrlCount <= 0) {
                continue;
            }
            const top = group.currentUICtrl;
            if (top && this.getUICtrlLayer(top) === layer) {
                return true;
            }
            if (group.uiCtrlCount > 1 && group.internalSomeUICtrl((ctrl) => this.getUICtrlLayer(ctrl) === layer)) {
                return true;
            }
        }
        return false;
    }

    private clearLoadingTrackingForUIID(uiId: number): void {
        this._uiCtrlBeingLoadedMap.delete(uiId);
        this._uiCtrlLoadingSourceMap.delete(uiId);
        this._uiCtrlLoadingSerialMap.delete(uiId);
        this._uiCtrlLoadingLayerMap.delete(uiId);
    }

    private cancelQueuedPopupByUIID(uiId: number): boolean {
        const index = this._popupQueue.findIndex((entry) => entry.runtimeUIID === uiId || entry.sourceUIID === uiId);
        if (index < 0) {
            return false;
        }
        const [entry] = this._popupQueue.splice(index, 1);
        this.rejectPopupQueueEntry(entry, new FlFrameworkException(`Queued popup ${entry.runtimeUIID} was cancelled.`), "ui.popup.cancelled");
        return true;
    }

    private cancelQueuedPopupEntry(targetEntry: RuntimeUIPopupQueueEntry, eventName: string): void {
        const index = this._popupQueue.indexOf(targetEntry);
        if (index >= 0) {
            this._popupQueue.splice(index, 1);
        }
        this.rejectPopupQueueEntry(targetEntry, new FlFrameworkException(`Queued popup ${targetEntry.runtimeUIID} was cancelled.`), eventName);
    }

    private dropExpiredPopupQueueEntries(): void {
        const len = this._popupQueue.length;
        if (len <= 0) {
            return;
        }

        let now = -1;
        let hasExpired = false;
        for (let i = 0; i < len; i += 1) {
            const exp = this._popupQueue[i].expiresAt;
            if (exp != null) {
                if (now < 0) {
                    now = Date.now();
                }
                if (exp <= now) {
                    hasExpired = true;
                    break;
                }
            }
        }
        if (!hasExpired) {
            return;
        }

        let writeIndex = 0;
        for (let i = 0; i < len; i += 1) {
            const entry = this._popupQueue[i];
            if (entry.expiresAt != null && entry.expiresAt <= now) {
                this.rejectPopupQueueEntry(entry, new FlFrameworkException(`Queued popup ${entry.runtimeUIID} expired.`), "ui.popup.expired");
            } else {
                this._popupQueue[writeIndex++] = entry;
            }
        }
        this._popupQueue.length = writeIndex;
    }

    private processPopupQueue(): void {
        if (this._isShutdown || this._isProcessingPopupQueue || this._isInterruptingPopup || this._popupQueue.length <= 0) {
            return;
        }
        if (this.hasAnyLoadedLayerUICtrl(UILayerName.Popup) || this.hasLoadingPopupInLayer()) {
            return;
        }

        this.dropExpiredPopupQueueEntries();
        const entry = this._popupQueue.shift();
        if (!entry) {
            return;
        }

        this._isProcessingPopupQueue = true;
        this.startOpenUICtrlAsync(entry.runtimeUIID, entry.sourceUIID, entry.openOptions, entry)
            .then((uiCtrl) => {
                for (const listener of entry.listeners) {
                    listener.resolve(uiCtrl);
                }
            })
            .catch((error) => {
                for (const listener of entry.listeners) {
                    listener.reject(error);
                }
            })
            .finally(() => {
                this._isProcessingPopupQueue = false;
                this.processPopupQueue();
            });
    }

    private rejectAndClearLoadingListeners(reason: string): void {
        if (this._uiCtrlLoadingListenersMap.size <= 0) {
            return;
        }
        const error = new FlFrameworkException(reason);
        for (const listeners of this._uiCtrlLoadingListenersMap.values()) {
            for (const listener of listeners) {
                listener.reject(error);
            }
        }
        this._uiCtrlLoadingListenersMap.clear();
    }

    private rejectAndClearPopupQueue(reason: string): void {
        if (this._popupQueue.length <= 0) {
            return;
        }

        const error = new FlFrameworkException(`Popup queue cleared: ${reason}.`);
        for (const entry of this._popupQueue.splice(0)) {
            this.rejectPopupQueueEntry(entry, error, "ui.popup.queue_cleared");
        }
    }

    private rejectPopupQueueEntry(entry: RuntimeUIPopupQueueEntry, error: unknown, eventName: string): void {
        this.traceUIEvent(eventName, {
            queueId: entry.queueId,
            reason: error instanceof Error ? error.message : String(error),
            sourceUIId: entry.sourceUIID,
            uiId: entry.runtimeUIID
        }, "warning");
        for (const listener of entry.listeners) {
            listener.reject(error);
        }
    }

    private createDiagnosticsPopupQueueEntries(): IUIDiagnosticsNavigationEntry[] {
        this.dropExpiredPopupQueueEntries();
        return this._popupQueue
            .map((entry, index) => this.createDiagnosticsPopupQueueEntry(entry, index))
            .sort((a, b) => this.compareDiagnosticsNavigationEntries(a, b));
    }

    private createDiagnosticsPopupQueueEntry(entry: RuntimeUIPopupQueueEntry, index: number): IUIDiagnosticsNavigationEntry {
        const showConfig = entry.openOptions.showConfig;
        const navigationPolicy = showConfig.navigationPolicy;
        const layer = resolveUILayerName(showConfig.layer, showConfig.uiKind) ?? null;
        const assetName = `${showConfig.bundleName || "resources"}_${showConfig.prefabPath}`;
        return {
            assetName,
            depthInGroup: -index - 1,
            duplicatePolicy: navigationPolicy?.duplicatePolicy ?? null,
            groupDepth: entry.openOptions.uiGroup.depth,
            groupName: entry.openOptions.uiGroup.name,
            intent: navigationPolicy?.intent ?? null,
            layer,
            openOrder: 0,
            popupEnqueuedAt: entry.enqueuedAt,
            popupExpiresAt: entry.expiresAt,
            popupInterruptLowerPriority: navigationPolicy?.popupInterruptLowerPriority === true,
            popupMergeKey: navigationPolicy?.popupMergeKey ?? null,
            popupMutexGroup: navigationPolicy?.popupMutexGroup ?? null,
            popupPriority: navigationPolicy?.popupPriority ?? null,
            popupQueueId: entry.queueId,
            popupQueued: true,
            routeKey: navigationPolicy?.routeKey ?? null,
            sourceUIId: entry.sourceUIID,
            topInGroup: false,
            uiId: entry.runtimeUIID,
            uiKind: showConfig.uiKind
        };
    }

    private createRuntimeNavigationEntry(sourceUIID: number, policy?: UINavigationPolicy, queueEntry?: RuntimeUIPopupQueueMeta | null): RuntimeUINavigationEntry {
        return {
            duplicatePolicy: policy?.duplicatePolicy ?? null,
            intent: policy?.intent ?? null,
            openOrder: this._nextNavigationOpenOrder++,
            popupEnqueuedAt: queueEntry?.enqueuedAt ?? null,
            popupExpiresAt: queueEntry?.expiresAt ?? null,
            popupInterruptLowerPriority: policy?.popupInterruptLowerPriority === true,
            popupMergeKey: policy?.popupMergeKey ?? null,
            popupMutexGroup: policy?.popupMutexGroup ?? null,
            popupPriority: policy?.popupPriority ?? null,
            popupQueueId: queueEntry?.queueId ?? null,
            popupQueued: queueEntry != null,
            sourceUIID,
            routeKey: policy?.routeKey ?? null
        };
    }

    private createDiagnosticsNavigationEntry(uiCtrl: IUICtrl, uiGroup: UIGroup, depthInGroup: number): IUIDiagnosticsNavigationEntry {
        const showConfig = this.resolveRuntimeShowConfig(uiCtrl);
        const navigationPolicy = showConfig?.navigationPolicy;
        const runtimeEntry = this._uiNavigationEntryMap.get(uiCtrl);
        const layer = resolveUILayerName(showConfig?.layer, showConfig?.uiKind) ?? this.tryParseLayerName(uiGroup.name) ?? null;
        return {
            assetName: uiCtrl.uiCtrlAssetName,
            depthInGroup,
            duplicatePolicy: runtimeEntry?.duplicatePolicy ?? navigationPolicy?.duplicatePolicy ?? null,
            groupDepth: uiGroup.depth,
            groupName: uiGroup.name,
            intent: runtimeEntry?.intent ?? navigationPolicy?.intent ?? null,
            layer,
            openOrder: runtimeEntry?.openOrder ?? 0,
            popupEnqueuedAt: runtimeEntry?.popupEnqueuedAt ?? null,
            popupExpiresAt: runtimeEntry?.popupExpiresAt ?? null,
            popupInterruptLowerPriority: runtimeEntry?.popupInterruptLowerPriority ?? (navigationPolicy?.popupInterruptLowerPriority === true),
            popupMergeKey: runtimeEntry?.popupMergeKey ?? navigationPolicy?.popupMergeKey ?? null,
            popupMutexGroup: runtimeEntry?.popupMutexGroup ?? navigationPolicy?.popupMutexGroup ?? null,
            popupPriority: runtimeEntry?.popupPriority ?? navigationPolicy?.popupPriority ?? null,
            popupQueueId: runtimeEntry?.popupQueueId ?? null,
            popupQueued: runtimeEntry?.popupQueued ?? false,
            routeKey: runtimeEntry?.routeKey ?? navigationPolicy?.routeKey ?? null,
            sourceUIId: runtimeEntry?.sourceUIID ?? this.resolveSourceUIID(uiCtrl),
            topInGroup: uiGroup.currentUICtrl === uiCtrl,
            uiId: uiCtrl.UIID,
            uiKind: showConfig?.uiKind ?? null
        };
    }

    private compareDiagnosticsNavigationEntries(a: IUIDiagnosticsNavigationEntry, b: IUIDiagnosticsNavigationEntry): number {
        return this.getLayerSortOrder(b.layer) - this.getLayerSortOrder(a.layer)
            || b.groupDepth - a.groupDepth
            || b.depthInGroup - a.depthInGroup
            || b.openOrder - a.openOrder
            || a.uiId - b.uiId;
    }

    private compareTopmostUICtrl(a: IUICtrl, b: IUICtrl): number {
        const aSort = this.getUICtrlSortInfo(a);
        const bSort = this.getUICtrlSortInfo(b);
        return bSort.layerOrder - aSort.layerOrder
            || bSort.groupDepth - aSort.groupDepth
            || bSort.depthInGroup - aSort.depthInGroup
            || bSort.openOrder - aSort.openOrder
            || a.UIID - b.UIID;
    }

    private getUICtrlSortInfo(uiCtrl: IUICtrl): { layerOrder: number; groupDepth: number; depthInGroup: number; openOrder: number } {
        const uiGroup = uiCtrl.uiGroup as IUIGroup | null;
        const layer = this.getUICtrlLayer(uiCtrl);
        return {
            depthInGroup: uiCtrl.depthInGroup,
            groupDepth: uiGroup?.depth ?? 0,
            layerOrder: this.getLayerSortOrder(layer),
            openOrder: this._uiNavigationEntryMap.get(uiCtrl)?.openOrder ?? 0
        };
    }

    private getUICtrlLayer(uiCtrl: IUICtrl): UILayerName | undefined {
        const uiGroup = uiCtrl.uiGroup as IUIGroup | null;
        const showConfig = this.resolveRuntimeShowConfig(uiCtrl);
        return resolveUILayerName(showConfig?.layer, showConfig?.uiKind) ?? this.tryParseLayerName(uiGroup?.name);
    }

    private getLayerSortOrder(layer?: UILayerName | null): number {
        return layer ?? 0;
    }

    private isUserCloseAllowed(uiCtrl: IUICtrl, trigger: UIUserCloseTrigger): boolean {
        const closePolicy = this.resolveRuntimeShowConfig(uiCtrl)?.closePolicy;
        if (closePolicy?.allowUserClose === false) {
            return false;
        }

        switch (trigger) {
            case "mask":
                return closePolicy?.closeOnMaskTap === true;
            case "back":
                return closePolicy?.closeOnBackKey === true;
            case "escape":
                return closePolicy?.closeOnEscapeKey === true;
            case "button":
                return closePolicy != null;
            default:
                return false;
        }
    }

    private createPageNavigationOpenOptions(options: OpenUICtrlOptions | undefined, intent: UINavigationIntent): OpenUICtrlOptions {
        return {
            ...options,
            targetLayer: UILayerName.Page,
            navigationPolicyOverride: {
                ...options?.navigationPolicyOverride,
                intent
            }
        };
    }

    private getLayerUICtrlsTopFirst(layer: UILayerName): IUICtrl[] {
        return this.getAllLoadedUICtrls()
            .filter((uiCtrl) => this.getUICtrlLayer(uiCtrl) === layer)
            .sort((a, b) => this.compareTopmostUICtrl(a, b));
    }

    private getTopmostLayerUICtrl(layer: UILayerName): IUICtrl | null {
        return this.getLayerUICtrlsTopFirst(layer)[0] ?? null;
    }

    private popToPageByPredicate(predicate: (uiCtrl: IUICtrl) => boolean, userData?: Object): boolean {
        const pages = this.getLayerUICtrlsTopFirst(UILayerName.Page);
        const targetIndex = pages.findIndex(predicate);
        if (targetIndex < 0) {
            return false;
        }

        this.closeLoadedUICtrls(pages.slice(0, targetIndex), userData);
        return true;
    }

    private closeLoadedUICtrls(uiCtrls: IUICtrl[], userData?: Object): void {
        for (const uiCtrl of uiCtrls) {
            if (this.hasUICtrl(uiCtrl.UIID)) {
                this.closeUICtrl(uiCtrl, userData);
            }
        }
    }

    private ensureUICtrlCanOpen(UIID: number): void {
        if (this.hasUICtrl(UIID)) {
            throw new FlFrameworkException(`UI ctrl ${UIID} is already exist.`);
        }

        if (this.isLoadingUICtrl(UIID)) {
            throw new FlFrameworkException(`UI ctrl ${UIID} is loading.`);
        }
    }

    private rollbackFailedUICtrlOpen(uiGroup: UIGroup, uiCtrl: IUICtrl | null, uiFormInstance: Object, userData: Object): void {
        if (uiCtrl) {
            try {
                if (uiGroup.getUICtrlInfo(uiCtrl)) {
                    uiGroup.removeUICtrl(uiCtrl);
                    uiGroup.refresh();
                }
            } catch {
            }

            try {
                uiCtrl.onClose(this._isShutdown, userData);
            } catch {
            }
        }

        try {
            this._instancePool.unspawn(uiFormInstance);
        } catch {
        }

        try {
            this._instancePool.releaseObject(uiFormInstance);
        } catch {
        }
    }

    /**
     * 清空回收队列，确保 onRecycle/unspawn 不会被跳过。
     */
    private drainRecycleQueue(): void {
        if (this._recycleQueue.size <= 0) {
            return;
        }
        let firstError: unknown = null;
        while (this._recycleQueue.size > 0) {
            const uiCtrl = this._recycleQueue.dequeue();
            if (!uiCtrl) {
                continue;
            }
            try {
                uiCtrl.onRecycle();
            } catch (error) {
                firstError ??= error;
            }
            try {
                this._instancePool?.unspawn(uiCtrl.uiHandler);
            } catch (error) {
                firstError ??= error;
            }
        }
        if (firstError !== null) {
            throw firstError;
        }
    }

    private createAssetScopeSafely(name: string): IAssetScope | null {
        const assetManager = this._assetManager as IFLAssetModule & {
            createAssetScope?: (scopeName: string) => IAssetScope;
        };
        if (typeof assetManager?.createAssetScope !== "function") {
            return null;
        }

        return assetManager.createAssetScope(name);
    }

    private retainLoadedAssetSafely(asset: Object, scope: IAssetScope | null): void {
        if (!asset || !scope) {
            return;
        }

        const assetManager = this._assetManager as IFLAssetModule & {
            retainLoadedAsset?: (assetOrKey: Object | string, scopeOrId: IAssetScope | string) => unknown;
        };
        if (typeof assetManager?.retainLoadedAsset !== "function") {
            return;
        }

        assetManager.retainLoadedAsset(asset, scope);
    }

    private disposeAssetScopeSafely(scope: IAssetScope | null | undefined): void {
        if (!scope || scope.isDisposed) {
            return;
        }

        scope.dispose();
    }

    private disposeUICtrlSessionScope(uiCtrl: IUICtrl | null | undefined, fallbackScope?: IAssetScope | null): void {
        if (!uiCtrl) {
            this.disposeAssetScopeSafely(fallbackScope ?? null);
            return;
        }

        const sessionScope = this._uiCtrlSessionScopeMap.get(uiCtrl) ?? fallbackScope ?? null;
        this._uiCtrlSessionScopeMap.delete(uiCtrl);
        this.disposeAssetScopeSafely(sessionScope);
    }

    private traceUIEvent(
        name: string,
        data: Readonly<Record<string, unknown>>,
        severity: "info" | "warning" | "error" = "info"
    ): void {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        recordRuntimeProfilerTimelineEvent({
            category: "ui",
            data,
            name,
            ownerId: String(data.uiId ?? data.groupName ?? data.assetName ?? name),
            ownerType: data.uiId != null ? "ui" : "ui-group",
            severity,
            source: "UIModule",
            tags: ["ui"]
        });
    }

}

function cloneMaskPolicy(policy?: UIMaskPolicy): UIMaskPolicy | undefined {
    return policy ? { ...policy } : undefined;
}

function cloneModalPolicy(policy?: UIModalPolicy): UIModalPolicy | undefined {
    return policy
        ? {
            ...policy,
            affectLayers: policy.affectLayers ? [...policy.affectLayers] : undefined
        }
        : undefined;
}

function cloneClosePolicy(policy?: UIClosePolicy): UIClosePolicy | undefined {
    return policy ? { ...policy } : undefined;
}

function contextToShowConfig(context: IUICtrlCreateContext): UIShowConfig {
    return normalizeUIShowConfig({
        bundleName: context.bundleName || "resources",
        prefabPath: context.prefabPath || context.uiCtrlAssetName,
        uiKind: context.uiKind ?? UIKind.Page,
        layer: context.layer,
        maskPolicy: cloneMaskPolicy(context.maskPolicy),
        modalPolicy: cloneModalPolicy(context.modalPolicy),
        closePolicy: cloneClosePolicy(context.closePolicy),
        runtimeFeatures: context.runtimeFeatures ? { ...context.runtimeFeatures } : undefined,
        navigationPolicy: cloneUINavigationPolicy(context.navigationPolicy)
    });
}
