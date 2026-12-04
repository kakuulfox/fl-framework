import * as assert from "node:assert/strict";

import { FLAssetModule } from "../../../src/asset/fl-asset-module";
import { FLAssetHandle } from "../../../src/asset/handle/fl-asset-handle";
import { AudioModule } from "../../../src/audio";
import { FLFrameworkLaunch } from "../../../src/base/fl-framework-launch";
import { FLLogger, IFLLogger } from "../../../src/base/fl-logger";
import { FLFrameworkModule } from "../../../src/base/framework/fl-framework-module";
import { IReference } from "../../../src/base/reference-pool/i-reference";
import { ReferencePool } from "../../../src/base/reference-pool/reference-pool";
import { createMVVM, MVVMDataBase } from "../../../src/entries/subpaths/fl-framework.mvvm";
import { EntityModule } from "../../../src/entity/entity-module";
import { EventModule } from "../../../src/event/event-module";
import { GameEventArgs } from "../../../src/event/game-event-args";
import { ProtobufNetworkChannelHelper } from "../../../src/network/extensions/protobuf/protobuf-network-channel-helper";
import { LengthPrefixedPacketFramer } from "../../../src/network/stream/length-prefixed-packet-framer";
import { FLObjectBase } from "../../../src/object-pool/fl-object-base";
import { FLObjectPoolModule } from "../../../src/object-pool/fl-object-pool-module";
import { defineRedDotKey } from "../../../src/red-dot/red-dot-key";
import { RedDotModule } from "../../../src/red-dot/red-dot-module";
import { TimerModule } from "../../../src/timer/timer-module";
import { IUICtrl } from "../../../src/ui/i-ui-ctrl";
import { IUIGroup } from "../../../src/ui/i-ui-group";
import { UIModule } from "../../../src/ui/ui-module";
import { UIKind, UILayerName } from "../../../src/ui/ui-show-config";
import { VirtualListController } from "../../../src/ui/virtual-list";
import { Queue } from "../../../src/util/queue";
import { GodotEntity } from "../../../adapter/godot/entity/godot-entity";
import { RegressionTestCase } from "./types";

class PerfPoolItem extends FLObjectBase {
    public releasedCount = 0;

    public override release(): void {
        this.releasedCount += 1;
    }

    public static create(name: string, target: object, priority = 0): PerfPoolItem {
        const item = ReferencePool.acquire(PerfPoolItem);
        item.init(target, name, false, priority);
        item.releasedCount = 0;
        return item;
    }
}

class SealedRefItem implements IReference {
    public value = 0;

    constructor() {
        Object.seal(this);
    }

    public clear(): void {
        this.value = 0;
    }
}

class PlainRefItem implements IReference {
    public count = 0;

    public clear(): void {
        this.count = 0;
    }
}

class PerfEventArgs extends GameEventArgs {
    public static override readonly EVENT_ID: symbol = Symbol("v3.perf.event");
    public step = 0;

    public override get id(): symbol {
        return PerfEventArgs.EVENT_ID;
    }

    public override clear(): void {
        this.step = 0;
    }

    public static create(step: number): PerfEventArgs {
        const e = ReferencePool.acquire(PerfEventArgs);
        e.step = step;
        return e;
    }
}

class BaseCustomServiceModule extends FLFrameworkModule {
    public override update(): void {}
}

class ConcreteCustomServiceModule extends BaseCustomServiceModule {
    public override get diagnosticModuleId(): string {
        return "custom-perf-service";
    }

    public override update(): void {}
}

class DepthCountingUICtrl implements IUICtrl {
    private _uiId = 0;
    private _assetName = "";
    private _uiGroup: IUIGroup = null!;
    private _depthInGroup = 0;
    private _pauseCovered = false;
    public depthChangeCalls = 0;

    constructor(private readonly _handle: object) {}

    public get UIID(): number {
        return this._uiId;
    }
    public get uiCtrlAssetName(): string {
        return this._assetName;
    }
    public get uiHandler(): Object {
        return this._handle;
    }
    public get uiGroup(): IUIGroup {
        return this._uiGroup;
    }
    public get depthInGroup(): number {
        return this._depthInGroup;
    }
    public get pauseCoverdUICtrl(): boolean {
        return this._pauseCovered;
    }

