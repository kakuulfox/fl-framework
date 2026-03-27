import * as assert from "node:assert/strict";

import * as frameworkExports from "../../src/fl-framework";
import * as godotFrameworkExports from "../../src/entries/fl-framework.godot";
import * as unityFrameworkExports from "../../src/entries/fl-framework.unity";
import { FLLoadAssetStatus } from "../../src/asset/enum/fl-load-asset-status";
import { FLAssetModule } from "../../src/asset/fl-asset-module";
import { FLAssetHandle } from "../../src/asset/handle/fl-asset-handle";
import { FlFrameworkException } from "../../src/base/framework/core/fl-framework-exception";
import { FLLogger, IFLLogger } from "../../src/base/fl-logger";
import { BaseEventArgs } from "../../src/base/event-pool/base-event-args";
import { EventPool } from "../../src/base/event-pool/event-pool";
import { EventPoolModeType } from "../../src/base/event-pool/event-pool-mode-type";
import { FLFrameworkMultiMap } from "../../src/base/framework/core/fl-framework-multi-map";
import { FLFrameworkLaunch } from "../../src/base/fl-framework-launch";
import { FLFrameworkModule } from "../../src/base/framework/fl-framework-module";
import { ReferencePool } from "../../src/base/reference-pool/reference-pool";
import { FLAsyncTaskData, FLAsyncTaskExecuteMode, FLAsyncTaskQueue } from "../../src/base/fl-async-task-queue/fl-async-task-queue";
import { FLAsyncTaskBase, FLAsyncTaskChain } from "../../src/base/fl-async-task-queue/fl-async-task-base";
import { TaskPool } from "../../src/base/task-pool/task-pool";
import { TaskBase as BaseTaskPoolTaskBase } from "../../src/base/task-pool/task-base";
import { StartTaskStatus } from "../../src/base/task-pool/start-task-status";
import { ITaskAgent } from "../../src/base/task-pool/i-task-agent";
import { EntityModule } from "../../src/entity/entity-module";
import { createMVVM } from "../../src/mvvm/mvvm";
import { HttpCodeEnum } from "../../src/http/http-enum";
import { HttpModule } from "../../src/http/http-module";
import { Constructor } from "../../src/base/data-struct/type";
import { Fsm } from "../../src/fsm/fsm";
import { FsmModule } from "../../src/fsm/fsm-module";
import { FsmState } from "../../src/fsm/fsm-state";
import { IFsm } from "../../src/fsm/i-fsm";
import { BrowserLocalizationStorage } from "../../src/localization/storage/browser-localization-storage";
import { LocalizationTextMap } from "../../src/localization/i-localization-module";
import { LocalizationModule } from "../../src/localization/localization-module";
import { LanguageType } from "../../src/localization/language-type";
import { JsonLocalizationSource } from "../../src/localization/sources/json-localization-source";
import { RemoteLocalizationSource } from "../../src/localization/sources/remote-localization-source";
import { IMessageHeartbeatHandler } from "../../src/network/interface/handler/i-message-heartbeat-handler";
import { IMessage } from "../../src/network/interface/message/i-message";
import { NetChannelState } from "../../src/network/enum/net-channel-state";
import { NetworkErrorCodeEnum } from "../../src/network/enum/network-error-code-enum";
import { NetChannelBase } from "../../src/network/impl/net-channel-base";
import { NetMessageCMDHandler } from "../../src/network/impl/net-message-cmd-handler";
import { NetworkModule } from "../../src/network/impl/network-module";
import { NetRequestObject } from "../../src/network/impl/net-request-object";
import { NetResponseObject } from "../../src/network/impl/net-response-object";
import { WebSocketChannel } from "../../src/network/impl/websocket/websocket-channel";
import { FLObjectBase } from "../../src/object-pool/fl-object-base";
import { FLObjectPoolModule } from "../../src/object-pool/fl-object-pool-module";
import { ProcedureBase } from "../../src/procedure/procedure-base";
import { ProcedureModule } from "../../src/procedure/procedure-module";
import { TaskManager } from "../../src/task/task-module";
import { TaskBase as FrameworkTaskBase } from "../../src/task/task-base";
import { TaskStatus } from "../../src/task/task-status";
import { UIModule } from "../../src/ui/ui-module";
import { FLZip } from "../../src/helper/fl-zip";
import { UnityAssetHelper } from "../../adapter/unity/asset/unity-asset-helper";
import { GodotAssetHelper } from "../../adapter/godot/asset/godot-asset-helper";

type RegressionCase = {
    name: string;
    run: () => Promise<void> | void;
};

type FakeXhrBehavior = {
    headers?: string;
    response?: any;
    responseText?: string;
    status?: number;
    statusText?: string;
    type: "manual" | "success";
};

class FakeXMLHttpRequest {
    static behaviors: FakeXhrBehavior[] = [];
    static instances: FakeXMLHttpRequest[] = [];

    public onabort: (() => void) | null = null;
    public onerror: (() => void) | null = null;
    public onload: (() => void) | null = null;
    public ontimeout: (() => void) | null = null;
    public response: any = null;
    public responseText = "";
    public responseType: XMLHttpRequestResponseType = "";
    public responseXML: Document | null = null;
    public status = 0;
    public statusText = "";
    public timeout = 0;

    private readonly _behavior: FakeXhrBehavior;
    private _headers = "";
    private _requestHeaders: Record<string, string> = {};

    constructor() {
        const behavior = FakeXMLHttpRequest.behaviors.shift();
        if (!behavior) {
            throw new Error("No fake XHR behavior queued.");
        }
        this._behavior = behavior;
        FakeXMLHttpRequest.instances.push(this);
    }

    abort(): void {
        this.onabort?.();
    }

    getAllResponseHeaders(): string {
        return this._headers;
    }

    open(method: string, url: string, async: boolean): void {
        void method;
        void url;
        void async;
    }

    send(body?: any): void {
        void body;
        if (this._behavior.type === "manual") {
            return;
        }

        this.status = this._behavior.status ?? 200;
        this.statusText = this._behavior.statusText ?? "OK";
        this.responseText = this._behavior.responseText ?? "";
        this.response = this._behavior.response ?? this.responseText;
        this._headers = this._behavior.headers ?? "content-type: application/json\n";
        this.onload?.();
    }

    setRequestHeader(key: string, value: string): void {
        this._requestHeaders[key] = value;
    }
}

class FakeBrowserWebSocket {
    static instances: FakeBrowserWebSocket[] = [];

    public binaryType: BinaryType = "blob";
    public onclose: ((event: CloseEvent) => void) | null = null;
    public onerror: ((event: Event) => void) | null = null;
    public onmessage: ((event: MessageEvent) => void) | null = null;
    public onopen: ((event: Event) => void) | null = null;

    constructor(address: string, protocols?: string | string[]) {
        void address;
        void protocols;
        FakeBrowserWebSocket.instances.push(this);
    }

    close(): void {
        this.onclose?.({ reason: "manual-close" } as CloseEvent);
    }

    emitOpen(): void {
        this.onopen?.({} as Event);
    }

    send(data: unknown): void {
        void data;
    }
}

class FakeChannelSocket {
    public closeCount = 0;
    public isConnected = true;
    public shutDownCount = 0;

    close(): void {
        this.closeCount++;
        this.isConnected = false;
    }

    initBinaryType(binaryType?: BinaryType): void {
        void binaryType;
    }

    shutDown(): void {
        this.shutDownCount++;
        this.isConnected = false;
    }
}

class DummyMessage extends IMessage {
    clear(): void {}
}

class RegisteredDummyMessage extends IMessage {
    clear(): void {}
}

class TestEventArgs extends BaseEventArgs {
    public static readonly EVENT_ID: Symbol = Symbol("test-event-args");
    private _payload = "";

    public override get id(): Symbol {
        return TestEventArgs.EVENT_ID;
    }

    public get payload(): string {
        return this._payload;
    }

    public set payload(value: string) {
        this._payload = value;
    }

    clear(): void {
        this._payload = "";
    }

    static create(payload: string): TestEventArgs {
        const args = ReferencePool.acquire(TestEventArgs);
        args._payload = payload;
        return args;
    }
}

class NoHandlerEventArgs extends BaseEventArgs {
    public static readonly EVENT_ID: Symbol = Symbol("no-handler-event-args");

    public override get id(): Symbol {
        return NoHandlerEventArgs.EVENT_ID;
    }

    clear(): void {}

    static create(): NoHandlerEventArgs {
        return ReferencePool.acquire(NoHandlerEventArgs);
    }
}

class CaptureLogger implements IFLLogger {
    public readonly infos: string[] = [];
    public readonly warnings: string[] = [];
    public readonly errors: string[] = [];
    public readonly groups: string[] = [];

    debug(message?: any, ...optionalParams: any[]): void {
        this.infos.push([message, ...optionalParams].map(String).join(" "));
    }

    info(message?: any, ...optionalParams: any[]): void {
        this.infos.push([message, ...optionalParams].map(String).join(" "));
    }

    warn(message?: any, ...optionalParams: any[]): void {
        this.warnings.push([message, ...optionalParams].map(String).join(" "));
    }

    error(message?: any, ...optionalParams: any[]): void {
        this.errors.push([message, ...optionalParams].map(String).join(" "));
    }

    group(label?: string, ...optionalParams: any[]): void {
        this.groups.push([label, ...optionalParams].map(String).join(" "));
    }

    groupEnd(): void {}
}

class DummyPooledObject extends FLObjectBase {
    release(isShutdowns: boolean): void {
        void isShutdowns;
    }
}

class TrackingPooledObject extends FLObjectBase {
    public unspawnCount = 0;

    public override onUnspawn(): void {
        this.unspawnCount++;
    }

    release(isShutdowns: boolean): void {
        void isShutdowns;
    }
}

class DummyFsmOwner {
    public readonly id: number;

    constructor(id: number) {
        this.id = id;
    }
}

class DummyProcedureA extends ProcedureBase {
    public override onDestroy(_fsm: IFsm<ProcedureModule>): void {}
    public override onEnter(_fsm: IFsm<ProcedureModule>): void {}
    public override onExit(_fsm: IFsm<ProcedureModule>, _isShutdown: boolean): void {}
    public override onInit(_fsm: IFsm<ProcedureModule>): void {}
    public override onUpdate(_fsm: IFsm<ProcedureModule>, _elapseSeconds: number, _realElapseSeconds: number): void {}
}

class DummyProcedureB extends ProcedureBase {
    public override onDestroy(_fsm: IFsm<ProcedureModule>): void {}
    public override onEnter(_fsm: IFsm<ProcedureModule>): void {}
    public override onExit(_fsm: IFsm<ProcedureModule>, _isShutdown: boolean): void {}
    public override onInit(_fsm: IFsm<ProcedureModule>): void {}
    public override onUpdate(_fsm: IFsm<ProcedureModule>, _elapseSeconds: number, _realElapseSeconds: number): void {}
}

class ThrowOnDestroyFsmModule extends FsmModule {
    public override destroyFsm<T>(_fsm: IFsm<T>): boolean;
    public override destroyFsm<T>(_type: Constructor<T>, _name?: string): boolean;
    public override destroyFsm(_fsm: FsmBase): boolean;
    public override destroyFsm<T>(_arg1: Constructor<T> | FsmBase | IFsm<T>, _arg2?: string): boolean {
        throw new Error("fsm destroy failure");
    }
}

class DummyOwnerState extends FsmState<DummyFsmOwner> {
    public onDestroy(_fsm: IFsm<DummyFsmOwner>): void {}
    public onEnter(_fsm: IFsm<DummyFsmOwner>): void {}
    public onExit(_fsm: IFsm<DummyFsmOwner>, _isShutdown: boolean): void {}
    public onInit(_fsm: IFsm<DummyFsmOwner>): void {}
    public onUpdate(_fsm: IFsm<DummyFsmOwner>, _elapseSeconds: number, _realElapseSeconds: number): void {}
}

class ThrowOnEnterStartState extends FsmState<DummyFsmOwner> {
    public onDestroy(_fsm: IFsm<DummyFsmOwner>): void {}
    public onEnter(_fsm: IFsm<DummyFsmOwner>): void {
        throw new Error("start enter failure");
    }
    public onExit(_fsm: IFsm<DummyFsmOwner>, _isShutdown: boolean): void {}
    public onInit(_fsm: IFsm<DummyFsmOwner>): void {}
    public onUpdate(_fsm: IFsm<DummyFsmOwner>, _elapseSeconds: number, _realElapseSeconds: number): void {}
}

class StableOwnerState extends FsmState<DummyFsmOwner> {
    public onDestroy(_fsm: IFsm<DummyFsmOwner>): void {}
    public onEnter(_fsm: IFsm<DummyFsmOwner>): void {}
    public onExit(_fsm: IFsm<DummyFsmOwner>, _isShutdown: boolean): void {}
    public onInit(_fsm: IFsm<DummyFsmOwner>): void {}
    public onUpdate(_fsm: IFsm<DummyFsmOwner>, _elapseSeconds: number, _realElapseSeconds: number): void {}

    public changeTo(fsm: IFsm<DummyFsmOwner>, stateType: Constructor<FsmState<DummyFsmOwner>>): void {
        this.changeState(fsm, stateType);
    }
}

class ThrowOnEnterChangeState extends FsmState<DummyFsmOwner> {
    public onDestroy(_fsm: IFsm<DummyFsmOwner>): void {}
    public onEnter(_fsm: IFsm<DummyFsmOwner>): void {
        throw new Error("change enter failure");
    }
    public onExit(_fsm: IFsm<DummyFsmOwner>, _isShutdown: boolean): void {}
    public onInit(_fsm: IFsm<DummyFsmOwner>): void {}
    public onUpdate(_fsm: IFsm<DummyFsmOwner>, _elapseSeconds: number, _realElapseSeconds: number): void {}
}

