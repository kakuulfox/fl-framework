import * as assert from "node:assert/strict";

import { FLLoadAssetStatus } from "../../../src/asset/enum/fl-load-asset-status";
import { FLAssetModule } from "../../../src/asset/fl-asset-module";
import { FLAssetHandle } from "../../../src/asset/handle/fl-asset-handle";
import { CheckSuperCall } from "../../../src/base/decorator/fl-decorator";
import { FLAsyncTask } from "../../../src/base/fl-async-task-queue/fl-async-task";
import { FLAsyncTaskBase } from "../../../src/base/fl-async-task-queue/fl-async-task-base";
import { FLAsyncTaskData, FLAsyncTaskProgressor, FLAsyncTaskQueue } from "../../../src/base/fl-async-task-queue/fl-async-task-queue";
import { FLFrameworkLaunch } from "../../../src/base/fl-framework-launch";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { FLFrameworkMultiMap } from "../../../src/base/framework/core/fl-framework-multi-map";
import { ReferencePool } from "../../../src/base/reference-pool/reference-pool";
import { ITaskAgent } from "../../../src/base/task-pool/i-task-agent";
import { StartTaskStatus } from "../../../src/base/task-pool/start-task-status";
import { TaskBase as BaseTaskPoolTaskBase } from "../../../src/base/task-pool/task-base";
import { TaskPool } from "../../../src/base/task-pool/task-pool";
import { Variable } from "../../../src/base/variable/generic-variable";
import { EntityModule } from "../../../src/entity/entity-module";
import { FsmModule } from "../../../src/fsm/fsm-module";
import { IFsm } from "../../../src/fsm/i-fsm";
import { defineGuideTree } from "../../../src/guide/guide-key";
import { GuideModule } from "../../../src/guide/guide-module";
import { FLHotUpdateService } from "../../../src/hot-update/fl-hot-update-service";
import {
    HotUpdateActiveState,
    HotUpdateBackend,
    HotUpdateCheckResult,
    HotUpdateDownloadRequest,
    HotUpdateDownloadResult,
    HotUpdateVersionInfo,
    HotUpdateVersionStore
} from "../../../src/hot-update/hot-update-types";
import { HttpCodeEnum } from "../../../src/http/http-enum";
import { HttpModule } from "../../../src/http/http-module";
import { XhrHttpTransportBackend } from "../../../src/http/xhr-http-transport-backend";
import { createMVVM, isObservableObject, observableArray } from "../../../src/mvvm/mvvm";
import { MVVMDataBase } from "../../../src/mvvm/mvvm-data-base";
import { ProtobufMessageReceiveHeaderHandler } from "../../../src/network/extensions/protobuf/protobuf-message-receive-header-handler";
import { ProtobufMessageSendHandler } from "../../../src/network/extensions/protobuf/protobuf-message-send-handler";
import { BaseNetworkChannelHelper } from "../../../src/network/helper/base-network-channel-helper";
import { NetMessageHandler } from "../../../src/network/impl/net-message-handler";
import { NetRequestObject } from "../../../src/network/impl/net-request-object";
import { NetworkModule } from "../../../src/network/impl/network-module";
import { StreamNetChannel } from "../../../src/network/impl/stream/stream-net-channel";
import { NetMessageType } from "../../../src/network/enum/net-message-type";
import { INetChannel } from "../../../src/network/interface/i-net-channel";
import { INetSocket } from "../../../src/network/interface/i-net-socket";
import { NetSendStream } from "../../../src/network/stream/net-send-stream";
import { FLObjectBase } from "../../../src/object-pool/fl-object-base";
import { FLObjectPoolModule } from "../../../src/object-pool/fl-object-pool-module";
import { IProcedureModule } from "../../../src/procedure/i-procedure-module";
import { ProcedureBase } from "../../../src/procedure/procedure-base";
import { ProcedureModule } from "../../../src/procedure/procedure-module";
import { defineRedDotTree } from "../../../src/red-dot/red-dot-key";
import { RedDotModule } from "../../../src/red-dot/red-dot-module";
import { StorageModule } from "../../../src/storage/storage-module";
import { StorageScopeType } from "../../../src/storage/storage-scope";
import { UILayerName, UIKind } from "../../../src/ui/ui-show-config";
import { UIModule } from "../../../src/ui/ui-module";
import { LinkedList } from "../../../src/util/linked-list";
import { RegressionTestCase } from "./types";

class AuditProcedureState extends ProcedureBase {
    public static updateCount = 0;

    public override onUpdate(_procedureOwner: IFsm<IProcedureModule>, _elapseSeconds: number, _realElapseSeconds: number): void {
        AuditProcedureState.updateCount++;
    }
}