    public onInit(uiId: number, uiCtrlAssetName: string, uiGroup: IUIGroup, pauseCoveredUICtrl: boolean): void {
        this._uiId = uiId;
        this._assetName = uiCtrlAssetName;
        this._uiGroup = uiGroup;
        this._pauseCovered = pauseCoveredUICtrl;
    }
    public onRecycle(): void {}
    public onShow(): void {}
    public onClose(): void {}
    public onPause(): void {}
    public onResume(): void {}
    public onCover(): void {}
    public onUncover(): void {}
    public onActive(): void {}
    public onUpdate(): void {}
    public onDepthChanged(_groupDepth: number, depthInGroup: number): void {
        this._depthInGroup = depthInGroup;
        this.depthChangeCalls += 1;
    }
}

class PerfStore extends MVVMDataBase {
    public hp = 100;
    public mp = 40;
    public items: number[] = [10, 20, 30];

    constructor() {
        super({ batchUpdates: false });
    }

    protected override pickProperties(model: this): Record<string, unknown> {
        return {
            hp: model.hp,
            mp: model.mp,
            items: model.items
        };
    }
}

async function testObjectPoolIdleStackAndMultiSpawnInvariants(): Promise<void> {
    ReferencePool.clearAll();
    const poolModule = new FLObjectPoolModule();
    const pool = poolModule.createSingleSpawnObjectPool(PerfPoolItem, "wave-pool", 0, 600, 60, 0);

    const targets = Array.from({ length: 500 }, (_, index) => ({ index }));
    const wrappers = targets.map((target, index) => PerfPoolItem.create("bullet", target, index % 5));
    for (const wrapper of wrappers) {
        pool.register(wrapper, false);
    }

    assert.equal(pool.count, 500);
    assert.equal(pool.canSpawn("bullet"), true);

    // Spawn 495 objects, leaving 5 idle
    const active: PerfPoolItem[] = [];
    for (let i = 0; i < 495; i++) {
        const spawned = pool.spawn("bullet");
        assert.ok(spawned);
        active.push(spawned);
    }
    assert.equal(pool.canSpawn("bullet"), true);

    // Release an idle middle slot directly and verify idle stack swap-remove integrity
    const idleCandidate = wrappers[2];
    assert.equal(pool.releaseObject(idleCandidate.target), true);
    assert.equal(pool.count, 499);

    // Spawn remaining 4 idle items
    for (let i = 0; i < 4; i++) {
        assert.ok(pool.spawn("bullet"));
    }
    assert.equal(pool.canSpawn("bullet"), false);
    assert.equal(pool.spawn("bullet"), null);

    // Unspawn 3 items and spawn them back in O(1)
    pool.unspawn(active[10].target);
    pool.unspawn(active[250].target);
    pool.unspawn(active[400].target);
    assert.equal(pool.canSpawn("bullet"), true);
    assert.ok(pool.spawn("bullet"));
    assert.ok(pool.spawn("bullet"));
    assert.ok(pool.spawn("bullet"));
    assert.equal(pool.canSpawn("bullet"), false);

    // Multi-spawn pool still allows repeated spawns on the same single object
    const multiPool = poolModule.createMultiSpawnObjectPool(PerfPoolItem, "shared-prefab", 0, 16, 60, 0);
    const sharedTarget = { shared: true };
    multiPool.register(PerfPoolItem.create("shared", sharedTarget), false);
    const s1 = multiPool.spawn("shared");
    const s2 = multiPool.spawn("shared");
    assert.equal(s1?.target, sharedTarget);
    assert.equal(s2?.target, sharedTarget);
    assert.equal((multiPool as any).getAllObjectInfos()[0]?.spawnCount, 2);
    multiPool.unspawn(sharedTarget);
    multiPool.unspawn(sharedTarget);
    poolModule.destroy();
}