class ThrowOnInitOwnerState extends FsmState<DummyFsmOwner> {
    public onDestroy(_fsm: IFsm<DummyFsmOwner>): void {}
    public onEnter(_fsm: IFsm<DummyFsmOwner>): void {}
    public onExit(_fsm: IFsm<DummyFsmOwner>, _isShutdown: boolean): void {}
    public onInit(_fsm: IFsm<DummyFsmOwner>): void {
        throw new Error("init failure");
    }
    public onUpdate(_fsm: IFsm<DummyFsmOwner>, _elapseSeconds: number, _realElapseSeconds: number): void {}
}

class ThrowOnExitDestroyOwnerState extends FsmState<DummyFsmOwner> {
    public onDestroy(_fsm: IFsm<DummyFsmOwner>): void {
        throw new Error("destroy failure");
    }
    public onEnter(_fsm: IFsm<DummyFsmOwner>): void {}
    public onExit(_fsm: IFsm<DummyFsmOwner>, _isShutdown: boolean): void {
        throw new Error("exit failure");
    }
    public onInit(_fsm: IFsm<DummyFsmOwner>): void {}
    public onUpdate(_fsm: IFsm<DummyFsmOwner>, _elapseSeconds: number, _realElapseSeconds: number): void {}
}

class ThrowOnDestroyOnlyOwnerState extends FsmState<DummyFsmOwner> {
    public onDestroy(_fsm: IFsm<DummyFsmOwner>): void {
        throw new Error("destroy failure");
    }
    public onEnter(_fsm: IFsm<DummyFsmOwner>): void {}
    public onExit(_fsm: IFsm<DummyFsmOwner>, _isShutdown: boolean): void {}
    public onInit(_fsm: IFsm<DummyFsmOwner>): void {}
    public onUpdate(_fsm: IFsm<DummyFsmOwner>, _elapseSeconds: number, _realElapseSeconds: number): void {}
}

class TaskPoolDummyTask extends BaseTaskPoolTaskBase {
    public get description(): string {
        return "task-pool-dummy-task";
    }
}

class CaptureTaskAgent implements ITaskAgent<TaskPoolDummyTask> {
    private _task: TaskPoolDummyTask = null;
    public initCount = 0;
    public resetCount = 0;
    public shutdownCount = 0;
    public updateCount = 0;
    public startStatus: StartTaskStatus = StartTaskStatus.CanResume;

    public get task(): TaskPoolDummyTask {
        return this._task;
    }

    public init(): void {
        this.initCount++;
    }

    public update(_elapseSeconds: number, _realElapseSeconds: number): void {
        this.updateCount++;
    }

    public shutdown(): void {
        this.shutdownCount++;
        this._task = null;
    }

    public start(task: TaskPoolDummyTask): StartTaskStatus {
        this._task = task;
        return this.startStatus;
    }

    public reset(): void {
        this.resetCount++;
        this._task = null;
    }
}

class ChainLeafTask extends FLAsyncTaskBase {
    public override async execute(taskData: FLAsyncTaskData): Promise<boolean> {
        taskData.outputData = { ok: true };
        return true;
    }
}

class ChainOutputProducerTask extends FLAsyncTaskBase {
    public override async execute(taskData: FLAsyncTaskData): Promise<boolean> {
        taskData.outputData = "step-1";
        return true;
    }
}

class ChainOutputConsumerTask extends FLAsyncTaskBase {
    public override async execute(taskData: FLAsyncTaskData): Promise<boolean> {
        taskData.outputData = `${taskData.inputData}->step-2`;
        return true;
    }
}

class TaskManagerDummyTask extends FrameworkTaskBase {}

class TaskManagerFailingUpdateTask extends FrameworkTaskBase {
    public static totalUpdateCount = 0;
    public updateCount = 0;

    public override clear(): void {
        super.clear();
        this.updateCount = 0;
    }

    public override onUpdate(_elapseSeconds: number, _realElapseSeconds: number): void {
        this.updateCount++;
        TaskManagerFailingUpdateTask.totalUpdateCount++;
        throw new Error("task update failure");
    }
}

class TaskManagerCompletingTask extends FrameworkTaskBase {
    public static totalUpdateCount = 0;
    public updateCount = 0;

    public override clear(): void {
        super.clear();
        this.updateCount = 0;
    }

    public override onUpdate(_elapseSeconds: number, _realElapseSeconds: number): void {
        this.updateCount++;
        TaskManagerCompletingTask.totalUpdateCount++;
        this.onCompleted("done");
    }
}

class TaskManagerFailingCancelTask extends FrameworkTaskBase {
    public static totalCancelCount = 0;
    public cancelCount = 0;

    public override clear(): void {
        super.clear();
        this.cancelCount = 0;
    }

    public override onCancel(reason: string): void {
        this.cancelCount++;
        TaskManagerFailingCancelTask.totalCancelCount++;
        super.onCancel(reason);
        throw new Error("task cancel failure");
    }
}

class TaskManagerCancelTrackingTask extends FrameworkTaskBase {
    public static totalCancelCount = 0;
    public cancelCount = 0;

    public override clear(): void {
        super.clear();
        this.cancelCount = 0;
    }

    public override onCancel(reason: string): void {
        this.cancelCount++;
        TaskManagerCancelTrackingTask.totalCancelCount++;
        super.onCancel(reason);
    }
}

class LaunchThrowingUpdateModule extends FLFrameworkModule {
    public static updateCount = 0;

    public override update(_elapseSeconds: number, _realElapseSec: number): void {
        LaunchThrowingUpdateModule.updateCount++;
        throw new Error("launch update failure");
    }
}

class LaunchTrackingUpdateModule extends FLFrameworkModule {
    public static updateCount = 0;

    public override update(_elapseSeconds: number, _realElapseSec: number): void {
        LaunchTrackingUpdateModule.updateCount++;
    }
}

class LaunchThrowingDestroyModule extends FLFrameworkModule {
    public static destroyCount = 0;

    public override update(_elapseSeconds: number, _realElapseSec: number): void {}

    public override destroy(): void {
        LaunchThrowingDestroyModule.destroyCount++;
        throw new Error("launch destroy failure");
    }
}

class LaunchTrackingDestroyModule extends FLFrameworkModule {
    public static constructorCount = 0;
    public static destroyCount = 0;

    constructor() {
        super();
        LaunchTrackingDestroyModule.constructorCount++;
    }

    public override update(_elapseSeconds: number, _realElapseSec: number): void {}

    public override destroy(): void {
        LaunchTrackingDestroyModule.destroyCount++;
    }
}

class FakeAssetHelper {
    public readonly LoadAssetAgentHelperUpdate = { add(): void {}, remove(): void {} };
    public readonly LoadAssetAgentHelperLoadComplete = { add(): void {}, remove(): void {} };
    public readonly LoadAssetAgentHelperError = { add(): void {}, remove(): void {} };

    private readonly _assetResults = new Map<string, FLAssetHandle<any>>();
    private readonly _prefabResults = new Map<string, FLAssetHandle<any>>();

    public setAssetResult(bundleName: string, assetName: string, handle: FLAssetHandle<any>, assetType?: { name?: string }): void {
        this._assetResults.set(this.createAssetKey(bundleName, assetName, assetType), handle);
    }

    public setPrefabResult(bundleName: string, assetName: string, handle: FLAssetHandle<any>): void {
        this._prefabResults.set(`${bundleName}:${assetName}`, handle);
    }

    public loadAsset<T>(bundleName: string, assetName: string, assetType: new (...args: any[]) => T, loadAssetCallback: (handle: FLAssetHandle<T>) => void): void {
        loadAssetCallback?.((this._assetResults.get(this.createAssetKey(bundleName, assetName, assetType)) ?? null) as FLAssetHandle<T>);
    }

    public async loadAssetAsync<T>(bundleName: string, assetName: string, assetType: new (...args: any[]) => T): Promise<FLAssetHandle<T>> {
        return (this._assetResults.get(this.createAssetKey(bundleName, assetName, assetType)) ?? null) as FLAssetHandle<T>;
    }

    public loadPrefab(bundleName: string, assetName: string, loadAssetCallback: (handle: FLAssetHandle) => void): void {
        loadAssetCallback?.((this._prefabResults.get(`${bundleName}:${assetName}`) ?? null) as FLAssetHandle);
    }

    public async loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle> {
        return (this._prefabResults.get(`${bundleName}:${assetName}`) ?? null) as FLAssetHandle;
    }

    public loadRemote<T>(_url: string, _loadAssetCallback: (handle: FLAssetHandle<T>) => void, _ext?: Object): void {}
    public async loadRemoteAsync<T>(_url: string, _ext?: Object): Promise<T> { return null as T; }
    public loadBundle(_bundleName: string, _loadAssetCallback: (handle: FLAssetHandle) => void): void {}
    public async loadBundleAsync<T>(_bundleName: string): Promise<T> { return null as T; }

    private createAssetKey(bundleName: string, assetName: string, assetType?: { name?: string }): string {
        return `${bundleName}:${assetName}:${assetType?.name ?? ""}`;
    }
}

class TestNetChannel extends NetChannelBase {
    public markConnected(): void {
        this.setState(NetChannelState.Connected);
        this.active = true;
    }
}

class ThrowingUICtrl {
    private _depthInGroup = 0;
    private _uiGroup: unknown = null;
    private readonly _uiHandler: Object;
    private _uiId = 0;
    private _uiCtrlAssetName = "";

    constructor(uiHandler: Object) {
        this._uiHandler = uiHandler;
    }

    get UIID(): number {
        return this._uiId;
    }

    get uiCtrlAssetName(): string {
        return this._uiCtrlAssetName;
    }

    get uiHandler(): Object {
        return this._uiHandler;
    }

    get uiGroup(): unknown {
        return this._uiGroup;
    }

    get depthInGroup(): number {
        return this._depthInGroup;
    }

    get pauseCoverdUICtrl(): boolean {
        return false;
    }

    onInit(UIID: number, uiCtrlAssetName: string, uiGroup: unknown): void {
        this._uiId = UIID;
        this._uiCtrlAssetName = uiCtrlAssetName;
        this._uiGroup = uiGroup;
    }

    onShow(): void {
        throw new Error("UI show failure.");
    }

    onRecycle(): void {}
    onClose(isShutdown: boolean, userData?: Object): void { void isShutdown; void userData; }
    onPause(): void {}
    onResume(): void {}
    onCover(): void {}
    onUncover(): void {}
    onActive(userData?: Object): void { void userData; }
    onUpdate(elapseSeconds: number, realElapseSec: number): void { void elapseSeconds; void realElapseSec; }
    onDepthChanged(uiGroupDepth: number, depthInGroup: number): void {
        void uiGroupDepth;
        this._depthInGroup = depthInGroup;
    }
}

class ThrowingEntity {
    private readonly _handle: Object;
    private _id = 0;
    private _entityAssetName = "";
    private _entityGroup: unknown = null;

    constructor(handle: Object) {
        this._handle = handle;
    }

    get id(): number {
        return this._id;
    }

    get bundleName(): string {
        return "";
    }

    get entityAssetName(): string {
        return this._entityAssetName;
    }

    get handle(): Object {
        return this._handle;
    }

    get entityGroup(): unknown {
        return this._entityGroup;
    }

    onInit(entityId: number, entityAssetName: string, entityGroup: unknown): void {
        this._id = entityId;
        this._entityAssetName = entityAssetName;
        this._entityGroup = entityGroup;
    }

    onRecycle(): void {}

    onShow(): void {
        throw new Error("Entity show failure.");
    }

    onHide(isShutdown: boolean, userData: Object): void { void isShutdown; void userData; }
    onAttached(childEntity: unknown, userData: Object): void { void childEntity; void userData; }
    onDetached(childEntity: unknown, userData: Object): void { void childEntity; void userData; }
    onAttachTo(parentEntity: unknown, userData: Object): void { void parentEntity; void userData; }
    onDetachFrom(parentEntity: unknown, userData: Object): void { void parentEntity; void userData; }
    onUpdate(elapseSeconds: number, realElapseSeconds: number): void { void elapseSeconds; void realElapseSeconds; }
}

class ThrowingCloseUICtrl {
    private _depthInGroup = 0;
    private _uiGroup: unknown = null;
    private readonly _uiHandler: Object;
    private _uiId = 0;
    private _uiCtrlAssetName = "";
    public closeCount = 0;
    public recycleCount = 0;

    constructor(uiHandler: Object) {
        this._uiHandler = uiHandler;
    }

    get UIID(): number {
        return this._uiId;
    }

    get uiCtrlAssetName(): string {
        return this._uiCtrlAssetName;
    }

    get uiHandler(): Object {
        return this._uiHandler;
    }

    get uiGroup(): unknown {
        return this._uiGroup;
    }

    get depthInGroup(): number {
        return this._depthInGroup;
    }

    get pauseCoverdUICtrl(): boolean {
        return false;
    }

    onInit(UIID: number, uiCtrlAssetName: string, uiGroup: unknown): void {
        this._uiId = UIID;
        this._uiCtrlAssetName = uiCtrlAssetName;
        this._uiGroup = uiGroup;
    }

    onShow(): void {}

    onRecycle(): void {
        this.recycleCount++;
    }

    onClose(): void {
        this.closeCount++;
        throw new Error("UI close failure.");
    }

    onPause(): void {}
    onResume(): void {}
    onCover(): void {}
    onUncover(): void {}
    onActive(userData?: Object): void { void userData; }
    onUpdate(elapseSeconds: number, realElapseSec: number): void { void elapseSeconds; void realElapseSec; }
    onDepthChanged(uiGroupDepth: number, depthInGroup: number): void {
        void uiGroupDepth;
        this._depthInGroup = depthInGroup;
    }
}

class ThrowingHideEntity {
    private readonly _handle: Object;
    private _id = 0;
    private _entityAssetName = "";
    private _entityGroup: unknown = null;
    public hideCount = 0;
    public recycleCount = 0;

    constructor(handle: Object) {
        this._handle = handle;
    }

    get id(): number {
        return this._id;
    }

    get bundleName(): string {
        return "";
    }

    get entityAssetName(): string {
        return this._entityAssetName;
    }

    get handle(): Object {
        return this._handle;
    }

    get entityGroup(): unknown {
        return this._entityGroup;
    }

