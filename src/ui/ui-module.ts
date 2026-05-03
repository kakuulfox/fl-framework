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
import { recordRuntimeProfilerTimelineEvent } from "../base/fl-runtime-profiler-trace";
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
import { IUIDiagnosticsCtrlInfo, IUIDiagnosticsGroupInfo, IUIDiagnosticsSnapshot } from "./i-ui-diagnostics-snapshot";
import { IUIFreezeBackend } from "./i-ui-freeze-backend";
import { IUIGroup } from "./i-ui-group";
import { IUIGroupHelper } from "./i-ui-group-helper";
import { IUIModule, OpenUICtrlOptions } from "./i-ui-module";
import { OpenUICtrlInfo } from "./open-ui-ctrl-info";
import { UICtrlInstanceObject } from "./ui-ctrl-instance-object";
import { UIGroup } from "./ui-group";
import { UIFreezeCoordinator } from "./ui-freeze-coordinator";
import { UIModalCoordinator } from "./ui-modal-coordinator";
import {
    normalizeUIShowConfig,
    resolveDefaultPauseCoveredUIForm,
    resolveUILayerName,
    UIClosePolicy,
    UILayerName,
    UIMaskPolicy,
    UIModalPolicy,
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
    userData: Object;

    /**
     * 是否暂停被覆盖界面。
     */
    pauseCoveredUIForm: boolean;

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

export class UIModule extends FLFrameworkModule implements IUIModule {

    private readonly _uiGroupMap: Map<string, UIGroup>;
    private readonly _uiCtrlBeingLoadedMap: Map<number, string>;
    private readonly _uiCtrlToReleaseOnLoadSet: Set<number>;
    private readonly _uiCtrlSessionScopeMap: Map<IUICtrl, IAssetScope>;
    private readonly _uiCtrlRuntimeConfigMap: Map<IUICtrl, UIShowConfig>;
    private readonly _uiCtrlAppliedModalStateMap: Map<IUICtrl, AppliedUIModalState>;
    private readonly _modalPauseBaselineMap: Map<string, boolean>;
    private readonly _recycleQueue: Queue<IUICtrl>;
    private readonly _freezeCoordinator: UIFreezeCoordinator;
    private readonly _modalCoordinator: UIModalCoordinator;
    private _objectPoolManager: IObjectPoolModule;
    private _assetManager: IFLAssetModule;
    private _uiFreezeBackend: IUIFreezeBackend | null;
    private _instancePool: IObjectPool<UICtrlInstanceObject>;
    private _uiCtrlHelper: IUICtrlHelper;
    private _isShutdown: boolean;

    private _openUICtrlSuccessEventHandler: FCEventHandler<OpenUICtrlSuccessEventArgs>;
    private _openUICtrlFailureEventHandler: FCEventHandler<OpenUICtrlFailureEventArgs>;
    private _openUICtrlUpdateEventHandler: FCEventHandler<OpenUICtrlUpdateEventArgs>;
    private _openUICtrlDependencyAssetEventHandler: FCEventHandler<OpenUICtrlDependencyAssetEventArgs>;
    private _closeUICtrlCompleteEventHandler: FCEventHandler<CloseUICtrlCompleteEventArgs>;

    constructor() {
        super();
        this._uiGroupMap = new Map();
        this._uiCtrlBeingLoadedMap = new Map();
        this._uiCtrlToReleaseOnLoadSet = new Set();
        this._uiCtrlSessionScopeMap = new Map();
        this._uiCtrlRuntimeConfigMap = new Map();
        this._uiCtrlAppliedModalStateMap = new Map();
        this._modalPauseBaselineMap = new Map();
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
        this._objectPoolManager = null;
        this._assetManager = null;
        this._uiFreezeBackend = null;
        this._uiCtrlHelper = null;
        this._instancePool = null;
        this._isShutdown = false;
        this._openUICtrlSuccessEventHandler = new FCEventHandler<OpenUICtrlSuccessEventArgs>();
        this._openUICtrlFailureEventHandler = new FCEventHandler<OpenUICtrlFailureEventArgs>();
        this._openUICtrlUpdateEventHandler = new FCEventHandler<OpenUICtrlUpdateEventArgs>();
        this._openUICtrlDependencyAssetEventHandler = new FCEventHandler<OpenUICtrlDependencyAssetEventArgs>();
        this._closeUICtrlCompleteEventHandler = new FCEventHandler<CloseUICtrlCompleteEventArgs>();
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
            this._openUICtrlSuccessEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<OpenUICtrlSuccessEventArgs>) => {
            this._openUICtrlSuccessEventHandler.unsubscribe(value);
        }
    };
    openUICtrlFail: FLEventHandlerType<OpenUICtrlFailureEventArgs> = {
        add: (value: FLEventHandler<OpenUICtrlFailureEventArgs>) => {
            this._openUICtrlFailureEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<OpenUICtrlFailureEventArgs>) => {
            this._openUICtrlFailureEventHandler.unsubscribe(value);
        }
    };
    openUICtrlUpdate: FLEventHandlerType<OpenUICtrlUpdateEventArgs> = {
        add: (value: FLEventHandler<OpenUICtrlUpdateEventArgs>) => {
            this._openUICtrlUpdateEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<OpenUICtrlUpdateEventArgs>) => {
            this._openUICtrlUpdateEventHandler.unsubscribe(value);
        }
    }
    closeUICtrlComplete: FLEventHandlerType<CloseUICtrlCompleteEventArgs> = {
        add: (value: FLEventHandler<CloseUICtrlCompleteEventArgs>) => {
            this._closeUICtrlCompleteEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<CloseUICtrlCompleteEventArgs>) => {
            this._closeUICtrlCompleteEventHandler.unsubscribe(value);
        }
    }
    openUICtrlDependencyAsset: FLEventHandlerType<OpenUICtrlDependencyAssetEventArgs> = {
        add: (value: FLEventHandler<OpenUICtrlDependencyAssetEventArgs>) => {
            this._openUICtrlDependencyAssetEventHandler.subscribe(value);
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
        this._uiGroupMap.forEach((uiGroup) => {
            uiGroup.update(elapseSeconds, realElapseSec);
        });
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
            this._uiCtrlBeingLoadedMap.clear();
            this._uiCtrlToReleaseOnLoadSet.clear();
            this._uiCtrlSessionScopeMap.clear();
            this._uiCtrlRuntimeConfigMap.clear();
            this._uiCtrlAppliedModalStateMap.clear();
            this._uiFreezeBackend = null;
            this._modalPauseBaselineMap.clear();
            this._recycleQueue.clear();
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
        this._instancePool = this._objectPoolManager.createSingleSpawnObjectPool(UICtrlInstanceObject, "UI Instance Pool");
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
    getUIGroup(uiGroupName: string): IUIGroup {
        if (!uiGroupName) {
            throw new FlFrameworkException("uiGroupName is invalid.");
        }
        return this._uiGroupMap.get(uiGroupName);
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
        this._uiGroupMap.set(uiGroupName, new UIGroup(uiGroupName, uiGroupDepth, uiGroupHelper));
        this.traceUIEvent("ui.group.added", {
            depth: uiGroupDepth,
            groupName: uiGroupName
        });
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
        outList.push(...this._uiGroupMap.values());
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
        if (typeof UIID === "string" && !UIID) {
            throw new FlFrameworkException("uiCtrlAssetName is invalid.");
        }
        for (const [_, uiGroup] of this._uiGroupMap) {
            if (typeof UIID === "string" && uiGroup.hasUICtrl(UIID)) {
                return true;
            } else if (typeof UIID === "number" && uiGroup.hasUICtrl(UIID)) {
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
    getUICtrl(uiCtrlAssetName: string): IUICtrl;
    getUICtrl(UIID: number): IUICtrl;
    getUICtrl(UIID: string | number): IUICtrl {
        if (typeof UIID === "string" && !UIID) {
            throw new FlFrameworkException("uiCtrlAssetName is invalid.");
        }
        for (const [_, uiGroup] of this._uiGroupMap) {
            if (typeof UIID === "string") {
                const uiCtrl = uiGroup.getUICtrl(UIID);
                if (uiCtrl) {
                    return uiCtrl;
                }
            } else if (typeof UIID === "number") {
                const uiCtrl = uiGroup.getUICtrl(UIID);
                if (uiCtrl) {
                    return uiCtrl;
                }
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
        for (const [_, uiGroup] of this._uiGroupMap) {
            uiGroup.getUICtrls(uiCtrlAssetName, outList);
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
        for (const [_, uiGroup] of this._uiGroupMap) {
            uiGroup.internalGetAllUICtrls(outList);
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
                loadedUICtrls.push({
                    assetName: uiCtrl.uiCtrlAssetName,
                    covered: uiCtrlInfo?.covered ?? false,
                    coveredByModal: modalState?.coveredByModal ?? false,
                    depthInGroup: uiCtrl.depthInGroup,
                    groupName: uiGroup.name,
                    heavyEffectsSuspended: modalState?.heavyEffectsSuspended ?? false,
                    pauseCoveredUICtrl: uiCtrl.pauseCoverdUICtrl,
                    paused: uiCtrlInfo?.paused ?? false,
                    uiId: uiCtrl.UIID
                });
            }
        }

        groups.sort((a, b) => a.depth - b.depth || a.name.localeCompare(b.name));
        loadedUICtrls.sort((a, b) => a.groupName.localeCompare(b.groupName) || b.depthInGroup - a.depthInGroup || a.uiId - b.uiId);

        return {
            freezeBackendReady: this._uiFreezeBackend != null,
            groups,
            loadedUICtrlCount: loadedUICtrls.length,
            loadedUICtrls,
            loadingUICtrlCount: this._uiCtrlBeingLoadedMap.size,
            loadingUIIds: Array.from(this._uiCtrlBeingLoadedMap.keys()).sort((a, b) => a - b),
            releaseOnLoadUICtrlCount: this._uiCtrlToReleaseOnLoadSet.size,
            releaseOnLoadUIIds: Array.from(this._uiCtrlToReleaseOnLoadSet.values()).sort((a, b) => a - b),
            uiGroupCount: this._uiGroupMap.size
        };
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
     * @param pauseCoveredUIForm 旧签名下是否暂停被覆盖界面。
     * @returns 打开的界面控制器序列号。
    */
    openUICtrl(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUIForm?: boolean): number;
    openUICtrl(UIID: number, uiGroupNameOrOptions?: string | OpenUICtrlOptions, userData?: Object, pauseCoveredUIForm?: boolean): number {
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
        this.ensureUICtrlCanOpen(UIID);
        const openOptions = this.resolveOpenUICtrlOptions(showConfig, uiGroupNameOrOptions, userData, pauseCoveredUIForm);
        const uiCtrlAssetName = openOptions.showConfig.prefabPath;
        const bundleName = openOptions.showConfig.bundleName;
        if (!uiCtrlAssetName) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        // bundleName = bundleName || "resources";
        const assetPath = `${bundleName || "resources"}_${uiCtrlAssetName}`;
        this.traceUIEvent("ui.open.request", {
            assetName: uiCtrlAssetName,
            assetPath,
            bundleName: bundleName || "resources",
            groupName: openOptions.uiGroup.name,
            layer: openOptions.showConfig.layer,
            uiId: UIID,
            uiKind: openOptions.showConfig.uiKind
        });
        const uiCtrlInstanceObject = this._instancePool.spawn(assetPath);
        if (!uiCtrlInstanceObject) {
            this._uiCtrlBeingLoadedMap.set(UIID, assetPath);
            const showData = OpenUICtrlInfo.create(UIID, openOptions.uiGroup, openOptions.pauseCoveredUIForm, openOptions.userData, openOptions.showConfig);
            let loadCallbackInvoked = false;
            try {
                this._assetManager.loadPrefab(bundleName, uiCtrlAssetName, (handle) => {
                    loadCallbackInvoked = true;
                    if (handle?.isSucceed) {
                        //加载回调需要提供一个加载耗时
                        this.loadAssetSuccessCallback(UIID, assetPath, handle.asset, handle.duration, showData);
                    } else {
                        this.loadAssetFailureCallback(assetPath, handle?.status ?? FLLoadAssetStatus.AssetError, handle?.error?.message ?? "Load UI ctrl failure.", showData);
                    }
                });
            } catch (error) {
                if (loadCallbackInvoked) {
                    throw error;
                }

                const errorMessage = error instanceof Error ? error.message : String(error);
                this.loadAssetFailureCallback(assetPath, FLLoadAssetStatus.AssetError, errorMessage, showData);
            }

        } else {
            this.internalOpenUICtrl(
                UIID,
                assetPath,
                openOptions.uiGroup,
                uiCtrlInstanceObject.target,
                openOptions.pauseCoveredUIForm,
                false,
                0,
                openOptions.userData,
                openOptions.showConfig
            );
        }
        return UIID;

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
     * @param pauseCoveredUIForm 旧签名下是否暂停被覆盖界面。
     * @returns 打开的界面控制器实例。
     */
    openUICtrlAsync(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUIForm?: boolean): Promise<IUICtrl>;
    async openUICtrlAsync(UIID: number, uiGroupNameOrOptions?: string | OpenUICtrlOptions, userData?: Object, pauseCoveredUIForm?: boolean): Promise<IUICtrl> {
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
        this.ensureUICtrlCanOpen(UIID);
        const openOptions = this.resolveOpenUICtrlOptions(showConfig, uiGroupNameOrOptions, userData, pauseCoveredUIForm);
        const uiCtrlAssetName = openOptions.showConfig.prefabPath;
        const bundleName = openOptions.showConfig.bundleName;
        if (!uiCtrlAssetName) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        // bundleName = bundleName || "resources";
        const assetPath = `${bundleName || "resources"}_${uiCtrlAssetName}`;
        this.traceUIEvent("ui.open.request", {
            assetName: uiCtrlAssetName,
            assetPath,
            bundleName: bundleName || "resources",
            groupName: openOptions.uiGroup.name,
            layer: openOptions.showConfig.layer,
            uiId: UIID,
            uiKind: openOptions.showConfig.uiKind
        });
        const uiCtrlInstanceObject = this._instancePool.spawn(assetPath);
        if (!uiCtrlInstanceObject) {
            this._uiCtrlBeingLoadedMap.set(UIID, assetPath);
            const showData = OpenUICtrlInfo.create(UIID, openOptions.uiGroup, openOptions.pauseCoveredUIForm, openOptions.userData, openOptions.showConfig);
            let handle;
            try {
                handle = await this._assetManager.loadPrefabAsync(bundleName, uiCtrlAssetName);
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                this.loadAssetFailureCallback(assetPath, FLLoadAssetStatus.AssetError, errorMessage, showData);
                throw new FlFrameworkException(`Load UI ctrl failure, asset name ${assetPath}, status ${FLLoadAssetStatus.AssetError}, error message ${errorMessage}.`);
            }
            if (handle?.isSucceed) {
                //加载回调需要提供一个加载耗时
                const uiCtrl = this.loadAssetSuccessCallback(UIID, assetPath, handle.asset, handle.duration, showData);
                if (uiCtrl) {
                    return uiCtrl;
                }
                throw new FlFrameworkException(`UI ctrl ${UIID} open was cancelled.`);
            }
            this.loadAssetFailureCallback(assetPath, handle?.status ?? FLLoadAssetStatus.AssetError, handle?.error?.message ?? "Load UI ctrl failure.", showData);
            throw new FlFrameworkException(`Load UI ctrl failure, asset name ${assetPath}, status ${handle?.status ?? FLLoadAssetStatus.AssetError}.`);

        } else {
            return this.internalOpenUICtrl(
                UIID,
                assetPath,
                openOptions.uiGroup,
                uiCtrlInstanceObject.target,
                openOptions.pauseCoveredUIForm,
                false,
                0,
                openOptions.userData,
                openOptions.showConfig
            );
        }
    }

    /**
     * 关闭指定的界面控制器。
     * @param userData 关闭时透传的用户数据。
    */
    closeUICtrl(uiCtrl: IUICtrl, userData?: Object): void;
    closeUICtrl(UIID: number, userData?: Object): void;
    closeUICtrl(UIID: number | IUICtrl, userData?: unknown): void {
        let uiCtrl: IUICtrl;
        if (typeof UIID === "number") {
            if (this.isLoadingUICtrl(UIID)) {
                this._uiCtrlToReleaseOnLoadSet.add(UIID);
                this._uiCtrlBeingLoadedMap.delete(UIID);
                return;
            }
            uiCtrl = this.getUICtrl(UIID);
            if (!uiCtrl) {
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
        this._freezeCoordinator.releaseForUICtrl(uiCtrl);
        let closeError: unknown = null;
        try {
            uiCtrl.onClose(this._isShutdown, userData);
        } catch (error) {
            closeError = error;
        } finally {
            this.disposeUICtrlSessionScope(uiCtrl);
            this._uiCtrlRuntimeConfigMap.delete(uiCtrl);
            this._uiCtrlAppliedModalStateMap.delete(uiCtrl);
            uiGroup.refresh();
            this.refreshModalState();
            if (!this._closeUICtrlCompleteEventHandler.isEmpty) {
                const closeUICtrlCompleteEventArgs = CloseUICtrlCompleteEventArgs.create(uiCtrl.UIID, uiCtrl.uiCtrlAssetName, uiGroup, userData);
                this._closeUICtrlCompleteEventHandler.fire(this, closeUICtrlCompleteEventArgs);
                ReferencePool.release(closeUICtrlCompleteEventArgs);
            }
            this.traceUIEvent("ui.close.complete", {
                assetName: uiCtrl.uiCtrlAssetName,
                groupName: uiGroup.name,
                shutdown: this._isShutdown,
                uiId: uiCtrl.UIID
            });
            this._recycleQueue.enqueue(uiCtrl);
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
        for (const value of this._uiCtrlBeingLoadedMap) {
            this._uiCtrlToReleaseOnLoadSet.add(value[0]);
        }
        this._uiCtrlBeingLoadedMap.clear();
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
        if (this._isShutdown || this._uiCtrlToReleaseOnLoadSet.has(openUICtrlInfo.UIID)) {
            this._uiCtrlToReleaseOnLoadSet.delete(openUICtrlInfo.UIID);
            this._uiCtrlBeingLoadedMap.delete(openUICtrlInfo.UIID);
            this.traceUIEvent("ui.load.cancelled", {
                assetName,
                groupName: openUICtrlInfo.uiGroup.name,
                uiId: openUICtrlInfo.UIID
            });
            ReferencePool.release(openUICtrlInfo);
            this._uiCtrlHelper.releaseUICtrl(asset, null);
            return null;
        }
        this._uiCtrlBeingLoadedMap.delete(openUICtrlInfo.UIID);
        this.traceUIEvent("ui.load.success", {
            assetName,
            durationMs: duration,
            groupName: openUICtrlInfo.uiGroup.name,
            uiId: openUICtrlInfo.UIID
        });
        let uiCtrlInstanceObject: UICtrlInstanceObject | null = null;
        let instanceScope: IAssetScope | null = null;
        try {
            instanceScope = this.createAssetScopeSafely(`ui-instance:${assetName}`);
            this.retainLoadedAssetSafely(asset, instanceScope);
            uiCtrlInstanceObject = UICtrlInstanceObject.create(assetName, asset, this._uiCtrlHelper.instantiateUICtrl(asset), this._uiCtrlHelper, instanceScope);
            this._instancePool.register(uiCtrlInstanceObject, true);
        } catch (error) {
            this.disposeAssetScopeSafely(instanceScope);
            ReferencePool.release(openUICtrlInfo);
            throw error;
        }
        if (!uiCtrlInstanceObject) {
            ReferencePool.release(openUICtrlInfo);
            throw new FlFrameworkException(`Create ui ctrl instance object ${assetName} failed.`);
        }
        try {
            return this.internalOpenUICtrl(UIID, assetName, openUICtrlInfo.uiGroup, uiCtrlInstanceObject.target, openUICtrlInfo.pauseCoveredUICtrl, true, duration, openUICtrlInfo.userData, openUICtrlInfo.showConfig);
        } finally {
            ReferencePool.release(openUICtrlInfo);
        }
    }

    loadAssetFailureCallback(assetName: string, status: number, errorMsg: string, userData: Object): IUICtrl | null {
        let openUICtrlInfo = <OpenUICtrlInfo>userData;
        if (!openUICtrlInfo) {
            throw new FlFrameworkException(`Open ui ctrl info is invalid.`);
        }
        if (this._isShutdown || this._uiCtrlToReleaseOnLoadSet.has(openUICtrlInfo.UIID)) {
            this._uiCtrlToReleaseOnLoadSet.delete(openUICtrlInfo.UIID);
            this._uiCtrlBeingLoadedMap.delete(openUICtrlInfo.UIID);
            ReferencePool.release(openUICtrlInfo);
            return null;
        }
        this._uiCtrlBeingLoadedMap.delete(openUICtrlInfo.UIID);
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
            return null;
        }
        ReferencePool.release(openUICtrlInfo);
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

    internalOpenUICtrl(UIID: number, uiFormAssetName: string, uiGroup: UIGroup, uiFormInstance: Object, pauseCoveredUIForm: boolean, isNewInstance: boolean, duration: number, userData: Object, showConfig?: UIShowConfig): IUICtrl {
        let uiCtrl: IUICtrl = null;
        let sessionScope: IAssetScope | null = null;
        try {
            const context = this.buildUICtrlCreateContext(UIID, uiFormAssetName, showConfig);
            uiCtrl = this._uiCtrlHelper.createUICtrl(uiFormInstance, uiGroup, userData, context);
            if (!uiCtrl) {
                throw new FlFrameworkException(`Create ui ctrl ${uiFormAssetName} failed.`);
            }
            sessionScope = this.createAssetScopeSafely(`ui-session:${UIID}:${uiFormAssetName}`);
            if (sessionScope) {
                this._uiCtrlSessionScopeMap.set(uiCtrl, sessionScope);
            }
            this._uiCtrlRuntimeConfigMap.set(uiCtrl, {
                ...normalizeUIShowConfig(showConfig ?? contextToShowConfig(context), {
                    defaultPauseCoveredUIForm: pauseCoveredUIForm
                }),
                defaultPauseCoveredUIForm: pauseCoveredUIForm
            });
            uiCtrl.onInit(UIID, uiFormAssetName, uiGroup, pauseCoveredUIForm, isNewInstance, userData);
            uiGroup.addUICtrl(uiCtrl);
            uiCtrl.onShow(userData);
            uiGroup.refresh();
            this.refreshModalState();
            if (!this._openUICtrlSuccessEventHandler.isEmpty) {
                const openUICtrlSuccessEventArgs = OpenUICtrlSuccessEventArgs.create(uiCtrl, duration, userData);
                this._openUICtrlSuccessEventHandler.fire(this, openUICtrlSuccessEventArgs);
                ReferencePool.release(openUICtrlSuccessEventArgs);
            }
            this.traceUIEvent("ui.open.success", {
                assetName: uiFormAssetName,
                durationMs: duration,
                groupName: uiGroup.name,
                isNewInstance,
                pauseCoveredUIForm,
                uiId: UIID
            });
            return uiCtrl;
        } catch (error) {
            this.disposeUICtrlSessionScope(uiCtrl, sessionScope);
            if (uiCtrl) {
                this._uiCtrlRuntimeConfigMap.delete(uiCtrl);
                this._uiCtrlAppliedModalStateMap.delete(uiCtrl);
            }
            this.rollbackFailedUICtrlOpen(uiGroup, uiCtrl, uiFormInstance, userData);
            if (!this._openUICtrlFailureEventHandler.isEmpty) {
                const openUICtrlFailureEventArgs = OpenUICtrlFailureEventArgs.create(UIID, uiFormAssetName, uiGroup.name, pauseCoveredUIForm, error.toString(), userData);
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

    private resolveOpenUICtrlOptions(
        showConfig: UIShowConfig,
        uiGroupNameOrOptions?: string | OpenUICtrlOptions,
        legacyUserData?: Object,
        legacyPauseCoveredUIForm?: boolean
    ): ResolvedOpenUICtrlOptions {
        const normalizedShowConfig = normalizeUIShowConfig(showConfig);
        if (typeof uiGroupNameOrOptions === "string") {
            const resolvedShowConfig = {
                ...normalizedShowConfig,
                defaultPauseCoveredUIForm: legacyPauseCoveredUIForm ?? resolveDefaultPauseCoveredUIForm(normalizedShowConfig)
            };
            return {
                uiGroup: this.getRequiredUIGroup(uiGroupNameOrOptions),
                userData: legacyUserData,
                pauseCoveredUIForm: resolvedShowConfig.defaultPauseCoveredUIForm ?? false,
                showConfig: resolvedShowConfig
            };
        }

        const options = uiGroupNameOrOptions ?? {};
        const resolvedShowConfig = normalizeUIShowConfig(showConfig, {
            layer: options.targetLayer,
            maskPolicy: options.maskPolicyOverride,
            modalPolicy: options.modalPolicyOverride,
            closePolicy: options.closePolicyOverride,
            defaultPauseCoveredUIForm: options.pauseCoveredUIForm
        });
        const resolvedLayer = resolvedShowConfig.layer;
        const resolvedGroupName = options.uiGroupName ?? this.inferUIGroupNameByLayer(resolvedLayer);
        return {
            uiGroup: this.getRequiredUIGroup(resolvedGroupName, resolvedLayer),
            userData: options.userData,
            pauseCoveredUIForm: resolvedShowConfig.defaultPauseCoveredUIForm ?? false,
            showConfig: resolvedShowConfig
        };
    }

    private inferUIGroupNameByLayer(layer?: UILayerName): string {
        if (!layer) {
            return null;
        }

        return layer;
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

    private buildUICtrlCreateContext(UIID: number, uiFormAssetName: string, showConfig?: UIShowConfig | null): IUICtrlCreateContext {
        if (showConfig) {
            const resolvedShowConfig = normalizeUIShowConfig(showConfig);
            return {
                UIID,
                uiCtrlAssetName: uiFormAssetName,
                bundleName: resolvedShowConfig.bundleName || "resources",
                prefabPath: resolvedShowConfig.prefabPath || uiFormAssetName,
                uiKind: resolvedShowConfig.uiKind,
                layer: resolveUILayerName(resolvedShowConfig.layer, resolvedShowConfig.uiKind),
                maskPolicy: cloneMaskPolicy(resolvedShowConfig.maskPolicy),
                modalPolicy: cloneModalPolicy(resolvedShowConfig.modalPolicy),
                closePolicy: cloneClosePolicy(resolvedShowConfig.closePolicy),
                runtimeFeatures: resolvedShowConfig.runtimeFeatures ? { ...resolvedShowConfig.runtimeFeatures } : undefined
            };
        }

        try {
            const resolvedShowConfig = normalizeUIShowConfig(this._uiCtrlHelper.getUICtrlShowConfig(UIID));
            return {
                UIID,
                uiCtrlAssetName: uiFormAssetName,
                bundleName: resolvedShowConfig?.bundleName || "resources",
                prefabPath: resolvedShowConfig?.prefabPath || uiFormAssetName,
                uiKind: resolvedShowConfig?.uiKind,
                layer: resolveUILayerName(resolvedShowConfig?.layer, resolvedShowConfig?.uiKind),
                maskPolicy: cloneMaskPolicy(resolvedShowConfig?.maskPolicy),
                modalPolicy: cloneModalPolicy(resolvedShowConfig?.modalPolicy),
                closePolicy: cloneClosePolicy(resolvedShowConfig?.closePolicy),
                runtimeFeatures: resolvedShowConfig?.runtimeFeatures ? { ...resolvedShowConfig.runtimeFeatures } : undefined
            };
        } catch {
            return {
                UIID,
                uiCtrlAssetName: uiFormAssetName,
                bundleName: "resources",
                prefabPath: uiFormAssetName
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
        if (!name) {
            return undefined;
        }

        switch (name) {
            case "Page":
            case "HUD":
            case "Popup":
            case "Overlay":
            case "Toast":
                return name;
            default:
                return undefined;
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
        const errorCollector = new FLErrorCollector();
        while (this._recycleQueue.size > 0) {
            const uiCtrl = this._recycleQueue.dequeue();
            if (!uiCtrl) {
                continue;
            }
            errorCollector.run(() => uiCtrl.onRecycle());
            errorCollector.run(() => this._instancePool?.unspawn(uiCtrl.uiHandler));
        }
        errorCollector.throwIfAny();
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
        uiKind: context.uiKind,
        layer: context.layer,
        maskPolicy: cloneMaskPolicy(context.maskPolicy),
        modalPolicy: cloneModalPolicy(context.modalPolicy),
        closePolicy: cloneClosePolicy(context.closePolicy),
        runtimeFeatures: context.runtimeFeatures ? { ...context.runtimeFeatures } : undefined
    });
}