async function testQueueRingBufferNonDestructiveIterationAndShrink(): Promise<void> {
    const queue = new Queue<number>();
    for (let i = 0; i < 10; i++) {
        queue.enqueue(i);
    }
    assert.deepEqual(queue.batchDequeue(6), [0, 1, 2, 3, 4, 5]);
    queue.batchEnqueue([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]);
    assert.equal(queue.size, 19);
    assert.equal(queue.peek(), 6);

    // Breaking early out of for..of must NOT lose or reorder queue items!
    const headThree: number[] = [];
    for (const item of queue) {
        headThree.push(item);
        if (headThree.length === 3) {
            break;
        }
    }
    assert.deepEqual(headThree, [6, 7, 8]);
    assert.equal(queue.size, 19);
    assert.equal(queue.peek(), 6);

    // Throwing inside forEach must NOT corrupt queue contents!
    assert.throws(() => {
        queue.forEach((item) => {
            if (item === 9) {
                throw new Error("stop-forEach");
            }
        });
    }, /stop-forEach/);
    assert.equal(queue.size, 19);
    assert.equal(queue.contains(24), true);
    assert.equal(queue.contains(999), false);

    const evens = queue.filter((v) => v % 2 === 0).toArray();
    assert.deepEqual(evens, [6, 8, 10, 12, 14, 16, 18, 20, 22, 24]);

    // Grow past 64 and verify clear() resets cleanly
    for (let i = 0; i < 120; i++) {
        queue.enqueue(100 + i);
    }
    queue.clear();
    assert.equal(queue.size, 0);
    assert.equal(queue.isEmpty(), true);
    queue.enqueue(42);
    assert.equal(queue.dequeue(), 42);
}

async function testReferencePoolHiddenMarkAndSealedObjects(): Promise<void> {
    ReferencePool.clearAll();
    ReferencePool.enableStrictCheck = false;

    const a = ReferencePool.acquire(PlainRefItem);
    const fresh = new PlainRefItem();
    assert.deepEqual(a, fresh);
    assert.deepEqual(Object.keys(a), ["count"]);

    ReferencePool.release(a);
    // Silent deduplication when strict check is off
    ReferencePool.release(a);
    assert.equal(ReferencePool.getReferenceCollection(PlainRefItem).size, 1);

    ReferencePool.enableStrictCheck = true;
    try {
        assert.throws(() => {
            ReferencePool.release(a);
        }, /repeat released/);

        // Sealed (non-extensible) objects fall back cleanly to _nonExtensiblePooledSet
        const sealed = ReferencePool.acquire(SealedRefItem);
        sealed.value = 7;
        ReferencePool.release(sealed);
        assert.equal(sealed.value, 0);
        assert.throws(() => {
            ReferencePool.release(sealed);
        }, /repeat released/);
        const reusedSealed = ReferencePool.acquire(SealedRefItem);
        assert.equal(reusedSealed, sealed);
        ReferencePool.release(reusedSealed);
    } finally {
        ReferencePool.enableStrictCheck = false;
        ReferencePool.clearAll();
    }
}

async function testEventPoolOwnerUnsubscribeAndReentrantCursorStack(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    const eventMod = FLFrameworkLaunch.getModule(EventModule);

    const owners = Array.from({ length: 120 }, (_, i) => ({ ownerId: i }));
    let totalHits = 0;
    for (const owner of owners) {
        eventMod.subscribe(PerfEventArgs.EVENT_ID, (_s, e) => {
            totalHits += (e as PerfEventArgs).step;
        }, owner);
    }

    assert.equal(eventMod.unsubscribeByOwner(owners[50]), 1);
    assert.equal(eventMod.unsubscribeByOwner(owners[50]), 0);
    eventMod.fireNow(this ?? {}, PerfEventArgs.create(1));
    assert.equal(totalHits, 119);

    for (const owner of owners) {
        eventMod.unsubscribeByOwner(owner);
    }
    assert.equal(eventMod.count(PerfEventArgs.EVENT_ID), 0);

    // Reentrant dispatch + unsubscribing consecutive upcoming listeners B and C during A
    const trace: string[] = [];
    let unsubB = (): void => {};
    let unsubC = (): void => {};
    eventMod.subscribe(PerfEventArgs.EVENT_ID, (_s, raw) => {
        const e = raw as PerfEventArgs;
        trace.push(`A:${e.step}`);
        if (e.step === 1) {
            unsubB();
            unsubC();
            eventMod.fireNow({}, PerfEventArgs.create(2));
        }
    });
    unsubB = eventMod.subscribe(PerfEventArgs.EVENT_ID, (_s, raw) => {
        trace.push(`B:${(raw as PerfEventArgs).step}`);
    });
    unsubC = eventMod.subscribe(PerfEventArgs.EVENT_ID, (_s, raw) => {
        trace.push(`C:${(raw as PerfEventArgs).step}`);
    });
    eventMod.subscribe(PerfEventArgs.EVENT_ID, (_s, raw) => {
        trace.push(`D:${(raw as PerfEventArgs).step}`);
    });

    eventMod.fireNow({}, PerfEventArgs.create(1));
    assert.deepEqual(trace, ["A:1", "A:2", "D:2", "D:1"]);
    FLFrameworkLaunch.shutdown();
}