    onInit(entityId: number, entityAssetName: string, entityGroup: unknown): void {
        this._id = entityId;
        this._entityAssetName = entityAssetName;
        this._entityGroup = entityGroup;
    }

    onRecycle(): void {
        this.recycleCount++;
    }

    onShow(): void {}

    onHide(): void {
        this.hideCount++;
        throw new Error("Entity hide failure.");
    }

    onAttached(childEntity: unknown, userData: Object): void { void childEntity; void userData; }
    onDetached(childEntity: unknown, userData: Object): void { void childEntity; void userData; }
    onAttachTo(parentEntity: unknown, userData: Object): void { void parentEntity; void userData; }
    onDetachFrom(parentEntity: unknown, userData: Object): void { void parentEntity; void userData; }
    onUpdate(elapseSeconds: number, realElapseSeconds: number): void { void elapseSeconds; void realElapseSeconds; }
}

class CountingUICtrl {
    private _depthInGroup = 0;
    private _uiGroup: unknown = null;
    private readonly _uiHandler: Object;
    private _uiId = 0;
    private _uiCtrlAssetName = "";
    public closeCount = 0;
    public recycleCount = 0;
    private readonly _shouldThrowOnClose: boolean;

    constructor(uiHandler: Object, shouldThrowOnClose = false) {
        this._uiHandler = uiHandler;
        this._shouldThrowOnClose = shouldThrowOnClose;
    }

    get UIID(): number {
        return this._uiId;
    }

    get uiCtrlAssetName(): string {
        return this._uiCtrlAssetName;
    }

    get uiHandler(): Object {
        return this._uiHandler;
    }

    get uiGroup(): unknown {
        return this._uiGroup;
    }

    get depthInGroup(): number {
        return this._depthInGroup;
    }

    get pauseCoverdUICtrl(): boolean {
        return false;
    }

    onInit(UIID: number, uiCtrlAssetName: string, uiGroup: unknown): void {
        this._uiId = UIID;
        this._uiCtrlAssetName = uiCtrlAssetName;
        this._uiGroup = uiGroup;
    }

    onShow(): void {}

    onRecycle(): void {
        this.recycleCount++;
    }

    onClose(): void {
        this.closeCount++;
        if (this._shouldThrowOnClose) {
            throw new Error("UI bulk close failure.");
        }
    }

    onPause(): void {}
    onResume(): void {}
    onCover(): void {}
    onUncover(): void {}
    onActive(userData?: Object): void { void userData; }
    onUpdate(elapseSeconds: number, realElapseSec: number): void { void elapseSeconds; void realElapseSec; }
    onDepthChanged(uiGroupDepth: number, depthInGroup: number): void {
        void uiGroupDepth;
        this._depthInGroup = depthInGroup;
    }
}

class CountingEntity {
    private readonly _handle: Object;
    private _id = 0;
    private _entityAssetName = "";
    private _entityGroup: unknown = null;
    public hideCount = 0;
    public recycleCount = 0;
    private readonly _shouldThrowOnHide: boolean;

    constructor(handle: Object, shouldThrowOnHide = false) {
        this._handle = handle;
        this._shouldThrowOnHide = shouldThrowOnHide;
    }

    get id(): number {
        return this._id;
    }

    get bundleName(): string {
        return "";
    }

    get entityAssetName(): string {
        return this._entityAssetName;
    }

    get handle(): Object {
        return this._handle;
    }

    get entityGroup(): unknown {
        return this._entityGroup;
    }

    onInit(entityId: number, entityAssetName: string, entityGroup: unknown): void {
        this._id = entityId;
        this._entityAssetName = entityAssetName;
        this._entityGroup = entityGroup;
    }

    onRecycle(): void {
        this.recycleCount++;
    }

    onShow(): void {}

    onHide(): void {
        this.hideCount++;
        if (this._shouldThrowOnHide) {
            throw new Error("Entity bulk hide failure.");
        }
    }

    onAttached(childEntity: unknown, userData: Object): void { void childEntity; void userData; }
    onDetached(childEntity: unknown, userData: Object): void { void childEntity; void userData; }
    onAttachTo(parentEntity: unknown, userData: Object): void { void parentEntity; void userData; }
    onDetachFrom(parentEntity: unknown, userData: Object): void { void parentEntity; void userData; }
    onUpdate(elapseSeconds: number, realElapseSeconds: number): void { void elapseSeconds; void realElapseSeconds; }
}

function createMockNetChannelHelper(): any {
    return {
        binaryType: "arraybuffer",
        deserializeMessageBody(): boolean {
            return true;
        },
        deserializeMessageHeader(): boolean {
            return true;
        },
        init(): void {},
        prepareConnect(): void {},
        sendHeartBeat(): boolean {
            return true;
        },
        serializeMessage(): boolean {
            return true;
        },
        shutDown(): void {}
    };
}

function ensureRegisteredDummyMessage(): void {
    if (!NetMessageCMDHandler.getMessageHandlerByCMD(9001)) {
        NetMessageCMDHandler.addMessageCMDHandler(9001, RegisteredDummyMessage);
    }
}

async function testHttpResultApis(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    (globalThis as any).XMLHttpRequest = FakeXMLHttpRequest;

    try {
        FakeXMLHttpRequest.behaviors = [{
            response: "{\"ok\":true}",
            responseText: "{\"ok\":true}",
            status: 200,
            statusText: "OK",
            type: "success"
        }];

        const httpModule = new HttpModule();
        const result = await httpModule.getResult("/success", "json");
        try {
            assert.equal(result.status, HttpCodeEnum.SUCCESS);
            assert.deepEqual(result.data, { ok: true });
        } finally {
            result.clear();
        }
    } finally {
        (globalThis as any).XMLHttpRequest = previousXhr;
    }
}

async function testHttpDestroyAbortsInflightRequest(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    (globalThis as any).XMLHttpRequest = FakeXMLHttpRequest;

    try {
        FakeXMLHttpRequest.behaviors = [{ type: "manual" }];
        const httpModule = new HttpModule();
        const resultPromise = httpModule.getResult("/slow", "json");
        await Promise.resolve();
        httpModule.destroy();

        const result = await resultPromise;
        try {
            assert.equal(result.status, HttpCodeEnum.AbortError);
        } finally {
            result.clear();
        }
    } finally {
        (globalThis as any).XMLHttpRequest = previousXhr;
    }
}

async function testHttpDedupeSeparatesDifferentHeaders(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    (globalThis as any).XMLHttpRequest = FakeXMLHttpRequest;

    try {
        FakeXMLHttpRequest.instances = [];
        FakeXMLHttpRequest.behaviors = [
            {
                response: "{\"token\":\"a\"}",
                responseText: "{\"token\":\"a\"}",
                status: 200,
                statusText: "OK",
                type: "success"
            },
            {
                response: "{\"token\":\"b\"}",
                responseText: "{\"token\":\"b\"}",
                status: 200,
                statusText: "OK",
                type: "success"
            }
        ];

        const httpModule = new HttpModule();
        const [resultA, resultB] = await Promise.all([
            httpModule.getResult("/dedupe", "json", { Authorization: "Bearer A" }),
            httpModule.getResult("/dedupe", "json", { Authorization: "Bearer B" })
        ]);

        try {
            assert.deepEqual(resultA.data, { token: "a" });
            assert.deepEqual(resultB.data, { token: "b" });
            assert.equal(FakeXMLHttpRequest.instances.length, 2);
        } finally {
            resultA.clear();
            resultB.clear();
        }
    } finally {
        (globalThis as any).XMLHttpRequest = previousXhr;
    }
}

async function testNetworkCloseErrorCodes(): Promise<void> {
    const errors: NetworkErrorCodeEnum[] = [];
    const closeReasons: string[] = [];

    const activeChannel = new WebSocketChannel(1, createMockNetChannelHelper(), 1000);
    activeChannel.onNetChannelClosed = () => {
        closeReasons.push("active");
    };
    activeChannel.onNetChannelError = (_channel, errorCode) => {
        errors.push(errorCode);
    };
    activeChannel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    activeChannel.active = true;
    (activeChannel as any)._onClose({ reason: "server-close" });

    const connectingChannel = new WebSocketChannel(2, createMockNetChannelHelper(), 1000);
    connectingChannel.onNetChannelClosed = () => {
        closeReasons.push("connecting");
    };
    connectingChannel.onNetChannelError = (_channel, errorCode) => {
        errors.push(errorCode);
    };
    connectingChannel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: false, shutDown(): void {} } as any;
    connectingChannel.isConnecting = true;
    (connectingChannel as any)._onClose({ reason: "connect-close" });

    assert.deepEqual(errors, [NetworkErrorCodeEnum.ChannelClosed, NetworkErrorCodeEnum.ConnectClosed]);
    assert.deepEqual(closeReasons, ["active", "connecting"]);
}

async function testNetworkStateTransitions(): Promise<void> {
    const channel = new TestNetChannel(3, createMockNetChannelHelper(), 20);
    assert.equal(channel.state, NetChannelState.Disconnected);

    const connectResult = await channel.connect("ws://mock");
    assert.equal(connectResult, true);
    assert.equal(channel.state, NetChannelState.Connecting);

    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();
    assert.equal(channel.state, NetChannelState.Connected);

    channel.close();
    assert.equal(channel.state, NetChannelState.Disconnected);

    channel.destroy(true);
    assert.equal(channel.state, NetChannelState.Destroyed);
}

async function testNetworkModuleStateLookup(): Promise<void> {
    const networkModule = new NetworkModule();
    assert.equal(networkModule.getNetChannelState(999), null);

    const channel = networkModule.createNetChannel(11, createMockNetChannelHelper(), 100) as any;
    assert.equal(networkModule.getNetChannelState(11), NetChannelState.Disconnected);

    channel.setState(NetChannelState.Connecting);
    assert.equal(networkModule.getNetChannelState(11), NetChannelState.Connecting);
    assert.deepEqual(networkModule.getNetChannelsByState(NetChannelState.Connecting), [channel]);

    networkModule.destroyNetChannel(11);
    assert.equal(networkModule.getNetChannelState(11), null);
}

async function testRpcTimeoutRejects(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(4, createMockNetChannelHelper(), 5);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    await assert.rejects(async () => {
        await channel.sendAsync(new RegisteredDummyMessage(), 5);
    }, /Async task timeout/);

    channel.close();
}

async function testPendingRpcRejectedOnClose(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(5, createMockNetChannelHelper(), 100);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    const pending = channel.sendAsync(new RegisteredDummyMessage(), 100);
    channel.close();

    await assert.rejects(async () => {
        await pending;
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Network channel closed/);
        return true;
    });
}

async function testHeartbeatTimeoutClosesChannel(): Promise<void> {
    const channel = new TestNetChannel(6, createMockNetChannelHelper(), 100);
    const missedCounts: number[] = [];
    const heartbeatHandler: IMessageHeartbeatHandler = {
        heartBeatIntervalSeconds: 100,
        missHeartBeatCountByClose: 1,
        handle(): void {}
    };

    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.heartBeatTimeoutSeconds = 0.01;
    channel.registerHeartBeatHandler(heartbeatHandler);
    channel.onNetChannelMissedHeartBeat = (_channel, count) => {
        missedCounts.push(count);
    };
    channel.markConnected();

    channel.update(0, 0.02);

    assert.deepEqual(missedCounts, [1]);
    assert.equal(channel.state, NetChannelState.Disconnected);
    assert.equal(channel.active, false);
}

async function testDuplicateConnectReturnsFalse(): Promise<void> {
    const previousWebSocket = globalThis.WebSocket;
    (globalThis as any).WebSocket = FakeBrowserWebSocket;
    FakeBrowserWebSocket.instances = [];

    try {
        const channel = new WebSocketChannel(7, createMockNetChannelHelper(), 100);
        const firstConnect = channel.connect("ws://duplicate");
        const secondConnect = await channel.connect("ws://duplicate");

        assert.equal(secondConnect, false);
        assert.equal(channel.state, NetChannelState.Connecting);

        FakeBrowserWebSocket.instances[0].emitOpen();
        assert.equal(await firstConnect, true);
        assert.equal(channel.state, NetChannelState.Connected);

        channel.close();
    } finally {
        (globalThis as any).WebSocket = previousWebSocket;
    }
}

async function testActiveCloseDoesNotEmitNetworkError(): Promise<void> {
    const errors: NetworkErrorCodeEnum[] = [];
    const closedStates: NetChannelState[] = [];
    const channel = new WebSocketChannel(8, createMockNetChannelHelper(), 100);
    const socket = new FakeChannelSocket();

    channel.onNetChannelClosed = () => {
        closedStates.push(channel.state);
    };
    channel.onNetChannelError = (_channel, errorCode) => {
        errors.push(errorCode);
    };
    channel.socket = socket as any;
    channel.active = true;
    (channel as any).setState(NetChannelState.Connected);

    channel.close();

    assert.deepEqual(errors, []);
    assert.deepEqual(closedStates, [NetChannelState.Disconnected]);
    assert.equal(socket.shutDownCount, 1);
    assert.equal(socket.closeCount, 1);
    assert.equal(channel.state, NetChannelState.Disconnected);
}

async function testCloseReleasesPendingSendRequests(): Promise<void> {
    ReferencePool.clearAll();
    ensureRegisteredDummyMessage();

    const channel = new TestNetChannel(9, createMockNetChannelHelper(), 100);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    channel.send(new RegisteredDummyMessage());

    const beforeClose = ReferencePool.getAllReferencePoolInfos().find(info => info.referenceType === NetRequestObject);
    assert.equal(beforeClose?.usingReferenceCount, 1);

    channel.close();

    const afterClose = ReferencePool.getAllReferencePoolInfos().find(info => info.referenceType === NetRequestObject);
    assert.equal(afterClose?.usingReferenceCount ?? 0, 0);
}