async function testProcedureModuleDoesNotDoubleTickDuringFrameworkUpdate(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    AuditProcedureState.updateCount = 0;
    try {
        const fsmModule = FLFrameworkLaunch.getModule(FsmModule);
        const procedureModule = FLFrameworkLaunch.getModule(ProcedureModule);
        procedureModule.initialize(fsmModule, new AuditProcedureState());
        procedureModule.startProcedure(AuditProcedureState);

        FLFrameworkLaunch.update(0.016, 0.016);
        assert.equal(AuditProcedureState.updateCount, 1, "Procedure state must tick once per FLFrameworkLaunch.update");

        // Standalone procedureModule.update() outside FLFrameworkLaunch.update() still ticks once
        procedureModule.update(0.016, 0.016);
        assert.equal(AuditProcedureState.updateCount, 2);
    } finally {
        FLFrameworkLaunch.shutdown();
    }
}

class AuditPooledObject extends FLObjectBase {
    public releasedCount = 0;

    public static create(name: string, target: Object, locked = false, priority = 0): AuditPooledObject {
        const item = new AuditPooledObject();
        item.init(target, name, locked, priority);
        return item;
    }

    public override release(): void {
        this.releasedCount++;
    }
}

class PriorityTask extends BaseTaskPoolTaskBase {
    public tag = "";

    public override get description(): string {
        return this.tag;
    }

    public static create(priority: number, tag: string): PriorityTask {
        const task = new PriorityTask();
        task.init(Math.floor(Math.random() * 100000), priority);
        task.tag = tag;
        return task;
    }
}

class PriorityTaskAgent implements ITaskAgent<PriorityTask> {
    public startedTags: string[] = [];
    private _task: PriorityTask | null = null;

    public get task(): PriorityTask {
        return this._task!;
    }

    public init(): void {}
    public initialize(): void {}
    public update(): void {}
    public shutdown(): void {}

    public start(task: PriorityTask): StartTaskStatus {
        this._task = task;
        this.startedTags.push(task.tag);
        return StartTaskStatus.Done;
    }

    public reset(): void {
        this._task = null;
    }
}

async function testObjectPoolSecondsExpirationAndTaskPoolPriorityOrdering(): Promise<void> {
    const originalNow = Date.now;
    let fakeNow = 100_000;
    Date.now = () => fakeNow;
    try {
        const poolModule = new FLObjectPoolModule();
        const pool = poolModule.createSingleSpawnObjectPool(AuditPooledObject, "audit-exp", 0, 10, 5, 0);
        const objA = AuditPooledObject.create("", { id: "a" }, false, 0);
        assert.equal(objA.name, "");
        assert.equal(objA.priority, 0);
        pool.register(objA, false);

        // Advance 3 seconds (< 5s expiredTime): must NOT expire!
        fakeNow += 3_000;
        pool.release();
        assert.equal(pool.count, 1, "Object should not expire after 3s when expiredTime is 5s");
        assert.equal(objA.releasedCount, 0);

        // Advance another 3 seconds (total 6s > 5s expiredTime): MUST expire!
        fakeNow += 3_000;
        pool.release();
        assert.equal(pool.count, 0, "Object must expire after 6s when expiredTime is 5s");
        assert.equal(objA.releasedCount, 1);
    } finally {
        Date.now = originalNow;
    }

    const taskPool = new TaskPool<PriorityTask>();
    const agent = new PriorityTaskAgent();
    taskPool.addAgent(agent);
    taskPool.addTask(PriorityTask.create(1, "low-1"));
    taskPool.addTask(PriorityTask.create(10, "high-1"));
    taskPool.addTask(PriorityTask.create(10, "high-2"));
    taskPool.addTask(PriorityTask.create(5, "mid-1"));

    taskPool.update(0.016, 0.016);
    assert.deepEqual(agent.startedTags, ["high-1", "high-2", "mid-1", "low-1"]);
}

class RetryAuditClassTask extends FLAsyncTaskBase {
    public override async execute(taskData: FLAsyncTaskData, _progress: FLAsyncTaskProgressor): Promise<boolean> {
        const ctx = this.config as { attempts: number };
        ctx.attempts += 1;
        if (ctx.attempts < 3) {
            throw new Error(`fail-${ctx.attempts}`);
        }
        taskData.outputData = "recovered";
        return true;
    }
}