async function testModuleCacheInheritanceAndLoggerMinLevel(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    const logs: string[] = [];
    const customLogger: IFLLogger = {
        debug: (m) => logs.push(`D:${String(m)}`),
        info: (m) => logs.push(`I:${String(m)}`),
        warn: (m) => logs.push(`W:${String(m)}`),
        error: (m) => logs.push(`E:${String(m)}`),
        group: () => {},
        groupEnd: () => {}
    };
    FLLogger.setLogger(customLogger);
    FLLogger.setMinLevel("warn");

    try {
        const concrete = FLFrameworkLaunch.getModule(ConcreteCustomServiceModule);
        // Repeated getModule hits O(1) cache and does NOT emit debug reuse log
        assert.equal(FLFrameworkLaunch.getModule(ConcreteCustomServiceModule), concrete);
        // Base class lookup populates inheritance cache
        assert.equal(FLFrameworkLaunch.tryGetModule(BaseCustomServiceModule), concrete);
        assert.equal(FLFrameworkLaunch.tryGetModule(BaseCustomServiceModule), concrete);
        assert.equal(FLFrameworkLaunch.tryGetModuleByDiagnosticId("custom-perf-service"), concrete);

        FLLogger.debug("hidden-debug");
        FLLogger.info("hidden-info");
        FLLogger.warn("visible-warn");
        assert.deepEqual(logs, ["W:visible-warn"]);
    } finally {
        FLLogger.setMinLevel("debug");
        FLLogger.setLogger(null);
        FLFrameworkLaunch.shutdown();
    }
    assert.equal(FLFrameworkLaunch.tryGetModule(ConcreteCustomServiceModule), null);
    assert.equal(FLFrameworkLaunch.tryGetModuleByDiagnosticId("custom-perf-service"), null);
}

async function testEntityAndUIGroupFastLookupAndDepthSkip(): Promise<void> {
    const poolMod = new FLObjectPoolModule();

    // 1. EntityGroup O(1) lookup & removal
    const entityMod = new EntityModule();
    entityMod.setObjectPoolModule(poolMod);
    entityMod.setAssetModule({
        loadPrefab(_b: string, name: string, cb: (h: FLAssetHandle) => void) {
            cb(FLAssetHandle.create({ name }, 0, null));
        }
    } as any);
    entityMod.setEntityHelper({
        instantiateEntity: (asset: Object) => ({ reparent() {}, setVisible() {}, raw: asset }),
        createEntity: (inst: Object) => new GodotEntity(inst as any),
        releaseEntity: () => {}
    } as any);
    entityMod.addEntityGroup("Monsters", 0, 128, 60, 0, {});
    for (let id = 1; id <= 40; id++) {
        entityMod.showEntity(id, "slime", "Monsters");
    }
    const group = entityMod.getEntityGroup("Monsters")!;
    assert.equal(group.hasEntity(25), true);
    assert.equal(group.getEntity(25)?.id, 25);
    entityMod.hideEntity(25);
    assert.equal(group.hasEntity(25), false);
    assert.equal(group.getEntity(25), null);
    entityMod.destroy();

    // 2. UIGroup skips redundant onDepthChanged on unchanged bottom pages & processes popup queue
    const uiMod = new UIModule();
    const assetMod = new FLAssetModule();
    assetMod.addLoadAssetAgentHelper({
        loadPrefab(_b: string, name: string, cb: (h: FLAssetHandle) => void) {
            cb(FLAssetHandle.create({ name }, 0, null));
        },
        async loadPrefabAsync(_b: string, name: string) {
            return FLAssetHandle.create({ name }, 0, null);
        }
    } as any);
    uiMod.setObjectPoolModule(poolMod);
    uiMod.setAssetModule(assetMod);
    uiMod.setUICtrlHelper({
        instantiateUICtrl: (asset: Object) => ({ asset }),
        createUICtrl: (inst: Object) => new DepthCountingUICtrl(inst),
        releaseUICtrl: () => {},
        getUICtrlShowConfig: (id: number) => ({
            bundleName: "ui",
            prefabPath: `panel_${id}`,
            uiKind: id >= 200 ? UIKind.Popup : UIKind.Page,
            layer: id >= 200 ? UILayerName.Popup : UILayerName.Page,
            navigationPolicy: id >= 200 ? { popupQueue: true } : undefined
        })
    } as any);
    uiMod.addUIGroup("Page", { setDepth() {} }, 100);
    uiMod.addUIGroup("Popup", { setDepth() {} }, 300);

    uiMod.openUICtrl(101, "Page");
    const page1 = uiMod.getUICtrl(101) as DepthCountingUICtrl;
    assert.equal(page1.depthChangeCalls, 1);

    uiMod.openUICtrl(102, "Page");
    const page2 = uiMod.getUICtrl(102) as DepthCountingUICtrl;
    // page1's depthInGroup stayed 1, so page1 must NOT receive a second onDepthChanged!
    assert.equal(page1.depthChangeCalls, 1);
    assert.equal(page2.depthChangeCalls, 1);
    assert.equal(uiMod.getUICtrl(101), page1);
    assert.equal(uiMod.getUICtrl(102), page2);

    // Queued popups survive per-frame ticks cleanly and advance on close
    const pop1Promise = uiMod.openUICtrlAsync(201);
    const pop2Promise = uiMod.openUICtrlAsync(202);
    const pop1 = await pop1Promise;
    uiMod.update(0.016, 0.016);
    uiMod.update(0.016, 0.016);
    assert.equal(uiMod.hasUICtrl(202), false);
    uiMod.closeUICtrl(pop1);
    const pop2 = await pop2Promise;
    assert.equal(pop2.UIID, 202);

    uiMod.destroy();
    assetMod.destroy();
    poolMod.destroy();
}