async function testNetChannelSendCountersTrackQueueAndSuccess(): Promise<void> {
    ensureRegisteredDummyMessage();

    const channel = new TestNetChannel(91, createMockNetChannelHelper(), 100);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    channel.send(new RegisteredDummyMessage());
    assert.equal(channel.sendMsgCount, 0);
    assert.equal(channel.hasSendMsgCount, 1);

    channel.update(0, 0);

    assert.equal(channel.sendMsgCount, 1);
    assert.equal(channel.hasSendMsgCount, 0);

    channel.close();
}

async function testDeserializeFailureReleasesResponseObject(): Promise<void> {
    ReferencePool.clearAll();
    const errors: NetworkErrorCodeEnum[] = [];
    const helper = {
        binaryType: "arraybuffer" as BinaryType,
        deserializeMessageBody(): boolean {
            throw new Error("bad body");
        },
        deserializeMessageHeader(): boolean {
            return true;
        },
        init(channel: WebSocketChannel): void {
            channel.registerReceiveHeaderHandler({
                bodyData: new Uint8Array([1]),
                errorCode: 0,
                handler(): boolean {
                    return true;
                },
                id: 7001,
                isCompressed: false,
                msgHeaderLength: 0,
                msgLength: 1,
                rpcCallId: 0
            });
        },
        prepareConnect(): void {},
        sendHeartBeat(): boolean {
            return true;
        },
        serializeMessage(): boolean {
            return true;
        },
        shutDown(): void {}
    };

    const channel = new WebSocketChannel(10, helper as any, 100);
    channel.onNetChannelError = (_channel, errorCode) => {
        errors.push(errorCode);
    };

    (channel as any)._onMessage(new Uint8Array([1]));

    const responseInfo = ReferencePool.getAllReferencePoolInfos().find(info => info.referenceType === NetResponseObject);
    assert.equal(responseInfo?.usingReferenceCount ?? 0, 0);
    assert.deepEqual(errors, [NetworkErrorCodeEnum.DeserializeError]);
}

async function testUnregisteredMessageFailsBeforeEnqueue(): Promise<void> {
    const channel = new TestNetChannel(12, createMockNetChannelHelper(), 100);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    assert.throws(() => {
        channel.send(new DummyMessage());
    }, /has not registered a network command id/);
}

async function testObjectPoolTypeNamePairLookup(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const pool = objectPoolModule.createSingleSpawnObjectPool(DummyPooledObject, "lookup-test");

    assert.ok(pool);
    assert.equal(objectPoolModule.hasObjectPool(DummyPooledObject, "lookup-test"), true);
    assert.equal(objectPoolModule.getObjectPool(DummyPooledObject, "lookup-test"), pool);
    assert.equal(objectPoolModule.destroyObjectPool(DummyPooledObject, "lookup-test"), true);
    assert.equal(objectPoolModule.hasObjectPool(DummyPooledObject, "lookup-test"), false);
}

async function testUiRollbackOnOpenFailure(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const released: Array<{ asset: Object; instance: Object }> = [];
    const asset = { name: "ui-asset" };
    const createdInstance = { name: "ui-instance" };

    const assetModule = {
        async loadPrefabAsync(): Promise<any> {
            return {
                asset,
                duration: 0,
                error: null,
                isSucceed: true,
                status: FLLoadAssetStatus.Success
            };
        }
    };

    const uiCtrlHelper = {
        createUICtrl(instance: Object): ThrowingUICtrl {
            return new ThrowingUICtrl(instance);
        },
        getUICtrlShowConfig(): { bundleName: string; prefabPath: string } {
            return { bundleName: "bundle", prefabPath: "ui/test" };
        },
        instantiateUICtrl(): Object {
            return createdInstance;
        },
        releaseUICtrl(uiCtrlAsset: Object, uiCtrlInstance: Object): void {
            released.push({ asset: uiCtrlAsset, instance: uiCtrlInstance });
        }
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("default", { setDepth(): void {} } as any);

    await assert.rejects(async () => {
        await uiModule.openUICtrlAsync(1001, "default");
    }, /UI show failure/);

    assert.equal(uiModule.hasUICtrl(1001), false);
    assert.equal(uiModule.isLoadingUICtrl(1001), false);
    assert.equal((uiModule as any)._instancePool.count, 0);
    assert.equal(released.length, 1);
    assert.equal(released[0].asset, asset);
    assert.equal(released[0].instance, createdInstance);
}

async function testEntityRollbackOnShowFailure(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const entityModule = new EntityModule();
    const released: Array<{ asset: Object; instance: Object }> = [];
    const asset = { name: "entity-asset" };
    const createdInstance = { name: "entity-instance" };

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            void assetName;
            callback({
                asset,
                duration: 0,
                error: null,
                isSucceed: true,
                status: FLLoadAssetStatus.Success
            });
        }
    };

    const entityHelper = {
        createEntity(instance: Object): ThrowingEntity {
            return new ThrowingEntity(instance);
        },
        instantiateEntity(): Object {
            return createdInstance;
        },
        releaseEntity(entityAsset: Object, entityInstance: Object): void {
            released.push({ asset: entityAsset, instance: entityInstance });
        }
    };

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule as any);
    entityModule.setEntityHelper(entityHelper as any);
    entityModule.addEntityGroup("default", 0, 16, Number.MAX_SAFE_INTEGER, 0, {} as any);
    entityModule.showEntity(2001, "monster", "default");

    const entityGroup = entityModule.getEntityGroup("default") as any;
    assert.equal(entityModule.hasEntity(2001), false);
    assert.equal(entityGroup.entityCount, 0);
    assert.equal(entityGroup._instancePool.count, 0);
    assert.equal(released.length, 1);
    assert.equal(released[0].asset, asset);
    assert.equal(released[0].instance, createdInstance);
}

async function testUiCreateContextIncludesShowConfig(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const capturedContexts: Array<{ UIID: number; uiCtrlAssetName: string; bundleName: string; prefabPath: string }> = [];
    const userData = { source: "ui-context-case" };

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            callback({
                asset: { name: assetName },
                duration: 0,
                error: null,
                isSucceed: true,
                status: FLLoadAssetStatus.Success
            });
        }
    };

    const uiCtrlHelper = {
        createUICtrl(instance: Object, _uiGroup: unknown, _userData: Object, context?: any): CountingUICtrl {
            if (context) {
                capturedContexts.push({
                    UIID: context.UIID,
                    uiCtrlAssetName: context.uiCtrlAssetName,
                    bundleName: context.bundleName,
                    prefabPath: context.prefabPath
                });
            }
            return new CountingUICtrl(instance);
        },
        getUICtrlShowConfig(UIID: number): { bundleName: string; prefabPath: string } {
            return { bundleName: "ui-bundle", prefabPath: `panel/ui-${UIID}` };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("default", { setDepth(): void {} } as any);

    uiModule.openUICtrl(3401, "default", userData);

    assert.equal(capturedContexts.length, 1);
    assert.deepEqual(capturedContexts[0], {
        UIID: 3401,
        uiCtrlAssetName: "ui-bundle_panel/ui-3401",
        bundleName: "ui-bundle",
        prefabPath: "panel/ui-3401"
    });
    assert.equal(uiModule.hasUICtrl(3401), true);

    uiModule.closeUICtrl(3401);
    uiModule.update(0, 0);
}

async function testEntityUsesPrefabLoadConfigForBundleAndPath(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const entityModule = new EntityModule();
    let loadedBundleName: string | null = null;
    let loadedPrefabPath = "";
    let capturedContext: { entityAssetName: string; bundleName: string; prefabPath: string } | null = null;

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            loadedBundleName = bundleName;
            loadedPrefabPath = assetName;
            callback({
                asset: { name: assetName },
                duration: 0,
                error: null,
                isSucceed: true,
                status: FLLoadAssetStatus.Success
            });
        }
    };

    const entityHelper = {
        getConfigByAssetName(assetName: string): { bundleName: string; prefabPath: string } {
            assert.equal(assetName, "monster_cfg");
            return { bundleName: "entity-bundle", prefabPath: "monster/monster_cfg" };
        },
        createEntity(instance: Object, _entityGroup: unknown, _userData: Object, context?: any): CountingEntity {
            if (context) {
                capturedContext = {
                    entityAssetName: context.entityAssetName,
                    bundleName: context.bundleName,
                    prefabPath: context.prefabPath
                };
            }
            return new CountingEntity(instance);
        },
        instantiateEntity(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseEntity(): void {}
    };

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule as any);
    entityModule.setEntityHelper(entityHelper as any);
    entityModule.addEntityGroup("default", 0, 16, Number.MAX_SAFE_INTEGER, 0, {} as any);

    entityModule.showEntity(4401, "monster_cfg", "default");

    assert.equal(loadedBundleName, "entity-bundle");
    assert.equal(loadedPrefabPath, "monster/monster_cfg");
    assert.deepEqual(capturedContext, {
        entityAssetName: "monster_cfg",
        bundleName: "entity-bundle",
        prefabPath: "monster/monster_cfg"
    });
    assert.equal(entityModule.hasEntity(4401), true);

    entityModule.hideEntity(4401);
    entityModule.update(0, 0);
}

async function testEntityUsesMappedCacheKeyForInstancePool(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const entityModule = new EntityModule();
    const spawnNames: string[] = [];
    const registerNames: string[] = [];
    const userData = { source: "entity-cache-key-case" };

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            callback({
                asset: { name: `${bundleName ?? "resources"}:${assetName}` },
                duration: 0,
                error: null,
                isSucceed: true,
                status: FLLoadAssetStatus.Success
            });
        }
    };

    const entityHelper = {
        getConfigByAssetName(assetName: string): { bundleName: string; prefabPath: string } {
            assert.equal(assetName, "boss_cfg");
            return { bundleName: "battle", prefabPath: "boss/boss_cfg" };
        },
        createEntity(instance: Object): CountingEntity {
            return new CountingEntity(instance);
        },
        instantiateEntity(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseEntity(): void {}
    };

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule as any);
    entityModule.setEntityHelper(entityHelper as any);
    entityModule.addEntityGroup("default", 0, 16, Number.MAX_SAFE_INTEGER, 0, {} as any);

    const entityGroup = entityModule.getEntityGroup("default") as any;
    const originalSpawn = entityGroup.spawnEntityInstanceObject.bind(entityGroup);
    entityGroup.spawnEntityInstanceObject = (name: string) => {
        spawnNames.push(name);
        return originalSpawn(name);
    };
    const originalRegister = entityGroup.registerEntityInstanceObject.bind(entityGroup);
    entityGroup.registerEntityInstanceObject = (obj: any, spawned: boolean) => {
        registerNames.push(obj.name);
        return originalRegister(obj, spawned);
    };

    entityModule.showEntity(4501, "boss_cfg", "default", 0, userData);
    entityModule.hideEntity(4501);
    entityModule.update(0, 0);
    entityModule.showEntity(4502, "boss_cfg", "default", 0, userData);

    assert.equal(spawnNames[0], "battle_boss/boss_cfg");
    assert.equal(registerNames[0], "battle_boss/boss_cfg");
    assert.equal(spawnNames[1], "battle_boss/boss_cfg");
    assert.equal(entityModule.hasEntity(4502), true);
}

async function testEventPoolDefaultHandlerAndReleaseWithoutSubscribers(): Promise<void> {
    ReferencePool.clearAll();
    const eventPool = new EventPool<TestEventArgs>(EventPoolModeType.AllowNoHandler);
    const received: string[] = [];
    eventPool.setDefaultHandler((_sender, args) => {
        received.push(args.payload);
    });

    const args = TestEventArgs.create("default-hit");
    eventPool.fireNow({}, args);

    assert.deepEqual(received, ["default-hit"]);
    const info = ReferencePool.getAllReferencePoolInfos().find(item => item.referenceType === TestEventArgs);
    assert.equal(info?.usingReferenceCount ?? 0, 0);
}

async function testEventPoolQueuedEventsContinueAfterNoHandlerError(): Promise<void> {
    ReferencePool.clearAll();
    const eventPool = new EventPool<BaseEventArgs>(EventPoolModeType.AllowMultiHandler);
    const received: string[] = [];

    eventPool.subscribe(TestEventArgs.EVENT_ID, (_sender, args) => {
        received.push((args as TestEventArgs).payload);
    });

    eventPool.fire({}, NoHandlerEventArgs.create());
    eventPool.fire({}, TestEventArgs.create("queued-keep-going"));

    assert.throws(() => {
        eventPool.update(0, 0);
    }, /not allow no handler/);

    assert.deepEqual(received, ["queued-keep-going"]);
    assert.equal(eventPool.eventCount, 0);

    const noHandlerInfo = ReferencePool.getAllReferencePoolInfos().find(item => item.referenceType === NoHandlerEventArgs);
    const testEventInfo = ReferencePool.getAllReferencePoolInfos().find(item => item.referenceType === TestEventArgs);
    assert.equal(noHandlerInfo?.usingReferenceCount ?? 0, 0);
    assert.equal(testEventInfo?.usingReferenceCount ?? 0, 0);
}