async function testAsyncTaskQueueCancellationRetryAndErrorPropagation(): Promise<void> {
    const queue = FLAsyncTaskQueue.create("audit-queue");
    try {
        // 1. Delay cancellation resolves immediately without hanging
        const start = Date.now();
        queue.append("long-delay", async () => true, 1, 60);
        const runPromise = queue.run();
        await new Promise((resolve) => setTimeout(resolve, 10));
        queue.cancel();
        const cancelledOk = await runPromise;
        assert.equal(cancelledOk, false);
        assert.equal(Date.now() - start < 2_000, true, "Cancelled delayed task must settle promptly");
    } finally {
        queue.clear();
        ReferencePool.release(queue);
    }

    // 2. Retries on class-based appendTask do not corrupt ReferencePool and eventually succeed
    const retryQueue = FLAsyncTaskQueue.create("retry-queue");
    try {
        const ctx = { attempts: 0 };
        retryQueue.appendTask(RetryAuditClassTask, ctx, "retry-task");
        const taskEntry = (retryQueue as any)._taskList[0] as FLAsyncTaskData;
        taskEntry.retryCount = 2;
        taskEntry.retryDelay = 0.01;
        const ok = await retryQueue.run();
        assert.equal(ok, true);
        assert.equal(ctx.attempts, 3);
    } finally {
        retryQueue.clear();
        ReferencePool.release(retryQueue);
    }

    // 3. FLAsyncTask failure rejects with actual error reason
    const asyncTask = FLAsyncTask.create<string>(false);
    try {
        const pending = asyncTask.task;
        asyncTask.finish(false, undefined, new Error("fatal-boom"));
        await assert.rejects(pending, /fatal-boom/);
    } finally {
        ReferencePool.release(asyncTask);
    }
}

class NumberVar extends Variable<number> {}

async function testCheckSuperCallFalsyContainersAndLinkedListOwnership(): Promise<void> {
    class SuperBase {
        public steps: string[] = [];
        public init(): void {
            this.steps.push("base");
        }
    }

    class ValidSub extends SuperBase {
        public override init(): void {
            super.init();
            this.steps.push("sub");
        }
    }
    const validDesc = Object.getOwnPropertyDescriptor(ValidSub.prototype, "init")!;
    CheckSuperCall(ValidSub.prototype, "init", validDesc);
    Object.defineProperty(ValidSub.prototype, "init", validDesc);

    const sub = new ValidSub();
    sub.init();
    assert.deepEqual(sub.steps, ["base", "sub"]);

    // MultiMap and Variable falsy values
    const multiMap = new FLFrameworkMultiMap<string, number>();
    multiMap.add("zero", 0);
    assert.equal(multiMap.contains("zero", 0), true);
    assert.equal(multiMap.remove("zero", 0), true);

    const numVar = new NumberVar();
    numVar.setValue(0);
    assert.equal(numVar.value, 0);
    assert.equal(numVar.toString(), "0");

    // LinkedList cross-list node validation
    const listA = new LinkedList<number>();
    const listB = new LinkedList<number>();
    const nodeA = listA.addLast(1);
    listB.addLast(2);
    assert.throws(() => listB.remove(nodeA), /Node does not belong to this list/);
}

