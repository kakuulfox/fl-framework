/*
 * @Author: Feeling
 * @Date: 2025-03-25 16:32:58
 * @LastEditTime: 2025-09-07 01:40:09
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\ui-module.ts
 * @Description: 界面管理器。
*/

import { FLLoadAssetCallbacks } from "../asset/fl-load-asset-callbacks";
import { IFLAssetModule } from "../asset/i-fl-asset-module";
import { FCEventHandler, FLEventHandler, FLEventHandlerType } from "../base/data-struct/type";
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
import { IUICtrlHelper } from "./i-ui-ctrl-helper";
import { IUIGroup } from "./i-ui-group";
import { IUIGroupHelper } from "./i-ui-group-helper";
import { IUIModule } from "./i-ui-module";
import { OpenUICtrlInfo } from "./open-ui-ctrl-info";
import { UICtrlInstanceObject } from "./ui-ctrl-instance-object";
import { UIGroup } from "./ui-group";


export class UIModule extends FLFrameworkModule implements IUIModule {

    private readonly _uiGroupMap: Map<string, UIGroup>;
    private readonly _uiCtrlBeingLoadedMap: Map<number, string>;
    private readonly _uiCtrlToReleaseOnLoadSet: Set<number>;
    private readonly _recycleQueue: Queue<IUICtrl>;
    private readonly _loadAssetCallbacks: FLLoadAssetCallbacks;
    private _objectPoolManager: IObjectPoolModule;
    private _assetManager: IFLAssetModule;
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
        this._recycleQueue = new Queue();
        this._objectPoolManager = null;
        this._assetManager = null;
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
     * 界面管理器轮询。
     * @param elapseSeconds 逻辑流逝时间，以秒为单位。
     * @param realElapseSec 真实流逝时间，以秒为单位。
    */
    public override update(elapseSeconds: number, realElapseSec: number): void {
        while (this._recycleQueue.size > 0) {
            const uiCtrl = this._recycleQueue.dequeue();
            uiCtrl.onRecycle();
            this._instancePool.unspawn(uiCtrl.uiHandler);
        }
        this._uiGroupMap.forEach((uiGroup) => {
            uiGroup.update(elapseSeconds, realElapseSec);
        });
    }

    public override destroy(): void {
        this._isShutdown = true;
        this.closeAllLoadedUICtrls();
        this._uiGroupMap.clear();
        this._uiCtrlBeingLoadedMap.clear();
        this._uiCtrlToReleaseOnLoadSet.clear();
        this._recycleQueue.clear();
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
        return true;
    }

    /**
     * 获取所有界面组。
     * @param outList 获取到的界面组列表。
     * @return {IUIGroup[]} 所有界面组。
    */
    getAllUIGroups(outList?: IUIGroup[]): IUIGroup[] {
        outList = outList || [];
        outList.push(...this._uiGroupMap.values());
        return outList;
    }

    /**
     * 是否存在界面。
     * @param uiCtrlAssetName 界面资源名称。
     * @param UIID 界面序列号。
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
     * @param uiCtrlAssetName 界面资源名称。
     * @param UIID 界面序列号。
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
                return uiGroup.getUICtrl(UIID);
            } else if (typeof UIID === "number") {
                return uiGroup.getUICtrl(UIID);
            }
        }
    }

    /**
     * 获取界面。
     * @param uiCtrlAssetName 界面资源名称。
     * @param UIID 界面序列号。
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

    /**
     * 是否正在加载界面。
     * @param uiCtrlAssetName 界面资源名称。
     * @param UIID 界面序列号。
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
    
     * @param uiGroupName 界面组的名称。
     * @param userData 可选的用户数据，将传递给界面控制器。
     * @param priority 可选的优先级，当前未使用。
     * @param pauseCoveredUIForm 可选的标志，指示是否暂停被覆盖的界面表单。
     * @returns 打开的界面控制器的序列号。
    */
    openUICtrl(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUIForm?: boolean): number {
        if (!this._assetManager) {
            throw new FlFrameworkException("You must set asset manager first.");
        }
        if (!this._uiCtrlHelper) {
            throw new FlFrameworkException("You must set ui ctrl helper first.");
        }
        const showConfig = this._uiCtrlHelper.getUICtrlShowConfig(UIID);
        if (!showConfig) {
            throw new FlFrameworkException(`UI ctrl ${UIID} is not exist.`);
        }
        const uiCtrlAssetName = showConfig.prefabPath;
        const bundleName = showConfig.bundleName;
        if (!uiCtrlAssetName) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        if (!uiGroupName) {
            throw new FlFrameworkException("UI group name is invalid.");
        }
        const uiGroup = <UIGroup>this.getUIGroup(uiGroupName);
        if (!uiGroup) {
            throw new FlFrameworkException(`UI group ${uiGroupName} is not exist.`);
        }
        // bundleName = bundleName || "resources";
        const assetPath = `${bundleName || "resources"}_${uiCtrlAssetName}`
        const uiCtrlInstanceObject = this._instancePool.spawn(assetPath);
        if (!uiCtrlInstanceObject) {
            this._uiCtrlBeingLoadedMap.set(UIID, assetPath);
            this._assetManager.loadPrefab(bundleName, uiCtrlAssetName, (handle) => {
                let showData = OpenUICtrlInfo.create(UIID, uiGroup, pauseCoveredUIForm, userData);
                if (handle.isSucceed) {
                    //加载回调需要提供一个加载耗时
                    this.loadAssetSuccessCallback(UIID, assetPath, handle.asset, handle.duration, showData);
                } else {

                }
            });

        } else {
            this.internalOpenUICtrl(UIID, assetPath, uiGroup, uiCtrlInstanceObject.target, pauseCoveredUIForm, false, 0, userData);
        }
        return UIID;

    }