async function testUiDestroyDrainsRecycleQueue(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const released: Array<{ asset: Object; instance: Object }> = [];
    const recycledIds: number[] = [];
    const asset = { name: "ui-asset" };
    const createdInstance = { name: "ui-instance" };

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            void assetName;
            callback({
                asset,
                duration: 0,
                error: null,
                isSucceed: true,
                status: FLLoadAssetStatus.Success
            });
        }
    };

    const uiCtrlHelper = {
        createUICtrl(instance: Object): any {
            return {
                _depthInGroup: 0,
                _uiGroup: null,
                _uiHandler: instance,
                _uiId: 0,
                _uiCtrlAssetName: "",
                get UIID(): number { return this._uiId; },
                get uiCtrlAssetName(): string { return this._uiCtrlAssetName; },
                get uiHandler(): Object { return this._uiHandler; },
                get uiGroup(): unknown { return this._uiGroup; },
                get depthInGroup(): number { return this._depthInGroup; },
                get pauseCoverdUICtrl(): boolean { return false; },
                onInit(UIID: number, uiCtrlAssetName: string, uiGroup: unknown): void {
                    this._uiId = UIID;
                    this._uiCtrlAssetName = uiCtrlAssetName;
                    this._uiGroup = uiGroup;
                },
                onShow(): void {},
                onRecycle(): void {
                    recycledIds.push(this._uiId);
                },
                onClose(isShutdown: boolean, userData?: Object): void { void isShutdown; void userData; },
                onPause(): void {},
                onResume(): void {},
                onCover(): void {},
                onUncover(): void {},
                onActive(userData?: Object): void { void userData; },
                onUpdate(elapseSeconds: number, realElapseSec: number): void { void elapseSeconds; void realElapseSec; },
                onDepthChanged(uiGroupDepth: number, depthInGroup: number): void { void uiGroupDepth; this._depthInGroup = depthInGroup; }
            };
        },
        getUICtrlShowConfig(): { bundleName: string; prefabPath: string } {
            return { bundleName: "bundle", prefabPath: "ui/destroy" };
        },
        instantiateUICtrl(): Object {
            return createdInstance;
        },
        releaseUICtrl(uiCtrlAsset: Object, uiCtrlInstance: Object): void {
            released.push({ asset: uiCtrlAsset, instance: uiCtrlInstance });
        }
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("default", { setDepth(): void {} } as any);

    const ctrlId = uiModule.openUICtrl(3001, "default");
    assert.equal(ctrlId, 3001);
    uiModule.closeUICtrl(3001);
    uiModule.destroy();

    const pool = (uiModule as any)._instancePool;
    assert.equal(recycledIds.includes(3001), true);
    assert.equal(pool.count, 1);
    assert.equal(pool.canReleaseCount, 1);
    assert.equal(released.length, 0);
}

async function testUiCloseFailureStillRecyclesCtrl(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const asset = { name: "ui-close-asset" };
    const createdInstance = { name: "ui-close-instance" };
    let createdCtrl: ThrowingCloseUICtrl | null = null;

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            void assetName;
            callback({
                asset,
                duration: 0,
                error: null,
                isSucceed: true,
                status: FLLoadAssetStatus.Success
            });
        }
    };

    const uiCtrlHelper = {
        createUICtrl(instance: Object): ThrowingCloseUICtrl {
            createdCtrl = new ThrowingCloseUICtrl(instance);
            return createdCtrl;
        },
        getUICtrlShowConfig(): { bundleName: string; prefabPath: string } {
            return { bundleName: "bundle", prefabPath: "ui/close-failure" };
        },
        instantiateUICtrl(): Object {
            return createdInstance;
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("default", { setDepth(): void {} } as any);

    uiModule.openUICtrl(3101, "default");

    assert.throws(() => {
        uiModule.closeUICtrl(3101);
    }, /UI close failure/);

    assert.equal(uiModule.hasUICtrl(3101), false);
    uiModule.update(0, 0);
    assert.equal(createdCtrl?.closeCount, 1);
    assert.equal(createdCtrl?.recycleCount, 1);
    assert.equal((uiModule as any)._instancePool.count, 1);
    assert.equal((uiModule as any)._instancePool.canReleaseCount, 1);
}

async function testEntityDestroyDrainsRecycleQueue(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const entityModule = new EntityModule();
    const recycledIds: number[] = [];
    const asset = { name: "entity-asset-destroy" };
    const createdInstance = { name: "entity-instance-destroy" };

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            void assetName;
            callback({
                asset,
                duration: 0,
                error: null,
                isSucceed: true,
                status: FLLoadAssetStatus.Success
            });
        }
    };

    const entityHelper = {
        createEntity(instance: Object): any {
            return {
                _id: 0,
                _entityAssetName: "",
                _entityGroup: null,
                _handle: instance,
                get id(): number { return this._id; },
                get bundleName(): string { return ""; },
                get entityAssetName(): string { return this._entityAssetName; },
                get handle(): Object { return this._handle; },
                get entityGroup(): unknown { return this._entityGroup; },
                onInit(entityId: number, entityAssetName: string, entityGroup: unknown): void {
                    this._id = entityId;
                    this._entityAssetName = entityAssetName;
                    this._entityGroup = entityGroup;
                },
                onRecycle(): void {
                    recycledIds.push(this._id);
                },
                onShow(): void {},
                onHide(isShutdown: boolean, userData: Object): void { void isShutdown; void userData; },
                onAttached(childEntity: unknown, userData: Object): void { void childEntity; void userData; },
                onDetached(childEntity: unknown, userData: Object): void { void childEntity; void userData; },
                onAttachTo(parentEntity: unknown, userData: Object): void { void parentEntity; void userData; },
                onDetachFrom(parentEntity: unknown, userData: Object): void { void parentEntity; void userData; },
                onUpdate(elapseSeconds: number, realElapseSeconds: number): void { void elapseSeconds; void realElapseSeconds; }
            };
        },
        instantiateEntity(): Object {
            return createdInstance;
        },
        releaseEntity(): void {}
    };

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule as any);
    entityModule.setEntityHelper(entityHelper as any);
    entityModule.addEntityGroup("default", 0, 16, Number.MAX_SAFE_INTEGER, 0, {} as any);
    const entityGroup = entityModule.getEntityGroup("default") as any;

    entityModule.showEntity(4001, "monster-destroy", "default");
    entityModule.hideEntity(4001);
    entityModule.destroy();

    assert.equal(recycledIds.includes(4001), true);
    assert.equal(entityGroup._instancePool.count, 1);
    assert.equal(entityGroup._instancePool.canReleaseCount, 1);
}

async function testEntityHideFailureStillRecyclesEntity(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const entityModule = new EntityModule();
    const asset = { name: "entity-hide-asset" };
    const createdInstance = { name: "entity-hide-instance" };
    let createdEntity: ThrowingHideEntity | null = null;

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            void assetName;
            callback({
                asset,
                duration: 0,
                error: null,
                isSucceed: true,
                status: FLLoadAssetStatus.Success
            });
        }
    };

    const entityHelper = {
        createEntity(instance: Object): ThrowingHideEntity {
            createdEntity = new ThrowingHideEntity(instance);
            return createdEntity;
        },
        instantiateEntity(): Object {
            return createdInstance;
        },
        releaseEntity(): void {}
    };

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule as any);
    entityModule.setEntityHelper(entityHelper as any);
    entityModule.addEntityGroup("default", 0, 16, Number.MAX_SAFE_INTEGER, 0, {} as any);
    const entityGroup = entityModule.getEntityGroup("default") as any;

    entityModule.showEntity(4101, "monster-hide-failure", "default");

    assert.throws(() => {
        entityModule.hideEntity(4101);
    }, /Entity hide failure/);

    assert.equal(entityModule.hasEntity(4101), false);
    entityModule.update(0, 0);
    assert.equal(createdEntity?.hideCount, 1);
    assert.equal(createdEntity?.recycleCount, 1);
    assert.equal(entityGroup.entityCount, 0);
    assert.equal(entityGroup._instancePool.count, 1);
    assert.equal(entityGroup._instancePool.canReleaseCount, 1);
}

async function testUiCloseAllContinuesAfterFailure(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const createdCtrls = new Map<number, CountingUICtrl>();

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            callback({
                asset: { name: assetName },
                duration: 0,
                error: null,
                isSucceed: true,
                status: FLLoadAssetStatus.Success
            });
        }
    };

    const uiCtrlHelper = {
        createUICtrl(instance: Object): CountingUICtrl {
            const id = Number(String((instance as any).key).split("-").pop());
            const ctrl = new CountingUICtrl(instance, id === 3201);
            createdCtrls.set(id, ctrl);
            return ctrl;
        },
        getUICtrlShowConfig(UIID: number): { bundleName: string; prefabPath: string } {
            return { bundleName: "bundle", prefabPath: `ui/bulk-${UIID}` };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("default", { setDepth(): void {} } as any);

    uiModule.openUICtrl(3201, "default");
    uiModule.openUICtrl(3202, "default");

    assert.throws(() => {
        uiModule.closeAllLoadedUICtrls();
    }, /UI bulk close failure/);

    assert.equal(uiModule.hasUICtrl(3201), false);
    assert.equal(uiModule.hasUICtrl(3202), false);
    uiModule.update(0, 0);
    assert.equal(createdCtrls.get(3201)?.closeCount, 1);
    assert.equal(createdCtrls.get(3202)?.closeCount, 1);
    assert.equal(createdCtrls.get(3201)?.recycleCount, 1);
    assert.equal(createdCtrls.get(3202)?.recycleCount, 1);
}

async function testUiDestroyContinuesAfterCloseFailure(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            callback({
                asset: { name: assetName },
                duration: 0,
                error: null,
                isSucceed: true,
                status: FLLoadAssetStatus.Success
            });
        }
    };

    const uiCtrlHelper = {
        createUICtrl(instance: Object): CountingUICtrl {
            const id = Number(String((instance as any).key).split("-").pop());
            return new CountingUICtrl(instance, id === 3301);
        },
        getUICtrlShowConfig(UIID: number): { bundleName: string; prefabPath: string } {
            return { bundleName: "bundle", prefabPath: `ui/destroy-${UIID}` };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("default", { setDepth(): void {} } as any);
    uiModule.openUICtrl(3301, "default");
    uiModule.openUICtrl(3302, "default");

    assert.throws(() => {
        uiModule.destroy();
    }, /UI bulk close failure/);

    assert.equal((uiModule as any)._uiGroupMap.size, 0);
    assert.equal((uiModule as any)._uiCtrlBeingLoadedMap.size, 0);
    assert.equal((uiModule as any)._recycleQueue.size, 0);
}

async function testEntityHideAllContinuesAfterFailure(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const entityModule = new EntityModule();
    const createdEntities = new Map<number, CountingEntity>();

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            callback({
                asset: { name: assetName },
                duration: 0,
                error: null,
                isSucceed: true,
                status: FLLoadAssetStatus.Success
            });
        }
    };

    const entityHelper = {
        createEntity(instance: Object): CountingEntity {
            const id = Number(String((instance as any).key).split("-").pop());
            const entity = new CountingEntity(instance, id === 4201);
            createdEntities.set(id, entity);
            return entity;
        },
        instantiateEntity(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseEntity(): void {}
    };

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule as any);
    entityModule.setEntityHelper(entityHelper as any);
    entityModule.addEntityGroup("default", 0, 16, Number.MAX_SAFE_INTEGER, 0, {} as any);

    entityModule.showEntity(4201, "monster-bulk-4201", "default");
    entityModule.showEntity(4202, "monster-bulk-4202", "default");

    assert.throws(() => {
        entityModule.hideAllLoadedEntities();
    }, /Entity bulk hide failure/);

    assert.equal(entityModule.hasEntity(4201), false);
    assert.equal(entityModule.hasEntity(4202), false);
    entityModule.update(0, 0);
    assert.equal(createdEntities.get(4201)?.hideCount, 1);
    assert.equal(createdEntities.get(4202)?.hideCount, 1);
    assert.equal(createdEntities.get(4201)?.recycleCount, 1);
    assert.equal(createdEntities.get(4202)?.recycleCount, 1);
}

async function testEntityDestroyContinuesAfterHideFailure(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const entityModule = new EntityModule();

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            callback({
                asset: { name: assetName },
                duration: 0,
                error: null,
                isSucceed: true,
                status: FLLoadAssetStatus.Success
            });
        }
    };

    const entityHelper = {
        createEntity(instance: Object): CountingEntity {
            const id = Number(String((instance as any).key).split("-").pop());
            return new CountingEntity(instance, id === 4301);
        },
        instantiateEntity(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseEntity(): void {}
    };

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule as any);
    entityModule.setEntityHelper(entityHelper as any);
    entityModule.addEntityGroup("default", 0, 16, Number.MAX_SAFE_INTEGER, 0, {} as any);
    entityModule.showEntity(4301, "monster-destroy-4301", "default");
    entityModule.showEntity(4302, "monster-destroy-4302", "default");

    assert.throws(() => {
        entityModule.destroy();
    }, /Entity bulk hide failure/);

    assert.equal((entityModule as any)._entityGroupMap.size, 0);
    assert.equal((entityModule as any)._entityInfoMap.size, 0);
    assert.equal((entityModule as any)._recycleQueue.size, 0);
}

async function testCustomLoggerCaptureFromAsyncQueue(): Promise<void> {
    const capture = new CaptureLogger();
    FLLogger.setLogger(capture);

    try {
        const queue = FLAsyncTaskQueue.create("logger-queue");
        queue.openLog = true;
        queue.append("logger-task", async (_task, progress) => {
            progress(1);
            return true;
        });
        const success = await queue.run();
        assert.equal(success, true);
        assert.equal(capture.infos.some(item => item.includes("[BEGIN] Task: logger-task")), true);
        assert.equal(capture.infos.some(item => item.includes("[FINISH]")), true);
    } finally {
        FLLogger.setLogger();
    }
}

async function testAsyncQueueCreateResetsPooledState(): Promise<void> {
    const queue = FLAsyncTaskQueue.create("pooled-queue");
    queue.openLog = true;
    queue.setOnErrorCallback(() => {});
    ReferencePool.release(queue);

    const reusedQueue = FLAsyncTaskQueue.create("fresh-queue");
    assert.equal(reusedQueue.openLog, false);
    assert.equal((reusedQueue as any)._onErrorCallback, null);
    ReferencePool.release(reusedQueue);
}

async function testAsyncTaskDataClearResetsInternalLinks(): Promise<void> {
    const taskData = FLAsyncTaskData.create("task-a", async () => true, 1);
    taskData.inputData = { stale: true };
    taskData.outputData = { stale: true };
    (taskData as any)._internalParentCancellationToken = { isCancelled: true };
    (taskData as any)._internalRegisterChildQueueCallback = () => {};
    ReferencePool.release(taskData);

    const reusedTaskData = FLAsyncTaskData.create("task-b", async () => true, 1);
    assert.equal(reusedTaskData.inputData, null);
    assert.equal(reusedTaskData.outputData, null);
    assert.equal((reusedTaskData as any)._parentCancellationToken, null);
    assert.equal((reusedTaskData as any)._registerChildQueueCallback, null);
    ReferencePool.release(reusedTaskData);
}