async function testVirtualListFramerRedDotTimerAudioAndMVVMHardening(): Promise<void> {
    // 1. VirtualListController cached frame + variable-height getScrollOffsetForIndex reuse
    let resolverCalls = 0;
    const resolver = (index: number): number => {
        resolverCalls++;
        return 40 + (index % 3) * 10;
    };
    const vlist = new VirtualListController<number>();
    vlist.setDataSource({ items: Array.from({ length: 100 }, (_, i) => i) });
    const frameA = vlist.render({ scrollOffset: 5, viewportSize: 120, itemSize: 40, itemSizeResolver: resolver });
    const callsAfterFirst = resolverCalls;
    const frameB = vlist.render({ scrollOffset: 12, viewportSize: 120, itemSize: 40, itemSizeResolver: resolver });
    assert.equal(frameA, frameB);
    const offset10 = vlist.getScrollOffsetForIndex(10, { itemSize: 40, itemSizeResolver: resolver });
    assert.ok(offset10 > 0);
    // Ensure cached Float64Array offsets were reused without re-measuring 100 items
    assert.equal(resolverCalls, callsAfterFirst);

    // 2. LengthPrefixedPacketFramer zero-copy fast path + trailing half-packet carry-over
    const framer = new LengthPrefixedPacketFramer({ headerBytes: 4 });
    const f1 = framer.encodeFrame(new Uint8Array([1, 2, 3]));
    const f2 = framer.encodeFrame(new Uint8Array([4, 5, 6, 7]));
    const combined = new Uint8Array(f1.byteLength + f2.byteLength);
    combined.set(f1, 0);
    combined.set(f2, f1.byteLength);

    // Feed f1 + first 3 bytes of f2 (fast path extracts f1, buffers 3 trailing bytes)
    const out1 = framer.push(combined.subarray(0, f1.byteLength + 3));
    assert.equal(out1.length, 1);
    assert.deepEqual(Array.from(out1[0]), [1, 2, 3]);
    assert.equal(framer.pendingByteLength, 3);

    // Feed remaining bytes of f2
    const out2 = framer.push(combined.subarray(f1.byteLength + 3));
    assert.equal(out2.length, 1);
    assert.deepEqual(Array.from(out2[0]), [4, 5, 6, 7]);
    assert.equal(framer.pendingByteLength, 0);

    // 3. ProtobufNetworkChannelHelper cached cmd metadata lookup
    const pbHelper = new ProtobufNetworkChannelHelper();
    pbHelper.initProtocol({
        nested: {
            MessageEnum: {
                values: {
                    CMD_PING_RQ: 1001,
                    CMD_STATE_PUSH: 2001
                }
            },
            PingRq: { fields: { seq: { type: "uint32", id: 1 } } },
            PingRs: { fields: { errorCode: { type: "int32", id: 1 } } },
            SyncStatePushRs: { fields: { hp: { type: "int32", id: 1 } } }
        }
    });
    assert.equal(pbHelper.getMessageNameByCmd(1001, false), "PingRq");
    assert.equal(pbHelper.getMessageNameByCmd(1001, true), "PingRs");
    assert.equal(pbHelper.getMessageNameByCmd(2001, true), "SyncStatePushRs");

    // 4. RedDotModule depth-bucketed flush notifies root at most ONCE when mixed-depth leaves change
    const redDot = new RedDotModule();
    const rootKey = defineRedDotKey("bag", ["root"]);
    const shallowLeaf = defineRedDotKey("bag", ["root", "shallow"]);
    const deepLeaf = defineRedDotKey("bag", ["root", "sub", "deep"]);
    let rootNotifyCount = 0;
    redDot.bind(rootKey, () => {
        rootNotifyCount++;
    }, false);
    redDot.setValue(shallowLeaf, 2);
    redDot.setValue(deepLeaf, 3);
    redDot.flush();
    assert.equal(redDot.getState(rootKey).count, 5);
    assert.equal(rootNotifyCount, 1);
    redDot.destroy();

    // 5. TimerModule O(K) cancelByOwner & AudioModule cached dropped handle
    const timerMod = new TimerModule();
    timerMod.init();
    const ownerA = { name: "ownerA" };
    const ownerB = { name: "ownerB" };
    timerMod.once(5, () => {}, { owner: ownerA });
    timerMod.once(5, () => {}, { owner: ownerA });
    timerMod.once(5, () => {}, { owner: ownerB });
    assert.equal(timerMod.cancelByOwner(ownerA), 2);
    assert.equal(timerMod.activeCount, 1);
    timerMod.destroy();

    const audioMod = new AudioModule();
    audioMod.init();
    const firstPlay = audioMod.playSfx({ assetKey: "sfx/slash", clip: {} }, { minIntervalSeconds: 1 });
    const droppedA = audioMod.playSfx({ assetKey: "sfx/slash", clip: {} }, { minIntervalSeconds: 1 });
    const droppedB = audioMod.playSfx({ assetKey: "sfx/slash", clip: {} }, { minIntervalSeconds: 1 });
    assert.ok(firstPlay.playId > 0);
    assert.equal(droppedA.playId, 0);
    assert.equal(droppedA, droppedB);
    audioMod.destroy();

    // 6. MVVM subscribeComputed loop disposes only its own reaction without toString() collision
    const store = new PerfStore();
    const rawMvvm = createMVVM({ values: [1, 2, 3] }, { batchUpdates: false });
    const seen: string[] = [];
    const disposers = [0, 1, 2].map((idx) =>
        rawMvvm.subscribeComputed(
            () => rawMvvm.trackedModel.values![idx],
            (val) => seen.push(`${idx}:${val}`),
            store,
            { fireImmediately: false }
        )
    );
    disposers[1](); // Unsubscribe only index 1
    rawMvvm.updateProperty("values", [10, 20, 30]);
    assert.deepEqual(seen, ["0:10", "2:30"]);
    rawMvvm.unSubscribeByContext(store);
    rawMvvm.destroy();
    store.destroy();
}

export function createV3PerformanceHardeningRegressionCases(): RegressionTestCase[] {
    return [
        { name: "v3 perf: object pool O(1) idle stack and multi-spawn invariants", run: testObjectPoolIdleStackAndMultiSpawnInvariants },
        { name: "v3 perf: queue ring buffer non-destructive iteration and shrink", run: testQueueRingBufferNonDestructiveIterationAndShrink },
        { name: "v3 perf: reference pool hidden mark and sealed object fallback", run: testReferencePoolHiddenMarkAndSealedObjects },
        { name: "v3 perf: event pool O(K) owner unsubscribe and reentrant cursor stack", run: testEventPoolOwnerUnsubscribeAndReentrantCursorStack },
        { name: "v3 perf: module lookup cache inheritance and logger minLevel gate", run: testModuleCacheInheritanceAndLoggerMinLevel },
        { name: "v3 perf: entity/ui group O(1) lookup and unchanged depth skip", run: testEntityAndUIGroupFastLookupAndDepthSkip },
        { name: "v3 perf: virtual list, framer, protobuf meta, red-dot, timer, audio, and mvvm hardening", run: testVirtualListFramerRedDotTimerAudioAndMVVMHardening }
    ];
}