    async openUICtrlAsync(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUIForm?: boolean): Promise<IUICtrl> {
        if (!this._assetManager) {
            throw new FlFrameworkException("You must set asset manager first.");
        }
        if (!this._uiCtrlHelper) {
            throw new FlFrameworkException("You must set ui ctrl helper first.");
        }

        const showConfig = this._uiCtrlHelper.getUICtrlShowConfig(UIID);
        if (!showConfig) {
            throw new FlFrameworkException(`UI ctrl ${UIID} is not exist.`);
        }
        const uiCtrlAssetName = showConfig.prefabPath;
        const bundleName = showConfig.bundleName;
        if (!uiCtrlAssetName) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        if (!uiGroupName) {
            throw new FlFrameworkException("UI group name is invalid.");
        }
        const uiGroup = <UIGroup>this.getUIGroup(uiGroupName);
        if (!uiGroup) {
            throw new FlFrameworkException(`UI group ${uiGroupName} is not exist.`);
        }
        // bundleName = bundleName || "resources";
        const assetPath = `${bundleName || "resources"}_${uiCtrlAssetName}`
        const uiCtrlInstanceObject = this._instancePool.spawn(assetPath);
        if (!uiCtrlInstanceObject) {
            this._uiCtrlBeingLoadedMap.set(UIID, assetPath);
            let handle = await this._assetManager.loadPrefabAsync(bundleName, uiCtrlAssetName);
            let showData = OpenUICtrlInfo.create(UIID, uiGroup, pauseCoveredUIForm, userData);
            if (handle.isSucceed) {
                //加载回调需要提供一个加载耗时
                return this.loadAssetSuccessCallback(UIID, assetPath, handle.asset, handle.duration, showData);
            }
            return this.loadAssetFailureCallback(assetPath, handle.status, handle.error.message, showData);

        } else {
            return this.internalOpenUICtrl(UIID, assetPath, uiGroup, uiCtrlInstanceObject.target, pauseCoveredUIForm, false, 0, userData);
        }
    }

    /**
     * 关闭指定的界面控制器。
     * @param UIID 界面控制器的序列号或者界面控制器实例。
     * @param userData 可选的用户数据，将传递给界面控制器的关闭事件。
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
        uiCtrl.onClose(this._isShutdown, userData);
        uiGroup.refresh();
        if (!this._closeUICtrlCompleteEventHandler.isEmpty) {
            const closeUICtrlCompleteEventArgs = CloseUICtrlCompleteEventArgs.create(uiCtrl.UIID, uiCtrl.uiCtrlAssetName, uiGroup, userData);
            this._closeUICtrlCompleteEventHandler.fire(this, closeUICtrlCompleteEventArgs);
            ReferencePool.release(closeUICtrlCompleteEventArgs);
        }
        this._recycleQueue.enqueue(uiCtrl);
    }

    /**
     * 关闭所有已加载的界面控制器。
     * @param userData 可选的用户数据，将传递给每个界面控制器的关闭事件。
    */
    closeAllLoadedUICtrls(userData?: Object): void {
        const uiCtrlList = this.getAllLoadedUICtrls();
        for (const uiCtrl of uiCtrlList) {
            if (!this.hasUICtrl(uiCtrl.UIID)) {
                continue;
            }
            this.closeUICtrl(uiCtrl, userData);
        }
    }