async function testMvvmManualDisposeCleansSubscriptionIndexes(): Promise<void> {
    const context = { name: "ctx" };
    const mvvm = createMVVM({ hp: 100, mp: 50 });

    const unsubscribe = mvvm.subscribe("hp", () => {}, context);
    assert.equal((mvvm as any)._contextSubscriptions.get(context)?.get("hp")?.size ?? 0, 1);
    assert.equal((mvvm as any)._propertySubscriptions.get("hp")?.get(context)?.size ?? 0, 1);

    unsubscribe();

    assert.equal((mvvm as any)._contextSubscriptions.has(context), false);
    assert.equal((mvvm as any)._propertySubscriptions.has("hp"), false);
    mvvm.destroy();
}

async function testObjectPoolKeepsExplicitZeroConfigs(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const pool = objectPoolModule.createSingleSpawnObjectPool(DummyPooledObject, "zero-config", 0, 0, 0, 0);

    assert.equal(pool.autoReleaseInterval, 0);
    assert.equal(pool.capacity, 0);
    assert.equal(pool.expiredTime, 0);
    assert.equal(pool.priority, 0);
}

async function testEventPoolHandlerErrorDoesNotInterruptOtherHandlers(): Promise<void> {
    ReferencePool.clearAll();
    const capture = new CaptureLogger();
    FLLogger.setLogger(capture);

    try {
        const eventPool = new EventPool<TestEventArgs>(EventPoolModeType.AllowNoHandler | EventPoolModeType.AllowMultiHandler);
        const received: string[] = [];
        eventPool.subscribe(TestEventArgs.EVENT_ID, () => {
            throw new Error("boom");
        });
        eventPool.subscribe(TestEventArgs.EVENT_ID, (_sender, args) => {
            received.push(args.payload);
        });

        eventPool.fireNow({}, TestEventArgs.create("keep-going"));

        assert.deepEqual(received, ["keep-going"]);
        assert.equal(capture.errors.some(item => item.includes("Event handler execution failed")), true);
        const info = ReferencePool.getAllReferencePoolInfos().find(item => item.referenceType === TestEventArgs);
        assert.equal(info?.usingReferenceCount ?? 0, 0);
    } finally {
        FLLogger.setLogger();
    }
}

async function testFrameworkMultiMapRemoveLastValueKeepsStructureValid(): Promise<void> {
    const map = new FLFrameworkMultiMap<string, string>();
    map.add("evt", "handler-a");

    assert.equal(map.remove("evt", "handler-a"), true);
    assert.equal(map.contains("evt"), false);
    assert.equal(map.count, 0);

    map.add("evt", "handler-b");
    assert.equal(map.contains("evt", "handler-b"), true);
    assert.equal(map.get("evt")?.count ?? 0, 1);
}

async function testObjectPoolReleaseZeroIsNoOp(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const pool = objectPoolModule.createMultiSpawnObjectPool(DummyPooledObject, "release-zero", 0, 2, Number.MAX_SAFE_INTEGER, 0);
    const objectA = new DummyPooledObject();
    const objectB = new DummyPooledObject();
    objectA.init({ id: "a" }, "a");
    objectB.init({ id: "b" }, "b");

    pool.register(objectA, true);
    pool.register(objectB, true);
    pool.unspawn(objectB);

    assert.equal(pool.count, 2);
    assert.equal(pool.canReleaseCount, 1);

    pool.release(0);

    assert.equal(pool.count, 2);
    assert.equal(pool.canReleaseCount, 1);
}

async function testObjectPoolOperationsAcceptWrapperObject(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const pool = objectPoolModule.createSingleSpawnObjectPool(DummyPooledObject, "wrapper-ops", 0, 4, Number.MAX_SAFE_INTEGER, 0);
    const object = new DummyPooledObject();
    object.init({ id: "wrapper" }, "wrapper");
    pool.register(object, false);

    pool.setLocked(object, true);
    assert.equal(object.locked, true);

    pool.setPriority(object, 9);
    assert.equal(object.priority, 9);

    pool.setLocked(object, false);
    assert.equal((pool as any).releaseObject(object), true);
    assert.equal(pool.count, 0);
}

async function testObjectPoolDoubleUnspawnDoesNotInvokeCallback(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const pool = objectPoolModule.createSingleSpawnObjectPool(TrackingPooledObject, "double-unspawn", 0, 4, Number.MAX_SAFE_INTEGER, 0);
    const object = new TrackingPooledObject();
    object.init({ id: "tracking" }, "tracking");
    pool.register(object, false);

    assert.throws(() => {
        pool.unspawn(object);
    }, /spawn count is less than 0/);
    assert.equal(object.unspawnCount, 0);
}

async function testObjectPoolRejectsDuplicateRegistration(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const pool = objectPoolModule.createSingleSpawnObjectPool(DummyPooledObject, "duplicate-register", 0, 4, Number.MAX_SAFE_INTEGER, 0);
    const object = new DummyPooledObject();
    object.init({ id: "duplicate" }, "duplicate");
    pool.register(object, false);

    assert.throws(() => {
        pool.register(object, false);
    }, /already registered/);
    assert.equal(pool.count, 1);
}

async function testFsmModuleLookupAndDestroyBySemanticKey(): Promise<void> {
    const fsmModule = new FsmModule();
    const owner = new DummyFsmOwner(1);
    const state = new DummyOwnerState();

    const fsm = fsmModule.createFsm(owner, "battle", state);

    assert.equal(fsmModule.count, 1);
    assert.equal(fsmModule.hasFsm(DummyFsmOwner, "battle"), true);
    assert.equal(fsmModule.getFsm(DummyFsmOwner, "battle"), fsm);
    assert.equal(fsmModule.destroyFsm(DummyFsmOwner, "battle"), true);
    assert.equal(fsmModule.count, 0);
}

async function testFsmModuleBlocksDuplicateSemanticKey(): Promise<void> {
    const fsmModule = new FsmModule();
    const owner = new DummyFsmOwner(2);

    fsmModule.createFsm(owner, "duplicate", new DummyOwnerState());

    assert.throws(() => {
        fsmModule.createFsm(owner, "duplicate", new DummyOwnerState());
    }, /already exists/);
}

async function testFsmStartFailureDoesNotEnterRunningState(): Promise<void> {
    const fsmModule = new FsmModule();
    const owner = new DummyFsmOwner(3);
    const fsm = fsmModule.createFsm(owner, "start-failure", new ThrowOnEnterStartState());

    assert.throws(() => {
        fsm.start(ThrowOnEnterStartState);
    }, /start enter failure/);
    assert.equal(fsm.isRunning, false);
    assert.equal(fsm.currentState, null);
    assert.equal(fsm.currentStateTime, 0);
}

async function testFsmChangeStateFailureKeepsPreviousState(): Promise<void> {
    const fsmModule = new FsmModule();
    const owner = new DummyFsmOwner(4);
    const stableState = new StableOwnerState();
    const fsm = fsmModule.createFsm(owner, "change-failure", stableState, new ThrowOnEnterChangeState());

    fsm.start(StableOwnerState);
    fsm.update(1.5, 1.5);

    assert.throws(() => {
        stableState.changeTo(fsm, ThrowOnEnterChangeState);
    }, /change enter failure/);
    assert.equal(fsm.currentState, stableState);
    assert.equal(fsm.currentStateTime, 1.5);
}

async function testFsmCreateFailureReleasesReference(): Promise<void> {
    ReferencePool.clearAll();
    const fsmModule = new FsmModule();
    const owner = new DummyFsmOwner(5);

    assert.throws(() => {
        fsmModule.createFsm(owner, "init-failure", new ThrowOnInitOwnerState());
    }, /init failure/);

    const info = ReferencePool.getAllReferencePoolInfos().find(item => item.referenceType === Fsm);
    assert.equal(info?.usingReferenceCount ?? 0, 0);
    assert.equal(fsmModule.count, 0);
}

async function testFsmCreateInvalidOwnerThrowsFrameworkException(): Promise<void> {
    assert.throws(() => {
        Fsm.create("invalid-owner", null as unknown as DummyFsmOwner, new DummyOwnerState());
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /owner is invalid/);
        return true;
    });
}

async function testFsmDestroyFailureStillRemovesModuleEntryAndReleasesReference(): Promise<void> {
    ReferencePool.clearAll();

    const fsmModule = new FsmModule();
    const owner = new DummyFsmOwner(6);
    const fsm = fsmModule.createFsm(owner, "destroy-failure", new ThrowOnExitDestroyOwnerState());
    fsm.start(ThrowOnExitDestroyOwnerState);

    assert.throws(() => {
        fsmModule.destroyFsm(DummyFsmOwner, "destroy-failure");
    }, /exit failure/);

    assert.equal(fsm.isDestroyed, true);
    assert.equal(fsmModule.count, 0);
    assert.equal(fsmModule.hasFsm(DummyFsmOwner, "destroy-failure"), false);

    const info = ReferencePool.getAllReferencePoolInfos().find(item => item.referenceType === Fsm);
    assert.equal(info?.usingReferenceCount ?? 0, 0);
}

async function testFsmModuleDestroyInvalidArgsThrowsFrameworkException(): Promise<void> {
    const fsmModule = new FsmModule();
    assert.throws(() => {
        (fsmModule as any).destroyFsm(123);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Invalid arguments for destroyFsm/);
        return true;
    });
}

async function testFsmStateChangeInvalidFsmThrowsFrameworkException(): Promise<void> {
    const state = new StableOwnerState();
    assert.throws(() => {
        state.changeTo(null as unknown as IFsm<DummyFsmOwner>, DummyOwnerState);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /FSM is invalid/);
        return true;
    });
}

async function testFsmModuleShutdownContinuesAfterFsmDestroyFailure(): Promise<void> {
    ReferencePool.clearAll();

    const fsmModule = new FsmModule();
    fsmModule.createFsm(new DummyFsmOwner(7), "bad-shutdown", new ThrowOnDestroyOnlyOwnerState());
    fsmModule.createFsm(new DummyFsmOwner(8), "good-shutdown", new DummyOwnerState());

    assert.throws(() => {
        fsmModule.shutdown();
    }, /destroy failure/);

    assert.equal(fsmModule.count, 0);
    assert.equal(fsmModule.hasFsm(DummyFsmOwner, "bad-shutdown"), false);
    assert.equal(fsmModule.hasFsm(DummyFsmOwner, "good-shutdown"), false);

    const info = ReferencePool.getAllReferencePoolInfos().find(item => item.referenceType === Fsm);
    assert.equal(info?.usingReferenceCount ?? 0, 0);
}

async function testProcedureDestroyUnregistersFsm(): Promise<void> {
    const fsmModule = new FsmModule();
    const procedureModule = new ProcedureModule();

    procedureModule.initialize(fsmModule, new DummyProcedureA());
    assert.equal(fsmModule.count, 1);

    procedureModule.destroy();

    assert.equal(fsmModule.count, 0);
}

async function testProcedureReinitializeReplacesExistingFsm(): Promise<void> {
    const fsmModule = new FsmModule();
    const procedureModule = new ProcedureModule();

    procedureModule.initialize(fsmModule, new DummyProcedureA());
    procedureModule.startProcedure(DummyProcedureA);
    assert.equal(procedureModule.hasProcedure(DummyProcedureA), true);
    assert.equal(fsmModule.count, 1);

    procedureModule.initialize(fsmModule, new DummyProcedureB());

    assert.equal(fsmModule.count, 1);
    assert.equal(procedureModule.hasProcedure(DummyProcedureA), false);
    assert.equal(procedureModule.hasProcedure(DummyProcedureB), true);
}

async function testProcedureCurrentAccessRequiresRunningState(): Promise<void> {
    const fsmModule = new FsmModule();
    const procedureModule = new ProcedureModule();

    procedureModule.initialize(fsmModule, new DummyProcedureA());

    assert.throws(() => {
        void procedureModule.currentProcedure;
    }, /has not started yet/);
    assert.throws(() => {
        void procedureModule.currentProcedureStayTime;
    }, /has not started yet/);

    procedureModule.startProcedure(DummyProcedureA);

    assert.equal(procedureModule.currentProcedure instanceof DummyProcedureA, true);
    assert.equal(procedureModule.currentProcedureStayTime, 0);
}

async function testProcedureInitializeRequiresProcedures(): Promise<void> {
    const fsmModule = new FsmModule();
    const procedureModule = new ProcedureModule();

    assert.throws(() => {
        procedureModule.initialize(fsmModule);
    }, /at least one procedure/);
    assert.equal(fsmModule.count, 0);
}

async function testProcedureInvalidReinitializeKeepsExistingFsm(): Promise<void> {
    const fsmModule = new FsmModule();
    const procedureModule = new ProcedureModule();

    procedureModule.initialize(fsmModule, new DummyProcedureA());
    procedureModule.startProcedure(DummyProcedureA);

    assert.throws(() => {
        procedureModule.initialize(fsmModule, new DummyProcedureA(), new DummyProcedureA());
    }, /already exists/);

    assert.equal(fsmModule.count, 1);
    assert.equal(procedureModule.hasProcedure(DummyProcedureA), true);
    assert.equal(procedureModule.currentProcedure instanceof DummyProcedureA, true);
}

async function testProcedureDestroyFailureStillResetsInternalState(): Promise<void> {
    const fsmModule = new ThrowOnDestroyFsmModule();
    const procedureModule = new ProcedureModule();

    procedureModule.initialize(fsmModule, new DummyProcedureA());
    assert.throws(() => {
        procedureModule.destroy();
    }, /fsm destroy failure/);

    assert.throws(() => {
        procedureModule.startProcedure(DummyProcedureA);
    }, /initialize procedure first/);
}

async function testFrameworkLaunchUpdateContinuesAfterModuleFailure(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    LaunchThrowingUpdateModule.updateCount = 0;
    LaunchTrackingUpdateModule.updateCount = 0;

    FLFrameworkLaunch.getModule(LaunchThrowingUpdateModule);
    FLFrameworkLaunch.getModule(LaunchTrackingUpdateModule);

    assert.throws(() => {
        FLFrameworkLaunch.update(0, 0);
    }, /launch update failure/);

    assert.equal(LaunchThrowingUpdateModule.updateCount, 1);
    assert.equal(LaunchTrackingUpdateModule.updateCount, 1);

    FLFrameworkLaunch.shutdown();
}