async function testUiAndEntityCancelReopenIsolationPopupQueueAndCycleGuard(): Promise<void> {
    // 1. Entity cancel-then-reopen race + cycle detection
    const poolModule = new FLObjectPoolModule();
    const entityModule = new EntityModule();
    const pendingEntityCallbacks: Array<() => void> = [];
    entityModule.setObjectPoolManager(poolModule);
    entityModule.setFLAssetManager({
        loadPrefab(_bundle: string, assetName: string, cb: (handle: any) => void): void {
            pendingEntityCallbacks.push(() => {
                cb({
                    asset: { name: assetName },
                    duration: 0,
                    error: null,
                    isSucceed: true,
                    status: FLLoadAssetStatus.Success
                });
            });
        }
    } as any);
    entityModule.setEntityHelper({
        createEntity(instance: Object): any {
            return {
                _id: 0,
                _assetName: "",
                _group: null,
                get id(): number { return this._id; },
                get bundleName(): string { return "resources"; },
                get entityAssetName(): string { return this._assetName; },
                get handle(): Object { return instance; },
                get entityGroup(): any { return this._group; },
                onInit(id: number, assetName: string, group: any): void {
                    this._id = id;
                    this._assetName = assetName;
                    this._group = group;
                },
                onShow(): void {},
                onHide(): void {},
                onRecycle(): void {},
                onAttached(): void {},
                onDetached(): void {},
                onAttachTo(): void {},
                onDetachFrom(): void {},
                onUpdate(): void {}
            };
        },
        instantiateEntity(asset: Object): Object {
            return { raw: asset };
        },
        releaseEntity(): void {}
    } as any);
    entityModule.addEntityGroup("Monster", 0, 16, 60, 0, {} as any);

    const firstShow = entityModule.showEntityAsync(9001, "goblin", "Monster");
    entityModule.hideEntity(9001);
    await assert.rejects(firstShow, /cancelled/);

    const secondShow = entityModule.showEntityAsync(9001, "goblin", "Monster");
    assert.equal(pendingEntityCallbacks.length, 2);
    // Complete cancelled load #1 FIRST — must NOT clobber or reject load #2!
    pendingEntityCallbacks[0]();
    assert.equal(entityModule.isLoadingEntity(9001), true);
    pendingEntityCallbacks[1]();
    const spawned = await secondShow;
    assert.equal(spawned.id, 9001);

    // Spawn second entity and verify cycle guard A -> B -> A
    const thirdShowPromise = entityModule.showEntityAsync(9002, "orc", "Monster");
    pendingEntityCallbacks[2]();
    await thirdShowPromise;
    entityModule.attachEntity(9002, 9001);
    assert.throws(() => entityModule.attachEntity(9001, 9002), /descendant entity/);
    entityModule.destroy();

    // 2. UI cancel-then-reopen race + queued popup cancellation
    const uiModule = new UIModule();
    const pendingUiCallbacks: Array<() => void> = [];
    uiModule.setObjectPoolModule(poolModule);
    uiModule.setAssetModule({
        loadPrefab(_bundle: string, assetName: string, cb: (handle: any) => void): void {
            pendingUiCallbacks.push(() => {
                cb({
                    asset: { name: assetName },
                    duration: 0,
                    error: null,
                    isSucceed: true,
                    status: FLLoadAssetStatus.Success
                });
            });
        },
        loadPrefabAsync(_bundle: string, assetName: string): Promise<any> {
            return new Promise((resolve) => {
                pendingUiCallbacks.push(() => {
                    resolve({
                        asset: { name: assetName },
                        duration: 0,
                        error: null,
                        isSucceed: true,
                        status: FLLoadAssetStatus.Success
                    });
                });
            });
        }
    } as any);
    uiModule.setUICtrlHelper({
        createUICtrl(instance: Object): any {
            return {
                _id: 0,
                _name: "",
                _group: null,
                _depth: 0,
                get UIID(): number { return this._id; },
                get uiCtrlAssetName(): string { return this._name; },
                get uiHandler(): Object { return instance; },
                get uiGroup(): any { return this._group; },
                get depthInGroup(): number { return this._depth; },
                get pauseCoverdUICtrl(): boolean { return false; },
                onInit(id: number, name: string, group: any): void {
                    this._id = id;
                    this._name = name;
                    this._group = group;
                },
                onShow(): void {},
                onClose(): void {},
                onRecycle(): void {},
                onPause(): void {},
                onResume(): void {},
                onCover(): void {},
                onUncover(): void {},
                onActive(): void {},
                onUpdate(): void {},
                onDepthChanged(_gd: number, depth: number): void { this._depth = depth; }
            };
        },
        getUICtrlShowConfig(id: number): any {
            return {
                bundleName: "ui",
                prefabPath: `popup-${id}`,
                uiKind: UIKind.Popup,
                layer: UILayerName.Popup,
                navigationPolicy: { popupQueue: true }
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { raw: asset };
        },
        releaseUICtrl(): void {}
    } as any);
    uiModule.addUIGroup("Popup", { setDepth(): void {} } as any);

    // Open popup 101 (loading), cancel it, immediately reopen 101, and also open popup 102 (must queue behind loading 101!)
    uiModule.openUICtrl(101);
    uiModule.closeUICtrl(101);
    uiModule.openUICtrl(101);
    const queued102Promise = uiModule.openUICtrlAsync(102);

    assert.equal(uiModule.dumpDiagnosticsSnapshot().popupQueue.length, 1, "Popup 102 must queue while Popup 101 is loading");
    // Cancel queued popup 102 via closeUICtrl(102) without throwing
    uiModule.closeUICtrl(102);
    await assert.rejects(queued102Promise, /cancelled/);
    assert.equal(uiModule.dumpDiagnosticsSnapshot().popupQueue.length, 0);

    // Resolve cancelled load #1 of 101 first: must NOT cancel load #2 of 101!
    pendingUiCallbacks[0]();
    assert.equal(uiModule.isLoadingUICtrl(101), true);
    pendingUiCallbacks[1]();
    assert.equal(uiModule.hasUICtrl(101), true);
    uiModule.destroy();
    poolModule.destroy();
}

async function testAssetModuleMinifiedConstructorIsolationAndDestroyEpochGuard(): Promise<void> {
    const assetModule = new FLAssetModule();
    let resolveStaleLoad: ((handle: FLAssetHandle<any>) => void) | null = null;

    // Two distinct classes sharing the exact same .name (simulating terser minification)
    const TypeAlpha = { a: class MinifiedAsset {} }.a;
    const TypeBeta = { b: class MinifiedAsset {} }.b;
    assert.equal(TypeAlpha.name, TypeBeta.name);

    assetModule.addLoadAssetAgentHelper({
        async loadAssetAsync(_b: string, _n: string, type: unknown): Promise<FLAssetHandle<any>> {
            if (type === TypeAlpha) {
                return FLAssetHandle.create({ kind: "alpha" }, 0, null);
            }
            if (type === TypeBeta) {
                return FLAssetHandle.create({ kind: "beta" }, 0, null);
            }
            return new Promise((resolve) => {
                resolveStaleLoad = resolve;
            });
        }
    } as any);

    await assetModule.loadAssetAsync("common", "shared-entry", TypeAlpha as any);
    await assetModule.loadAssetAsync("common", "shared-entry", TypeBeta as any);

    assert.deepEqual(assetModule.getAsset("common", "shared-entry", TypeAlpha as any), { kind: "alpha" });
    assert.deepEqual(assetModule.getAsset("common", "shared-entry", TypeBeta as any), { kind: "beta" });

    // Start an in-flight load, destroy the module, then resolve the stale load — cache must stay empty!
    const inFlight = assetModule.loadAssetAsync("common", "late-asset", Object);
    assetModule.destroy();
    resolveStaleLoad!(FLAssetHandle.create({ kind: "stale" }, 0, null));
    await inFlight;
    assert.equal(assetModule.getAsset("common", "late-asset", Object), null);
}

class SimpleBinaryHelper extends BaseNetworkChannelHelper {
    public shutdownCalled = false;
    override init(channel: INetChannel): void {
        this._channel = channel;
    }
    override prepareConnect(): void {}
    override shutDown(): void {
        this.shutdownCalled = true;
        super.shutDown();
    }
}

async function testNetworkReconnectAfterInitialFailureStreamDestroyAndUint16ProtobufCmd(): Promise<void> {
    // 1. Protobuf Uint16 command IDs > 32767
    const sendHandler = new ProtobufMessageSendHandler();
    const recvHeaderHandler = new ProtobufMessageReceiveHeaderHandler();
    const stream = new NetSendStream();
    stream.setNetData(new Uint8Array([1, 2, 3]).buffer);
    const req = NetRequestObject.create({} as any, 45000, NetMessageType.Notify, 99);
    try {
        assert.equal(sendHandler.handler(stream, req), true);
        assert.equal(recvHeaderHandler.handler(stream.getNetData()!), true);
        assert.equal(recvHeaderHandler.id, 45000);
        assert.equal(recvHeaderHandler.sequence, 99);
    } finally {
        ReferencePool.release(req);
    }

    // 2. StreamNetChannel.destroy() with no arguments destroys channel & shuts down helper
    const helper = new SimpleBinaryHelper();
    assert.equal(helper.binaryType, "arraybuffer");
    const streamChannel = new StreamNetChannel(77, helper, 1000, () => ({
        connectAsync: async () => true,
        close() {},
        shutDown() {},
        send() {},
        initBinaryType() {},
        isConnected: true
    }));
    await streamChannel.connect("tcp://127.0.0.1:9000");
    streamChannel.destroy();
    assert.equal(helper.shutdownCalled, true);

    // 3. Reconnect after failed connect does NOT self-close the reconnected socket
    const netModule = new NetworkModule();
    let connectAttempt = 0;
    netModule.reconnectPolicy = {
        shouldReconnect: (ctx) => ctx.attempt <= 3,
        getReconnectDelaySeconds: () => 0.1
    };
    const channel = netModule.createNetChannel(1, new SimpleBinaryHelper(), 2000, {
        socketFactory: (): INetSocket => {
            let connected = false;
            let onCloseCb: ((ev?: any) => void) | undefined;
            return {
                get isConnected(): boolean {
                    return connected;
                },
                initBinaryType(): void {},
                initHandler(_o, _m, onClose): void {
                    onCloseCb = onClose;
                },
                async connectAsync(): Promise<boolean> {
                    connectAttempt++;
                    if (connectAttempt === 1) {
                        connected = true;
                        return true;
                    }
                    if (connectAttempt === 2) {
                        return false;
                    }
                    connected = true;
                    return true;
                },
                send(): void {},
                shutDown(): void {
                    connected = false;
                },
                close(): void {
                    connected = false;
                },
                triggerRemoteDrop(): void {
                    connected = false;
                    onCloseCb?.({ reason: "drop" });
                }
            } as INetSocket & { triggerRemoteDrop(): void };
        }
    });

    assert.equal(await channel.connect("ws://127.0.0.1:8100"), true);
    ((channel as any).socket as { triggerRemoteDrop(): void }).triggerRemoteDrop();

    // Reconnect attempt #1 (connectAttempt === 2) fails -> schedules attempt #2
    netModule.update(0.2, 0.2);
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(channel.isConnected, false);

    // Reconnect attempt #2 (connectAttempt === 3) succeeds -> MUST stay connected!
    netModule.update(0.2, 0.2);
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(channel.isConnected, true);
    assert.equal((channel as any).active, true);
    netModule.destroy();

    // 4. NetMessageHandler target removal
    const target = {};
    const fn = (): void => {};
    NetMessageHandler.addMessageHandler(50001, target, fn);
    NetMessageHandler.addMessageHandler(50001, target, fn);
    assert.equal(NetMessageHandler.getHandlerList(50001, []).length, 1);
    assert.equal(NetMessageHandler.removeHandlersByTarget(target), 1);
    assert.equal(NetMessageHandler.getHandlerList(50001, []).length, 0);
}

async function testHttpDedupeIsolationCustomCacheKeyAndXhrArrayBufferJsonBody(): Promise<void> {
    const httpModule = new HttpModule();
    let backendCalls = 0;
    httpModule.setTransportBackend({
        async send(req) {
            backendCalls++;
            await new Promise((resolve) => setTimeout(resolve, 15));
            return {
                status: HttpCodeEnum.SUCCESS,
                httpStatus: 200,
                statusText: "OK",
                headers: {},
                data: { method: req.method, call: backendCalls }
            };
        }
    });

    const [getA, getB] = await Promise.all([
        httpModule.get<{ call: number }>("/api/profile", "json", undefined, undefined, 60_000, "profile-key"),
        httpModule.get<{ call: number }>("/api/profile", "json", undefined, undefined, 60_000, "profile-key")
    ]);
    assert.equal(getA?.call, 1);
    assert.equal(getB?.call, 1);
    assert.equal(backendCalls, 1);

    // Cached hit before removeCache
    const cachedHit = await httpModule.get<{ call: number }>("/api/profile", "json", undefined, undefined, 60_000, "profile-key");
    assert.equal(cachedHit?.call, 1);

    // removeCache("profile-key") must invalidate custom cacheKey!
    httpModule.removeCache("profile-key");
    const afterRemove = await httpModule.get<{ call: number }>("/api/profile", "json", undefined, undefined, 60_000, "profile-key");
    assert.equal(afterRemove?.call, 2);
    httpModule.destroy();

    // XhrHttpTransportBackend: JSON body with arraybuffer responseType & invalid JSON status
    const prevXhr = (globalThis as any).XMLHttpRequest;
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: unknown = null;
    let mockResponseText = "{bad json";
    try {
        (globalThis as any).XMLHttpRequest = class MockXhr {
            public status = 200;
            public statusText = "OK";
            public responseType = "";
            public timeout = 0;
            public response: unknown = new Uint8Array([9, 8]).buffer;
            public get responseText(): string { return mockResponseText; }
            public onload: (() => void) | null = null;
            public open(): void { capturedHeaders = {}; }
            public setRequestHeader(k: string, v: string): void { capturedHeaders[k] = v; }
            public getAllResponseHeaders(): string { return ""; }
            public send(body: unknown): void {
                capturedBody = body;
                this.onload?.();
            }
        };

        const xhrBackend = new XhrHttpTransportBackend();
        const binRes = await xhrBackend.send({
            url: "/rpc/bin",
            method: "POST",
            responseType: "arraybuffer",
            body: { cmd: 1 },
            headers: {},
            timeoutMs: 0
        }).promise;
        assert.equal(binRes.status, HttpCodeEnum.SUCCESS);
        assert.equal(capturedHeaders["Content-Type"], "application/json;charset=UTF-8");
        assert.equal(capturedBody, JSON.stringify({ cmd: 1 }));

        const badJsonRes = await xhrBackend.send({
            url: "/rpc/json",
            method: "GET",
            responseType: "json",
            headers: {},
            timeoutMs: 0
        }).promise;
        assert.equal(badJsonRes.status, HttpCodeEnum.ResopnseError);
    } finally {
        (globalThis as any).XMLHttpRequest = prevXhr;
    }
}

class PlayerMVVMData extends MVVMDataBase {
    public hp = 100;
    public mp = 50;
    public tag = "warrior";

    protected override pickProperties(model: this): Record<string, unknown> {
        return {
            hp: model.hp,
            mp: model.mp
        };
    }
}

async function testMvvmToRawFreshnessBatchMergeAndDataBaseFields(): Promise<void> {
    const mvvm = createMVVM({ hp: 100, mp: 20, bag: { gold: 10 } });
    assert.equal(mvvm.getRawModel().hp, 100);

    // Consecutive batched updateModel calls merge instead of overwriting
    mvvm.updateModel({ hp: 80 });
    mvvm.updateModel({ mp: 35 });
    await new Promise((resolve) => setTimeout(resolve, 10));

    const rawAfter = mvvm.getRawModel();
    assert.equal(rawAfter.hp, 80, "First batched updateModel field must not be lost");
    assert.equal(rawAfter.mp, 35);

    // Context-less subscription cleaned up by unSubscribeByProperty
    let notifyCount = 0;
    mvvm.subscribe("hp", () => {
        notifyCount++;
    }, undefined, { fireImmediately: false });
    mvvm.unSubscribeByProperty("hp");
    mvvm.updateProperty("hp", 60);
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(notifyCount, 0);
    mvvm.destroy();

    // observableArray returns reactive observable array
    const arr = observableArray([1, 2, 3]);
    assert.equal(isObservableObject(arr), true);

    // MVVMDataBase works with ES2022 subclass field initializers
    const playerData = new PlayerMVVMData();
    const observedHp: number[] = [];
    playerData.subscribe("hp", (nextHp) => observedHp.push(nextHp));
    playerData.updateModel({ hp: 150 });
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.deepEqual(observedHp, [100, 150]);
    playerData.destroy();
}

async function testGuideManualStepRedDotParentRegistrationStorageOverrideAndHotUpdateRollback(): Promise<void> {
    // 1. GuideModule: manual step ignores random events, and single event does not cascade across 2 steps
    const guideModule = new GuideModule();
    const guides = defineGuideTree("audit", {
        ManualFlow: { ManualStep: null },
        CascadeFlow: { StepOne: null, StepTwo: null }
    });
    guideModule.registerTree(guides);
    guideModule.registerFlow({
        key: guides.ManualFlow,
        steps: [{ key: guides.ManualFlow.ManualStep, autoComplete: false }]
    });
    guideModule.registerFlow({
        key: guides.CascadeFlow,
        steps: [
            { key: guides.CascadeFlow.StepOne, waitEvent: "ui.tap" },
            { key: guides.CascadeFlow.StepTwo, waitEvent: "ui.tap" }
        ]
    });

    const manualRun = guideModule.start(guides.ManualFlow);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(await guideModule.notifyEvent("random.event"), null);
    assert.equal(guideModule.getState().stepKey, guides.ManualFlow.ManualStep);
    await guideModule.completeCurrentStep();
    assert.equal((await manualRun).reason, "completed");
    guideModule.clearPendingEvents();

    const cascadeRun = guideModule.start(guides.CascadeFlow);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(await guideModule.notifyEvent("ui.tap"), null, "Single ui.tap must only complete StepOne, not StepTwo");
    assert.equal(guideModule.getState().stepKey, guides.CascadeFlow.StepTwo);
    const cascadeDone = await guideModule.notifyEvent("ui.tap");
    assert.equal(cascadeDone?.reason, "completed");
    await cascadeRun;
    guideModule.destroy();

    // 2. RedDotModule: registering parent after child state was flushed preserves parent count
    const redDotModule = new RedDotModule();
    const redDots = defineRedDotTree("audit", { Root: { Leaf: null } });
    redDotModule.setValue(redDots.Root.Leaf, 4);
    redDotModule.flush();
    assert.equal(redDotModule.getState(redDots.Root).count, 4);
    redDotModule.registerNode(redDots.Root);
    redDotModule.flush();
    assert.equal(redDotModule.getState(redDots.Root).count, 4);
    redDotModule.destroy();

    // 3. StorageModule: per-call roleId overrides default characterId, and setJson(key, undefined) removes item
    const storageModule = new StorageModule();
    storageModule.setDefaultScope({ scope: StorageScopeType.Character, accountId: "acc1", characterId: "char-default" });
    storageModule.setJson("equip", { sword: 1 }, { scope: StorageScopeType.Character, roleId: "char-override" });
    assert.equal(storageModule.getJson("equip"), null);
    assert.deepEqual(storageModule.getJson("equip", { scope: StorageScopeType.Character, roleId: "char-override" }), { sword: 1 });
    storageModule.setJson("equip", undefined, { scope: StorageScopeType.Character, roleId: "char-override" });
    assert.equal(storageModule.hasItem("equip", { scope: StorageScopeType.Character, roleId: "char-override" }), false);
    storageModule.destroy();

    // 4. FLHotUpdateService: rollbackTo does not point previousVersionId back to broken version
    let activeState: HotUpdateActiveState | null = null;
    const versions = new Map<string, HotUpdateVersionInfo>();
    const store: HotUpdateVersionStore = {
        getActiveState: async () => activeState,
        writeActiveState: async (s) => { activeState = s; },
        clearActiveState: async () => { activeState = null; },
        listVersions: async () => Array.from(versions.values()),
        getVersion: async (id) => versions.get(id) ?? null,
        saveVersion: async (v) => { versions.set(v.versionId, v); }
    };
    let remoteVer = "1.0.1";
    let tick = 1000;
    const backend: HotUpdateBackend = {
        checkForUpdate: async (): Promise<HotUpdateCheckResult> => ({
            localVersion: "1.0.0",
            remoteVersionId: remoteVer,
            preloadAllowed: true,
            forceUpdate: false,
            hasUpdate: true,
            remoteVersion: remoteVer,
            supported: true,
            totalBytes: 10,
            totalFiles: 1
        }),
        downloadUpdate: async (req: HotUpdateDownloadRequest): Promise<HotUpdateDownloadResult> => ({
            downloadedBytes: 10,
            downloadedFiles: 1,
            failedAssets: [],
            manifestHash: `hash-${remoteVer}`,
            resumed: false,
            searchPaths: [`/hot/${req.versionId}`],
            totalBytes: 10,
            totalFiles: 1,
            version: remoteVer,
            versionId: req.versionId
        })
    };
    const hotService = new FLHotUpdateService({
        appId: "audit",
        channel: "prod",
        backend,
        versionStore: store,
        now: () => ++tick
    });
    await hotService.checkForUpdate();
    await hotService.downloadAndActivate(); // activates 1.0.1
    await hotService.markActiveVersionHealthy();

    remoteVer = "1.0.2";
    await hotService.checkForUpdate();
    await hotService.downloadAndActivate(); // activates 1.0.2, previous = 1.0.1

    // Roll back from broken 1.0.2 -> 1.0.1: previousVersionId must NOT point back to broken 1.0.2!
    const rb1 = await hotService.rollback();
    assert.equal(rb1.activeVersionId, "1.0.1");
    assert.equal(rb1.rolledBackFrom, "1.0.2");
    assert.equal(activeState!.previousVersionId, null);

    // If 1.0.1 also fails, a second rollback falls back to embedded instead of looping back to broken 1.0.2!
    const rb2 = await hotService.rollback();
    assert.equal(rb2.embedded, true);
}

export function createAuditFixesRegressionCases(): RegressionTestCase[] {
    return [
        { name: "procedure module does not double tick during framework update", run: testProcedureModuleDoesNotDoubleTickDuringFrameworkUpdate },
        { name: "object pool seconds expiration and task pool priority ordering", run: testObjectPoolSecondsExpirationAndTaskPoolPriorityOrdering },
        { name: "async task queue cancellation retry and error propagation", run: testAsyncTaskQueueCancellationRetryAndErrorPropagation },
        { name: "check super call falsy containers and linked list ownership", run: testCheckSuperCallFalsyContainersAndLinkedListOwnership },
        { name: "ui and entity cancel reopen isolation popup queue and cycle guard", run: testUiAndEntityCancelReopenIsolationPopupQueueAndCycleGuard },
        { name: "asset module minified constructor isolation and destroy epoch guard", run: testAssetModuleMinifiedConstructorIsolationAndDestroyEpochGuard },
        { name: "network reconnect after initial failure stream destroy and uint16 protobuf cmd", run: testNetworkReconnectAfterInitialFailureStreamDestroyAndUint16ProtobufCmd },
        { name: "http dedupe isolation custom cache key and xhr arraybuffer json body", run: testHttpDedupeIsolationCustomCacheKeyAndXhrArrayBufferJsonBody },
        { name: "mvvm toRaw freshness batch merge and database fields", run: testMvvmToRawFreshnessBatchMergeAndDataBaseFields },
        { name: "guide manual step red dot parent registration storage override and hot update rollback", run: testGuideManualStepRedDotParentRegistrationStorageOverrideAndHotUpdateRollback }
    ];
}