    /**
     * 关闭所有正在加载的界面。
     * @param userData 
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
    loadAssetSuccessCallback(UIID: number, assetName: string, asset: Object, duration: number, userData: Object): IUICtrl {
        let openUICtrlInfo = <OpenUICtrlInfo>userData;
        if (!openUICtrlInfo) {
            throw new FlFrameworkException(`Open ui ctrl info is invalid.`);
        }
        if (this._uiCtrlToReleaseOnLoadSet.has(openUICtrlInfo.UIID)) {
            this._uiCtrlToReleaseOnLoadSet.delete(openUICtrlInfo.UIID);
            ReferencePool.release(openUICtrlInfo);
            this._uiCtrlHelper.releaseUICtrl(asset, null);
            return;
        }
        this._uiCtrlBeingLoadedMap.delete(openUICtrlInfo.UIID);
        const uiCtrlInstanceObject = UICtrlInstanceObject.create(assetName, asset, this._uiCtrlHelper.instantiateUICtrl(asset), this._uiCtrlHelper);
        this._instancePool.register(uiCtrlInstanceObject, true);
        let uiCtrl = this.internalOpenUICtrl(UIID, assetName, openUICtrlInfo.uiGroup, uiCtrlInstanceObject.target, openUICtrlInfo.pauseCoveredUICtrl, true, duration, openUICtrlInfo.userData);
        ReferencePool.release(openUICtrlInfo);
        return uiCtrl;
    }

    loadAssetFailureCallback(assetName: string, status: number, errorMsg: string, userData: Object): IUICtrl {
        let openUICtrlInfo = <OpenUICtrlInfo>userData;
        if (!openUICtrlInfo) {
            throw new FlFrameworkException(`Open ui ctrl info is invalid.`);
        }
        if (this._uiCtrlBeingLoadedMap.has(openUICtrlInfo.UIID)) {
            this._uiCtrlBeingLoadedMap.delete(openUICtrlInfo.UIID);
            return;
        }
        this._uiCtrlBeingLoadedMap.delete(openUICtrlInfo.UIID);
        const appendErrorMessage = `Load UI form failure, asset name ${assetName}, status ${status}, error message ${errorMsg}.`;
        if (!this._openUICtrlFailureEventHandler.isEmpty) {
            const openUICtrlFailureEventArgs = OpenUICtrlFailureEventArgs.create(openUICtrlInfo.UIID, assetName, openUICtrlInfo.uiGroup.name, openUICtrlInfo.pauseCoveredUICtrl, appendErrorMessage, openUICtrlInfo.userData);
            this._openUICtrlFailureEventHandler.fire(this, openUICtrlFailureEventArgs);
            ReferencePool.release(openUICtrlFailureEventArgs);
            return;
        }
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

    internalOpenUICtrl(UIID: number, uiFormAssetName: string, uiGroup: UIGroup, uiFormInstance: Object, pauseCoveredUIForm: boolean, isNewInstance: boolean, duration: number, userData: Object): IUICtrl {
        try {
            let uiCtrl = this._uiCtrlHelper.createUICtrl(uiFormInstance, uiGroup, userData);
            if (!uiCtrl) {
                throw new FlFrameworkException(`Create ui ctrl ${uiFormAssetName} failed.`);
            }
            uiCtrl.onInit(UIID, uiFormAssetName, uiGroup, pauseCoveredUIForm, isNewInstance, userData);
            uiGroup.addUICtrl(uiCtrl);
            uiCtrl.onShow(userData);
            uiGroup.refresh();
            if (!this._openUICtrlSuccessEventHandler.isEmpty) {
                const openUICtrlSuccessEventArgs = OpenUICtrlSuccessEventArgs.create(uiCtrl, duration, userData);
                this._openUICtrlSuccessEventHandler.fire(this, openUICtrlSuccessEventArgs);
                ReferencePool.release(openUICtrlSuccessEventArgs);
            }
            return uiCtrl;
        } catch (error) {
            if (!this._openUICtrlFailureEventHandler.isEmpty) {
                const openUICtrlFailureEventArgs = OpenUICtrlFailureEventArgs.create(UIID, uiFormAssetName, uiGroup.name, pauseCoveredUIForm, error.toString(), userData);
                this._openUICtrlFailureEventHandler.fire(this, openUICtrlFailureEventArgs);
                ReferencePool.release(openUICtrlFailureEventArgs);
            }
            throw error;
        }
    }

}