async function testFrameworkLaunchShutdownContinuesAfterModuleFailure(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    LaunchThrowingDestroyModule.destroyCount = 0;
    LaunchTrackingDestroyModule.destroyCount = 0;
    LaunchTrackingDestroyModule.constructorCount = 0;

    FLFrameworkLaunch.getModule(LaunchTrackingDestroyModule);
    FLFrameworkLaunch.getModule(LaunchThrowingDestroyModule);

    assert.throws(() => {
        FLFrameworkLaunch.shutdown();
    }, /launch destroy failure/);

    assert.equal(LaunchThrowingDestroyModule.destroyCount, 1);
    assert.equal(LaunchTrackingDestroyModule.destroyCount, 1);
    assert.equal(LaunchTrackingDestroyModule.constructorCount, 1);

    FLFrameworkLaunch.getModule(LaunchTrackingDestroyModule);
    assert.equal(LaunchTrackingDestroyModule.constructorCount, 2);
    FLFrameworkLaunch.shutdown();
}

async function testTaskPoolShutdownReleasesTasksAndShutsAgents(): Promise<void> {
    ReferencePool.clearAll();

    const taskPool = new TaskPool<TaskPoolDummyTask>();
    const freeAgent = new CaptureTaskAgent();
    const workingAgent = new CaptureTaskAgent();
    workingAgent.startStatus = StartTaskStatus.CanResume;

    const waitingTask = ReferencePool.acquire(TaskPoolDummyTask);
    waitingTask.init(1, 0);

    const workingTask = ReferencePool.acquire(TaskPoolDummyTask);
    workingTask.init(2, 0);

    taskPool.addAgent(workingAgent);
    taskPool.addTask(waitingTask);
    taskPool.addTask(workingTask);
    taskPool.update(0, 0);
    taskPool.addAgent(freeAgent);

    assert.equal(taskPool.waitingTaskCount, 1);
    assert.equal(taskPool.workingAgentCount, 1);

    taskPool.shutdown();

    assert.equal(taskPool.waitingTaskCount, 0);
    assert.equal(taskPool.workingAgentCount, 0);
    assert.equal(taskPool.freeAgentCount, 0);
    assert.equal(workingAgent.resetCount, 1);
    assert.equal(freeAgent.shutdownCount, 1);
    assert.equal(workingAgent.shutdownCount, 1);

    const taskInfo = ReferencePool.getAllReferencePoolInfos().find(info => info.referenceType === TaskPoolDummyTask);
    assert.equal(taskInfo?.usingReferenceCount ?? 0, 0);
}

async function testAsyncTaskChainReleasesSubTaskData(): Promise<void> {
    ReferencePool.clearAll();

    const chain = new FLAsyncTaskChain();
    chain.initialize("chain");
    chain.addSubTask(ChainLeafTask, "leaf");

    const taskData = FLAsyncTaskData.create("parent", async () => true, 1);
    try {
        const success = await chain.execute(taskData, () => {});
        assert.equal(success, true);
    } finally {
        ReferencePool.release(taskData);
    }

    const info = ReferencePool.getAllReferencePoolInfos().find(item => item.referenceType === FLAsyncTaskData);
    assert.equal(info?.usingReferenceCount ?? 0, 0);
}

async function testAsyncTaskChainPropagatesSubTaskOutput(): Promise<void> {
    const chain = new FLAsyncTaskChain();
    chain.initialize("chain-output");
    chain.addSubTask(ChainOutputProducerTask, "producer");
    chain.addSubTask(ChainOutputConsumerTask, "consumer");

    const taskData = FLAsyncTaskData.create("parent-output", async () => true, 1);
    try {
        const success = await chain.execute(taskData, () => {});
        assert.equal(success, true);
        assert.equal(taskData.outputData, "step-1->step-2");
    } finally {
        ReferencePool.release(taskData);
    }
}

async function testAsyncQueueParallelProgressSupportsDuplicateNames(): Promise<void> {
    const queue = FLAsyncTaskQueue.create("duplicate-progress");
    queue.executeMode = FLAsyncTaskExecuteMode.PARALLEL;
    const progresses: number[] = [];

    queue.append("same-name", async (_task, progress) => {
        progress(1);
        return true;
    }, 1);
    queue.append("same-name", async (_task, progress) => {
        progress(1);
        return true;
    }, 3);

    const success = await queue.run((value) => {
        progresses.push(value);
    });

    assert.equal(success, true);
    assert.equal(progresses.some(value => value === 0.25), true);
    assert.equal(progresses[progresses.length - 1], 1);

    ReferencePool.release(queue);
}

async function testAsyncQueueRegisterChildQueueDoesNotOverrideClear(): Promise<void> {
    const parentQueue = FLAsyncTaskQueue.create("parent-queue");
    const childQueue = FLAsyncTaskQueue.create("child-queue");

    parentQueue.createCancellationToken();
    parentQueue.append("parent-task", async (task, progress) => {
        task.registerChildQueue(childQueue);
        progress(1);
        return true;
    });

    const success = await parentQueue.run();

    assert.equal(success, true);
    assert.equal(Object.prototype.hasOwnProperty.call(childQueue, "clear"), false);

    ReferencePool.release(childQueue);
    ReferencePool.release(parentQueue);
}

async function testAsyncQueueAppendQueueUsesCustomWeightForProgress(): Promise<void> {
    const parentQueue = FLAsyncTaskQueue.create("parent-weight");
    const childQueue = FLAsyncTaskQueue.create("child-weight");
    const progresses: number[] = [];

    childQueue.append("heavy-child", async (_task, progress) => {
        progress(1);
        return true;
    }, 5);

    parentQueue.appendQueue(childQueue, 1);
    parentQueue.append("tail-task", async (_task, progress) => {
        progress(1);
        return true;
    }, 1);

    const success = await parentQueue.run((value) => {
        progresses.push(value);
    });

    assert.equal(success, true);
    assert.equal(progresses.some(value => value === 0.5), true);
    assert.equal(progresses.every(value => value <= 1), true);

    ReferencePool.release(parentQueue);
}

async function testTaskManagerCreateTaskUsesDefaultPriorityWhenOmitted(): Promise<void> {
    const taskManager = new TaskManager();

    const task = taskManager.createTask(TaskManagerDummyTask);

    try {
        assert.equal(task.priority, task.defaultPriority);
    } finally {
        taskManager.destroy();
    }
}

async function testTaskManagerCancelAllTasksAliasWorks(): Promise<void> {
    const taskManager = new TaskManager();
    const taskA = taskManager.createTask(TaskManagerDummyTask);
    const taskB = taskManager.createTask(TaskManagerDummyTask, 10);

    try {
        taskManager.cancelAllTasks("alias-check");

        assert.equal(taskA.status, TaskStatus.Canceled);
        assert.equal(taskB.status, TaskStatus.Canceled);
    } finally {
        taskManager.destroy();
    }
}

async function testTaskManagerUpdateContinuesAfterTaskFailure(): Promise<void> {
    TaskManagerFailingUpdateTask.totalUpdateCount = 0;
    TaskManagerCompletingTask.totalUpdateCount = 0;
    const taskManager = new TaskManager();
    taskManager.createTask(TaskManagerFailingUpdateTask, 10);
    taskManager.createTask(TaskManagerCompletingTask, 0);

    assert.throws(() => {
        taskManager.update(0, 0);
    }, /task update failure/);

    assert.equal(TaskManagerFailingUpdateTask.totalUpdateCount, 1);
    assert.equal(TaskManagerCompletingTask.totalUpdateCount, 1);
    assert.equal(taskManager.count, 0);
}

async function testTaskManagerCancelAllContinuesAfterCancelFailure(): Promise<void> {
    TaskManagerFailingCancelTask.totalCancelCount = 0;
    TaskManagerCancelTrackingTask.totalCancelCount = 0;
    const taskManager = new TaskManager();
    taskManager.createTask(TaskManagerFailingCancelTask, 10);
    taskManager.createTask(TaskManagerCancelTrackingTask, 0);

    assert.throws(() => {
        taskManager.cancelAllTasks("batch-cancel");
    }, /task cancel failure/);

    assert.equal(TaskManagerFailingCancelTask.totalCancelCount, 1);
    assert.equal(TaskManagerCancelTrackingTask.totalCancelCount, 1);

    taskManager.update(0, 0);
    assert.equal(taskManager.count, 0);
}

async function testTaskManagerDestroyContinuesAfterCancelFailure(): Promise<void> {
    TaskManagerFailingCancelTask.totalCancelCount = 0;
    TaskManagerCancelTrackingTask.totalCancelCount = 0;
    const taskManager = new TaskManager();
    taskManager.createTask(TaskManagerFailingCancelTask, 10);
    taskManager.createTask(TaskManagerCancelTrackingTask, 0);

    assert.throws(() => {
        taskManager.destroy();
    }, /task cancel failure/);

    assert.equal(TaskManagerFailingCancelTask.totalCancelCount, 1);
    assert.equal(TaskManagerCancelTrackingTask.totalCancelCount, 1);
    assert.equal(taskManager.count, 0);
}

async function testFrameworkExportsTaskNamespace(): Promise<void> {
    assert.ok(frameworkExports.task);
    assert.equal(typeof frameworkExports.task.TaskManager, "function");
    assert.equal(typeof frameworkExports.task.TaskPool, "function");
    assert.equal(typeof frameworkExports.task.FLAsyncTaskQueue, "function");
    assert.equal(typeof frameworkExports.task.FLAsyncTaskChain, "function");
}

async function testFrameworkExportsCocosAdapterNamespace(): Promise<void> {
    assert.ok((frameworkExports as any).cocosAdapter);
    assert.equal(typeof (frameworkExports as any).cocosAdapter.bootstrapCocosFramework, "function");
    assert.equal(typeof (frameworkExports as any).cocosAdapter.CocosAssetHelper, "function");
    assert.equal(typeof (frameworkExports as any).LogicalAssetAddressResolver, "function");
}

async function testFrameworkExportsUnityAdapterNamespace(): Promise<void> {
    assert.ok((unityFrameworkExports as any).unityAdapter);
    assert.equal(typeof (unityFrameworkExports as any).unityAdapter.bindUnityFrameworkAdapters, "function");
    assert.equal(typeof (unityFrameworkExports as any).unityAdapter.UnityAssetHelper, "function");
    assert.equal(typeof (unityFrameworkExports as any).LogicalAssetAddressResolver, "function");
}

async function testFrameworkExportsGodotAdapterNamespace(): Promise<void> {
    assert.ok((godotFrameworkExports as any).godotAdapter);
    assert.equal(typeof (godotFrameworkExports as any).godotAdapter.bindGodotFrameworkAdapters, "function");
    assert.equal(typeof (godotFrameworkExports as any).godotAdapter.GodotAssetHelper, "function");
    assert.equal(typeof (godotFrameworkExports as any).LogicalAssetAddressResolver, "function");
}

async function testAssetModuleScopedCacheSeparatesBundles(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const assetA = { id: "bundle-a" };
    const assetB = { id: "bundle-b" };

    assetHelper.setAssetResult("bundle-a", "hero", FLAssetHandle.create(assetA, 0, null), Object);
    assetHelper.setAssetResult("bundle-b", "hero", FLAssetHandle.create(assetB, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);

    const handleA = await assetModule.loadAssetAsync("bundle-a", "hero", Object);
    const handleB = await assetModule.loadAssetAsync("bundle-b", "hero", Object);

    try {
        assert.equal(assetModule.getAsset("bundle-a", "hero", Object), assetA);
        assert.equal(assetModule.getAsset("bundle-b", "hero", Object), assetB);
        assert.equal(assetModule.getAsset("hero"), assetB);
    } finally {
        handleA?.clear();
        handleB?.clear();
    }
}

async function testAssetModuleFailedLoadDoesNotDeleteOtherScopedCache(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const prefabAsset = { id: "prefab-a" };

    assetHelper.setPrefabResult("bundle-a", "ui/main", FLAssetHandle.create(prefabAsset, 0, null));
    assetHelper.setPrefabResult("bundle-b", "ui/main", FLAssetHandle.create(null, 0, new Error("missing")));
    assetModule.addLoadAssetAgentHelper(assetHelper as any);

    const successHandle = await assetModule.loadPrefabAsync("bundle-a", "ui/main");
    const failedHandle = await assetModule.loadPrefabAsync("bundle-b", "ui/main");

    try {
        assert.equal(assetModule.getAsset("bundle-a", "ui/main"), prefabAsset);
        assert.equal(assetModule.getAsset("bundle-b", "ui/main"), null);
        assert.equal(assetModule.getAsset("ui/main"), prefabAsset);
    } finally {
        successHandle?.clear();
        failedHandle?.clear();
    }
}

async function testAssetModuleDestroyClearsCacheAndHelper(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const cachedAsset = { id: "asset-before-destroy" };

    assetHelper.setAssetResult("bundle-a", "hero", FLAssetHandle.create(cachedAsset, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);

    const handle = await assetModule.loadAssetAsync("bundle-a", "hero", Object);
    try {
        assert.equal(assetModule.getAsset("bundle-a", "hero", Object), cachedAsset);
    } finally {
        handle?.clear();
    }

    assetModule.destroy();

    assert.equal(assetModule.getAsset("bundle-a", "hero", Object), null);
    assert.throws(() => {
        assetModule.loadBundle("bundle-a", () => {});
    }, /Asset helper is invalid/);
}

async function testUnityAssetHelperSupportsPartialBridgeHooks(): Promise<void> {
    const helper = new UnityAssetHelper({
        bridge: {
            async loadPrefab(address) {
                return {
                    key: address.addressKey
                };
            }
        }
    });

    const prefabHandle = await helper.loadPrefabAsync("ui", "main/window");
    try {
        assert.equal((prefabHandle.asset as { key: string }).key, "ui/main/window");
    } finally {
        prefabHandle.clear();
    }

    await assert.rejects(async () => {
        await helper.loadBundleAsync("ui");
    }, /UnityAssetHelper 缺少 bundle 桥接实现: ui\/ui/);
}

async function testGodotAssetHelperSupportsMissingBridgeMessageFactory(): Promise<void> {
    const helper = new GodotAssetHelper({
        bridge: {},
        missingBridgeMessageFactory(context) {
            return `custom missing ${context.operation}`;
        }
    });

    await assert.rejects(async () => {
        await helper.loadPrefabAsync("ui", "main/window");
    }, /custom missing prefab/);
}

async function testLocalizationDestroyClearsLanguageChangedSubscribers(): Promise<void> {
    const localizationModule = new LocalizationModule();
    let changedCount = 0;
    const handler = () => {
        changedCount++;
    };

    localizationModule.languageChangedEvent.add(handler);
    localizationModule.setLanguage(LanguageType.ChineseSimplified);
    assert.equal(changedCount, 1);

    localizationModule.destroy();
    localizationModule.setLanguage(LanguageType.English);

    assert.equal(changedCount, 1);
}

async function testBrowserLocalizationStorageIgnoresInvalidLanguageValues(): Promise<void> {
    const previousLocalStorage = (globalThis as any).localStorage;
    const storage = new BrowserLocalizationStorage("test.language");
    (globalThis as any).localStorage = {
        getItem(): string {
            return "999";
        },
        setItem(): void {}
    };

    try {
        assert.equal(storage.loadLanguage(), null);
    } finally {
        (globalThis as any).localStorage = previousLocalStorage;
    }
}

async function testLocalizationRestoreIgnoresInvalidStoredLanguage(): Promise<void> {
    const localizationModule = new LocalizationModule();
    localizationModule.setFallbackLanguage(LanguageType.Japanese);
    localizationModule.setLocalizationStorage({
        loadLanguage(): LanguageType {
            return 999 as LanguageType;
        },
        saveLanguage(): void {}
    });

    const language = await localizationModule.restoreLanguageAsync(LanguageType.English);

    assert.equal(language, LanguageType.English);
    assert.equal(localizationModule.language, LanguageType.English);
}

async function testLocalizationLoadRejectsInvalidTextMap(): Promise<void> {
    const localizationModule = new LocalizationModule();
    localizationModule.setLanguage(LanguageType.English);
    localizationModule.setLocalizationSource({
        loadTexts(): LocalizationTextMap {
            return ["bad-data"] as unknown as LocalizationTextMap;
        }
    });

    await assert.rejects(async () => {
        await localizationModule.loadTextsAsync();
    }, /plain object map/);
}

async function testRemoteLocalizationSourceRequiresFetcher(): Promise<void> {
    const previousFetch = (globalThis as any).fetch;
    delete (globalThis as any).fetch;

    try {
        assert.throws(() => {
            new RemoteLocalizationSource({
                urlBuilder: (language) => `/localization/${language}.json`
            });
        }, /fetcher is invalid/);
    } finally {
        (globalThis as any).fetch = previousFetch;
    }
}

async function testRemoteLocalizationSourceRejectsInvalidTransformResult(): Promise<void> {
    const source = new RemoteLocalizationSource({
        fetcher: async () => ({
            json: async () => ({ ok: true }),
            ok: true,
            status: 200,
            statusText: "OK"
        } as Response),
        transform(): LocalizationTextMap {
            return ["bad-data"] as unknown as LocalizationTextMap;
        },
        urlBuilder: () => "/mock.json"
    });

    await assert.rejects(async () => {
        await source.loadTexts(LanguageType.English);
    }, /remote texts are invalid/);
}

async function testJsonLocalizationSourceRejectsInvalidRegistryEntry(): Promise<void> {
    const source = new JsonLocalizationSource({
        [String(LanguageType.English)]: ["bad-data"] as unknown as LocalizationTextMap
    });

    assert.throws(() => {
        source.loadTexts(LanguageType.English);
    }, /json texts are invalid/);
}

async function testFLZipThrowsWithoutHelper(): Promise<void> {
    (FLZip as any)._zipHelper = null;

    assert.throws(() => {
        FLZip.unzip(new ArrayBuffer(8), "arraybuffer");
    }, /FLZip helper is invalid/);
}

export async function runAllRegressionTests(): Promise<void> {
    const cases: RegressionCase[] = [
        { name: "http result api returns parsed payload", run: testHttpResultApis },
        { name: "http destroy aborts inflight request", run: testHttpDestroyAbortsInflightRequest },
        { name: "http dedupe separates different headers", run: testHttpDedupeSeparatesDifferentHeaders },
        { name: "network close emits precise error codes", run: testNetworkCloseErrorCodes },
        { name: "network state tracks lifecycle transitions", run: testNetworkStateTransitions },
        { name: "network module exposes channel state by id", run: testNetworkModuleStateLookup },
        { name: "rpc timeout rejects pending async request", run: testRpcTimeoutRejects },
        { name: "pending rpc rejects when channel closes", run: testPendingRpcRejectedOnClose },
        { name: "heartbeat timeout closes active channel", run: testHeartbeatTimeoutClosesChannel },
        { name: "duplicate connect call returns false while connecting", run: testDuplicateConnectReturnsFalse },
        { name: "active close does not emit network error", run: testActiveCloseDoesNotEmitNetworkError },
        { name: "close releases pending send requests", run: testCloseReleasesPendingSendRequests },
        { name: "network channel send counters track queue and success", run: testNetChannelSendCountersTrackQueueAndSuccess },
        { name: "deserialize failure releases response object", run: testDeserializeFailureReleasesResponseObject },
        { name: "unregistered message fails before enqueue", run: testUnregisteredMessageFailsBeforeEnqueue },
        { name: "object pool lookup matches type and name consistently", run: testObjectPoolTypeNamePairLookup },
        { name: "ui open failure rolls back pooled instance", run: testUiRollbackOnOpenFailure },
        { name: "entity show failure rolls back pooled instance", run: testEntityRollbackOnShowFailure },
        { name: "ui create context includes show config", run: testUiCreateContextIncludesShowConfig },
        { name: "entity uses prefab load config for bundle and path", run: testEntityUsesPrefabLoadConfigForBundleAndPath },
        { name: "entity uses mapped cache key for instance pool", run: testEntityUsesMappedCacheKeyForInstancePool },
        { name: "event pool default handler works and releases args", run: testEventPoolDefaultHandlerAndReleaseWithoutSubscribers },
        { name: "event pool queued events continue after no-handler error", run: testEventPoolQueuedEventsContinueAfterNoHandlerError },
        { name: "ui destroy drains recycle queue", run: testUiDestroyDrainsRecycleQueue },
        { name: "ui close failure still recycles ctrl", run: testUiCloseFailureStillRecyclesCtrl },
        { name: "ui close all continues after failure", run: testUiCloseAllContinuesAfterFailure },
        { name: "ui destroy continues after close failure", run: testUiDestroyContinuesAfterCloseFailure },
        { name: "entity destroy drains recycle queue", run: testEntityDestroyDrainsRecycleQueue },
        { name: "entity hide failure still recycles entity", run: testEntityHideFailureStillRecyclesEntity },
        { name: "entity hide all continues after failure", run: testEntityHideAllContinuesAfterFailure },
        { name: "entity destroy continues after hide failure", run: testEntityDestroyContinuesAfterHideFailure },
        { name: "custom logger captures async queue logs", run: testCustomLoggerCaptureFromAsyncQueue },
        { name: "async queue create resets pooled state", run: testAsyncQueueCreateResetsPooledState },
        { name: "async task data clear resets internal links", run: testAsyncTaskDataClearResetsInternalLinks },
        { name: "mvvm manual dispose cleans subscription indexes", run: testMvvmManualDisposeCleansSubscriptionIndexes },
        { name: "object pool keeps explicit zero configs", run: testObjectPoolKeepsExplicitZeroConfigs },
        { name: "event pool handler error does not interrupt other handlers", run: testEventPoolHandlerErrorDoesNotInterruptOtherHandlers },
        { name: "framework multimap remove last value keeps structure valid", run: testFrameworkMultiMapRemoveLastValueKeepsStructureValid },
        { name: "object pool release zero is no-op", run: testObjectPoolReleaseZeroIsNoOp },
        { name: "object pool operations accept wrapper object", run: testObjectPoolOperationsAcceptWrapperObject },
        { name: "object pool double unspawn does not invoke callback", run: testObjectPoolDoubleUnspawnDoesNotInvokeCallback },
        { name: "object pool rejects duplicate registration", run: testObjectPoolRejectsDuplicateRegistration },
        { name: "fsm module lookup and destroy use semantic keys", run: testFsmModuleLookupAndDestroyBySemanticKey },
        { name: "fsm module blocks duplicate semantic keys", run: testFsmModuleBlocksDuplicateSemanticKey },
        { name: "fsm start failure does not enter running state", run: testFsmStartFailureDoesNotEnterRunningState },
        { name: "fsm change state failure keeps previous state", run: testFsmChangeStateFailureKeepsPreviousState },
        { name: "fsm create failure releases reference", run: testFsmCreateFailureReleasesReference },
        { name: "fsm create invalid owner throws framework exception", run: testFsmCreateInvalidOwnerThrowsFrameworkException },
        { name: "fsm destroy failure still removes module entry and releases reference", run: testFsmDestroyFailureStillRemovesModuleEntryAndReleasesReference },
        { name: "fsm module destroy invalid args throws framework exception", run: testFsmModuleDestroyInvalidArgsThrowsFrameworkException },
        { name: "fsm state change invalid fsm throws framework exception", run: testFsmStateChangeInvalidFsmThrowsFrameworkException },
        { name: "fsm module shutdown continues after fsm destroy failure", run: testFsmModuleShutdownContinuesAfterFsmDestroyFailure },
        { name: "procedure destroy unregisters fsm", run: testProcedureDestroyUnregistersFsm },
        { name: "procedure reinitialize replaces existing fsm", run: testProcedureReinitializeReplacesExistingFsm },
        { name: "procedure current access requires running state", run: testProcedureCurrentAccessRequiresRunningState },
        { name: "procedure initialize requires procedures", run: testProcedureInitializeRequiresProcedures },
        { name: "procedure invalid reinitialize keeps existing fsm", run: testProcedureInvalidReinitializeKeepsExistingFsm },
        { name: "procedure destroy failure still resets internal state", run: testProcedureDestroyFailureStillResetsInternalState },
        { name: "framework launch update continues after module failure", run: testFrameworkLaunchUpdateContinuesAfterModuleFailure },
        { name: "framework launch shutdown continues after module failure", run: testFrameworkLaunchShutdownContinuesAfterModuleFailure },
        { name: "task pool shutdown releases tasks and shuts agents", run: testTaskPoolShutdownReleasesTasksAndShutsAgents },
        { name: "async task chain releases sub task data", run: testAsyncTaskChainReleasesSubTaskData },
        { name: "async task chain propagates sub task output", run: testAsyncTaskChainPropagatesSubTaskOutput },
        { name: "async queue parallel progress supports duplicate names", run: testAsyncQueueParallelProgressSupportsDuplicateNames },
        { name: "async queue register child queue does not override clear", run: testAsyncQueueRegisterChildQueueDoesNotOverrideClear },
        { name: "async queue append queue uses custom weight for progress", run: testAsyncQueueAppendQueueUsesCustomWeightForProgress },
        { name: "task manager create task uses default priority when omitted", run: testTaskManagerCreateTaskUsesDefaultPriorityWhenOmitted },
        { name: "task manager cancel all tasks alias works", run: testTaskManagerCancelAllTasksAliasWorks },
        { name: "task manager update continues after task failure", run: testTaskManagerUpdateContinuesAfterTaskFailure },
        { name: "task manager cancel all continues after cancel failure", run: testTaskManagerCancelAllContinuesAfterCancelFailure },
        { name: "task manager destroy continues after cancel failure", run: testTaskManagerDestroyContinuesAfterCancelFailure },
        { name: "framework exports task namespace", run: testFrameworkExportsTaskNamespace },
        { name: "framework exports cocos adapter namespace", run: testFrameworkExportsCocosAdapterNamespace },
        { name: "framework exports unity adapter namespace", run: testFrameworkExportsUnityAdapterNamespace },
        { name: "framework exports godot adapter namespace", run: testFrameworkExportsGodotAdapterNamespace },
        { name: "asset module scoped cache separates bundles", run: testAssetModuleScopedCacheSeparatesBundles },
        { name: "asset module failed load does not delete other scoped cache", run: testAssetModuleFailedLoadDoesNotDeleteOtherScopedCache },
        { name: "asset module destroy clears cache and helper", run: testAssetModuleDestroyClearsCacheAndHelper },
        { name: "unity asset helper supports partial bridge hooks", run: testUnityAssetHelperSupportsPartialBridgeHooks },
        { name: "godot asset helper supports missing bridge message factory", run: testGodotAssetHelperSupportsMissingBridgeMessageFactory },
        { name: "localization destroy clears language changed subscribers", run: testLocalizationDestroyClearsLanguageChangedSubscribers },
        { name: "browser localization storage ignores invalid language values", run: testBrowserLocalizationStorageIgnoresInvalidLanguageValues },
        { name: "localization restore ignores invalid stored language", run: testLocalizationRestoreIgnoresInvalidStoredLanguage },
        { name: "localization load rejects invalid text map", run: testLocalizationLoadRejectsInvalidTextMap },
        { name: "remote localization source requires fetcher", run: testRemoteLocalizationSourceRequiresFetcher },
        { name: "remote localization source rejects invalid transform result", run: testRemoteLocalizationSourceRejectsInvalidTransformResult },
        { name: "json localization source rejects invalid registry entry", run: testJsonLocalizationSourceRejectsInvalidRegistryEntry },
        { name: "flzip throws without helper", run: testFLZipThrowsWithoutHelper }
    ];

    for (const item of cases) {
        await item.run();
        console.log(`[pass] ${item.name}`);
    }
}
