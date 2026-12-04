import * as assert from "node:assert/strict";

import { Node as CocosNode } from "cc";
import { Control as GodotControl, Node as GodotNode, PackedScene } from "godot";
import * as protobufLight from "protobufjs/light";
import * as coreExports from "../../../src/fl-framework-core";
import * as minigameSubpathExports from "../../../src/entries/subpaths/fl-framework.minigame";
import { MVVMDataBase, MVVMViewBinder } from "../../../src/entries/subpaths/fl-framework.mvvm";
import { FLAssetModule } from "../../../src/asset/fl-asset-module";
import { FLAssetHandle } from "../../../src/asset/handle/fl-asset-handle";
import { AudioModule, HookAudioBackend } from "../../../src/audio";
import { FLFrameworkLaunch } from "../../../src/base/fl-framework-launch";
import { FLFrameworkLinkedList } from "../../../src/base/framework/core/fl-framework-linkedlist";
import { ReferencePool } from "../../../src/base/reference-pool/reference-pool";
import { EntityModule } from "../../../src/entity/entity-module";
import { EventModule } from "../../../src/event/event-module";
import { GameEventArgs } from "../../../src/event/game-event-args";
import { HttpModule } from "../../../src/http/http-module";
import { HttpCodeEnum } from "../../../src/http/http-enum";
import { NetChannelState } from "../../../src/network/enum/net-channel-state";
import { installProtobufReflectionRuntime } from "../../../src/network/extensions/protobuf/protobuf-reflection-runtime";
import { BaseNetworkChannelHelper } from "../../../src/network/helper/base-network-channel-helper";
import { StreamNetChannel } from "../../../src/network/impl/stream/stream-net-channel";
import { WebSocketChannel } from "../../../src/network/impl/websocket/websocket-channel";
import { INetChannel } from "../../../src/network/interface/i-net-channel";
import { INetSocket } from "../../../src/network/interface/i-net-socket";
import { LengthPrefixedPacketFramer } from "../../../src/network/stream/length-prefixed-packet-framer";
import { FLObjectPoolModule } from "../../../src/object-pool/fl-object-pool-module";
import { StorageModule, StorageScopes } from "../../../src/storage";
import { TimerModule } from "../../../src/timer/timer-module";
import { UIFreezeCoordinator } from "../../../src/ui/ui-freeze-coordinator";
import { UIModalLayerState } from "../../../src/ui/ui-modal-coordinator";
import { UIModule } from "../../../src/ui/ui-module";
import { UIDuplicateOpenPolicy, UIKind, UILayerName } from "../../../src/ui/ui-show-config";
import { VirtualListController } from "../../../src/ui/virtual-list";
import { CocosUICtrl } from "../../../adapter/cocos/ui/cocos-ui-ctrl";
import { CocosUICtrlHelper } from "../../../adapter/cocos/ui/cocos-ui-ctrl-helper";
import { CocosUIGroupHelper } from "../../../adapter/cocos/ui/cocos-ui-group-helper";
import { GodotAssetHelper } from "../../../adapter/godot/asset/godot-asset-helper";
import { GodotAudioBackend } from "../../../adapter/godot/audio/godot-audio-backend";
import { GodotResourceLoaderAssetBridge } from "../../../adapter/godot/asset/godot-resource-loader-asset-bridge";
import { GodotNativeNodeHandle } from "../../../adapter/godot/runtime/godot-native-node-handle";
import { closeTopmostResponsiveGodotUI } from "../../../adapter/godot/ui/godot-ui-close-helper";
import { GodotUICtrl } from "../../../adapter/godot/ui/godot-ui-ctrl";
import { GodotUICtrlHelper } from "../../../adapter/godot/ui/godot-ui-ctrl-helper";
import { GodotUIGroupHelper } from "../../../adapter/godot/ui/godot-ui-group-helper";
import { ensureGodotMaskNode } from "../../../adapter/godot/ui/godot-ui-mask-helper";
import { RegressionTestCase } from "./types";

class V2SampleEventArgs extends GameEventArgs {
    public static override readonly EVENT_ID: symbol = Symbol("v2.sample.event");
    public value = 0;

    public override get id(): symbol {
        return V2SampleEventArgs.EVENT_ID;
    }

    public override clear(): void {
        this.value = 0;
    }

    public static create(value: number): V2SampleEventArgs {
        const args = ReferencePool.acquire(V2SampleEventArgs);
        args.value = value;
        return args;
    }
}

class DummyNoopChannelHelper extends BaseNetworkChannelHelper {
    public override init(channel: INetChannel): void {
        this._channel = channel;
    }

    public override prepareConnect(): void {
    }
}

async function testCocosAndGodotStackedPopupDepthOrder(): Promise<void> {
    // 1. Cocos: opening two popups in the same UIGroup preserves bottom-to-top sibling order
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const popupRoot = new CocosNode("PopupRoot");
    const cocosHelper = new CocosUICtrlHelper({
        6101: { bundleName: "ui", prefabPath: "popup/a", component: CocosUICtrl, uiKind: UIKind.Popup, layer: UILayerName.Popup, navigationPolicy: { popupQueue: false } },
        6102: { bundleName: "ui", prefabPath: "popup/b", component: CocosUICtrl, uiKind: UIKind.Popup, layer: UILayerName.Popup, navigationPolicy: { popupQueue: false } }
    });
    const fakeAssetMod = {
        loadPrefab(_bundle: string, assetName: string, cb: (h: FLAssetHandle) => void): void {
            cb(FLAssetHandle.create(new CocosNode(assetName), 0, null));
        }
    };
    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(fakeAssetMod as any);
    uiModule.setUICtrlHelper(cocosHelper);
    uiModule.addUIGroup("Popup", new CocosUIGroupHelper(popupRoot as any), 200);

    uiModule.openUICtrl(6101);
    uiModule.openUICtrl(6102);

    assert.deepEqual(
        popupRoot.children.map((child: any) => child.name),
        ["popup/a", "popup/b"],
        "Stacked Cocos popups must place newly opened popup above older popup"
    );

    const firstPopup = uiModule.getUICtrl(6101)!;
    uiModule.activeUICtrl(firstPopup);
    assert.deepEqual(
        popupRoot.children.map((child: any) => child.name),
        ["popup/b", "popup/a"],
        "Refocusing lower Cocos popup must move its node to topmost sibling"
    );

    uiModule.destroy();
    objectPoolModule.destroy();

    // 2. Godot: setDepth synchronizes both z_index and scene-tree sibling order via move_child
    const godotRoot = new GodotControl("GodotPopupRoot");
    const nodeA = new GodotControl("PopupA");
    const nodeB = new GodotControl("PopupB");
    godotRoot.add_child(nodeA);
    godotRoot.add_child(nodeB);
    const handleA = new GodotNativeNodeHandle(nodeA);
    const handleB = new GodotNativeNodeHandle(nodeB);

    handleA.setDepth(201);
    handleB.setDepth(202);
    assert.equal(godotRoot.get_child(0), nodeA);
    assert.equal(godotRoot.get_child(1), nodeB);

    handleA.setDepth(205);
    assert.equal(nodeA.z_index, 205);
    assert.equal(godotRoot.get_child(0), nodeB);
    assert.equal(godotRoot.get_child(1), nodeA);
}

async function testUiAsyncFocusExistingPopToStackNewAndFreezeAffectLayers(): Promise<void> {
    const pool = new FLObjectPoolModule();
    const uiModule = new UIModule();
    let resolveLoad: ((h: FLAssetHandle) => void) | null = null;
    let loadCalls = 0;

    uiModule.setObjectPoolModule(pool);
    uiModule.setAssetModule({
        loadPrefab(_bundle: string, assetName: string, cb: (h: FLAssetHandle) => void): void {
            loadCalls += 1;
            if (assetName === "panel/async-focus") {
                resolveLoad = cb;
                return;
            }
            cb(FLAssetHandle.create({ name: assetName }, 0, null));
        },
        loadPrefabAsync(_bundle: string, assetName: string): Promise<FLAssetHandle> {
            loadCalls += 1;
            if (assetName === "panel/async-focus") {
                return new Promise<FLAssetHandle>((resolve) => {
                    resolveLoad = resolve;
                });
            }
            return Promise.resolve(FLAssetHandle.create({ name: assetName }, 0, null));
        }
    } as any);

    uiModule.setUICtrlHelper({
        getUICtrlShowConfig(id: number) {
            if (id === 6201) {
                return {
                    bundleName: "ui",
                    prefabPath: "panel/async-focus",
                    uiKind: UIKind.Popup,
                    layer: UILayerName.Popup,
                    navigationPolicy: { duplicatePolicy: UIDuplicateOpenPolicy.FocusExisting, popupQueue: false }
                };
            }
            return {
                bundleName: "ui",
                prefabPath: `panel/page-${id}`,
                uiKind: UIKind.Page,
                layer: UILayerName.Page,
                navigationPolicy: { duplicatePolicy: UIDuplicateOpenPolicy.StackNew }
            };
        },
        instantiateUICtrl: (asset: Object) => ({
            reparent: () => {},
            setVisible: () => {},
            setDepth: () => {},
            raw: asset
        }),
        createUICtrl: (instance: Object) => new GodotUICtrl(instance as any),
        releaseUICtrl: () => {}
    });
    uiModule.addUIGroup("Page", { setDepth(): void {} });
    uiModule.addUIGroup("Popup", { setDepth(): void {} });

    // Double-tap while FocusExisting UI is still loading joins the same load without throwing
    const p1 = uiModule.openUICtrlAsync(6201);
    const p2 = uiModule.openUICtrlAsync(6201);
    assert.equal(loadCalls, 1);
    assert.doesNotThrow(() => uiModule.openUICtrl(6201));
    assert.ok(resolveLoad);
    (resolveLoad as (h: FLAssetHandle) => void)(FLAssetHandle.create({ name: "panel/async-focus" }, 5, null));
    const [ctrl1, ctrl2] = await Promise.all([p1, p2]);
    assert.equal(ctrl1, ctrl2);
    assert.equal(ctrl1.UIID, 6201);

    // popToPage matches sourceUIID even for StackNew negative runtime UIIDs
    uiModule.pushPage(6210);
    const secondInstanceId = uiModule.pushPage(6210);
    uiModule.pushPage(6211);
    assert.ok(secondInstanceId < 0);
    assert.equal(uiModule.popToPage(6210), true);
    assert.equal(uiModule.hasUICtrl(6211), false);
    assert.equal(uiModule.hasUICtrl(secondInstanceId), true);

    uiModule.destroy();
    pool.destroy();

    // UIFreezeCoordinator honors freeze requests on HUD (beyond Page) & epoch invalidates stale async sessions on releaseAll
    let resolveAsyncFreeze: (() => void) | null = null;
    let releasedStale = 0;
    let activatedSessions = 0;
    const coordinator = new UIFreezeCoordinator({
        onSessionActivated: () => {
            activatedSessions += 1;
        }
    });
    const hudGroup: any = { name: "HUD", currentUICtrl: null };
    const hudCtrl = { UIID: 1, uiCtrlAssetName: "hud", uiHandler: {}, uiGroup: hudGroup, depthInGroup: 1, pauseCoverdUICtrl: false } as any;
    hudGroup.currentUICtrl = hudCtrl;
    const layerStateMap = new Map<UILayerName, UIModalLayerState>([
        [UILayerName.HUD, {
            layer: UILayerName.HUD,
            modalSources: [UILayerName.Popup],
            isCoveredByModal: true,
            isPausedByModal: true,
            isHeavyEffectsSuspended: true,
            isFreezeRequestedByModal: true,
            freezeSources: [UILayerName.Popup]
        }]
    ]);
    const backend = {
        getCapability: () => ({ supported: true, mode: "screenshot" as const }),
        createSession: (req: any) => new Promise((resolve) => {
            resolveAsyncFreeze = () => resolve({ sessionKey: req.sessionKey, mode: "screenshot" });
        }),
        releaseSession: () => {
            releasedStale += 1;
        }
    };
    coordinator.reconcile(
        [hudCtrl],
        layerStateMap,
        () => ({
            bundleName: "ui",
            prefabPath: "hud",
            uiKind: UIKind.HUD,
            layer: UILayerName.HUD
        }),
        backend as any
    );
    assert.ok(resolveAsyncFreeze, "FreezeCoordinator must schedule freeze for HUD when freeze is requested on HUD");
    coordinator.releaseAll();
    (resolveAsyncFreeze as () => void)();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(releasedStale, 1, "Stale async freeze session after releaseAll must be immediately released");
    assert.equal(activatedSessions, 0);
}

async function testLinkedListPoolingDestroyDuringConnectFramerShrinkAndNoEvalProtobuf(): Promise<void> {
    // 1. LinkedList node pooling on removeFirst / removeLast
    const list = new FLFrameworkLinkedList<number>();
    list.addLast(10);
    list.addLast(20);
    assert.equal(list.cacheNodeCount, 0);
    list.removeFirst();
    list.removeLast();
    assert.equal(list.count, 0);
    assert.equal(list.cacheNodeCount, 2);
    list.addLast(30);
    assert.equal(list.cacheNodeCount, 1);

    // 2. WebSocketChannel & StreamNetChannel destroy() while connectAsync() is pending
    for (const ChannelCtor of [WebSocketChannel, StreamNetChannel] as const) {
        let resolveConnect: ((ok: boolean) => void) | null = null;
        let closedCount = 0;
        const mockSocket: INetSocket = {
            isConnected: false,
            initBinaryType: () => {},
            initHandler: () => {},
            connectAsync: () => new Promise<boolean>((resolve) => {
                resolveConnect = resolve;
            }),
            send: () => {},
            shutDown: () => {},
            close: () => {
                closedCount += 1;
            }
        };
        const channel = new ChannelCtor(
            801,
            new DummyNoopChannelHelper(),
            1000,
            (() => mockSocket) as any
        );
        const connectTask = channel.connect("ws://127.0.0.1:9999");
        await Promise.resolve();
        channel.destroy(true);
        assert.equal(channel.state, NetChannelState.Destroyed);
        assert.ok(resolveConnect);
        (resolveConnect as (ok: boolean) => void)(true);
        const connected = await connectTask;
        assert.equal(connected, false);
        assert.equal(channel.state, NetChannelState.Destroyed);
        assert.equal(channel.socket, null);
        assert.ok(closedCount >= 1);
    }

    // 3. LengthPrefixedPacketFramer bitwise framing + peak buffer shrink on reset()
    const framer = new LengthPrefixedPacketFramer({
        headerBytes: 4,
        littleEndian: true,
        initialBufferBytes: 64,
        maxFrameBytes: 4096
    });
    const largePayload = new Uint8Array(512);
    largePayload[0] = 0x5a;
    largePayload[511] = 0xa5;
    const encodedFrame = framer.encodeFrame(largePayload);
    // Complete single-chunk frame bypasses internal buffer expansion via zero-copy fast path
    const decodedSingleShot = framer.push(encodedFrame);
    assert.equal(decodedSingleShot.length, 1);
    assert.equal(decodedSingleShot[0].byteLength, 512);
    assert.equal(decodedSingleShot[0][0], 0x5a);
    assert.equal(decodedSingleShot[0][511], 0xa5);
    assert.equal((framer as any)._buffer.byteLength, 64);

    // Fragmented two-chunk large frame expands internal buffer, and reset() shrinks it back to 64
    assert.equal(framer.push(encodedFrame.subarray(0, 300)).length, 0);
    const decodedFrames = framer.push(encodedFrame.subarray(300));
    assert.equal(decodedFrames.length, 1);
    assert.equal(decodedFrames[0].byteLength, 512);
    assert.equal(decodedFrames[0][0], 0x5a);
    assert.equal(decodedFrames[0][511], 0xa5);
    assert.ok((framer as any)._buffer.byteLength >= 516);
    framer.reset();
    assert.equal((framer as any)._buffer.byteLength, 64, "Oversized framer buffer must shrink on reset()");

    // 4. Pure-reflection protobuf runtime (forbid Function() constructor!)
    installProtobufReflectionRuntime(protobufLight);
    const originalFunction = globalThis.Function;
    (globalThis as any).Function = function forbiddenDynamicCodegen() {
        throw new Error("Dynamic Function() codegen is strictly forbidden in MiniGame!");
    };
    try {
        const root = protobufLight.Root.fromJSON({
            nested: {
                RoleKind: {
                    values: {
                        WARRIOR: 0,
                        MAGE: 1
                    }
                },
                SubItem: {
                    fields: {
                        itemId: { type: "uint32", id: 1 },
                        count: { type: "int32", id: 2 }
                    }
                },
                HeroProfileRq: {
                    fields: {
                        heroId: { type: "uint64", id: 1 },
                        name: { type: "string", id: 2 },
                        role: { type: "RoleKind", id: 3 },
                        scores: { rule: "repeated", type: "int32", id: 4, options: { packed: true } },
                        items: { rule: "repeated", type: "SubItem", id: 5 },
                        attrs: { keyType: "string", type: "int32", id: 6 } as any,
                        rawToken: { type: "bytes", id: 7 }
                    }
                }
            }
        });

        const HeroType = root.lookupType("HeroProfileRq");
        HeroType.setup();
        const verifyErr = HeroType.verify({
            heroId: 9001,
            name: "Aria",
            role: 1,
            scores: [10, -20, 30],
            items: [{ itemId: 7, count: 3 }],
            attrs: { atk: 120, def: 45 },
            rawToken: new Uint8Array([9, 8, 7])
        });
        assert.equal(verifyErr, null);

        const fromObj = HeroType.fromObject({
            heroId: "9001",
            name: "Aria",
            role: "MAGE",
            scores: [10, -20, 30],
            items: [{ itemId: 7, count: 3 }],
            attrs: { atk: 120, def: 45 },
            rawToken: new Uint8Array([9, 8, 7])
        });
        const bytes = HeroType.encode(fromObj).finish();
        const decoded = HeroType.decode(bytes);
        const plain = HeroType.toObject(decoded, { longs: String, enums: String });

        assert.equal(String(plain.heroId), "9001");
        assert.equal(plain.name, "Aria");
        assert.equal(plain.role, "MAGE");
        assert.deepEqual(plain.scores, [10, -20, 30]);
        assert.deepEqual(plain.items, [{ itemId: 7, count: 3 }]);
        assert.deepEqual(plain.attrs, { atk: 120, def: 45 });
        assert.deepEqual(Array.from(plain.rawToken), [9, 8, 7]);
    } finally {
        (globalThis as any).Function = originalFunction;
    }
}

async function testTimerCountdownAudioAsyncFadeAssetScopeAndHttpCacheCap(): Promise<void> {
    // 1. TimerModule Countdown step remainder accuracy
    const timer = new TimerModule();
    timer.init();
    const ticks: number[] = [];
    timer.countdown(1.0, 0.3, (remaining: number) => {
        ticks.push(Number(remaining.toFixed(4)));
    });
    timer.update(0.45, 0.45); // fires at 0.3 -> remaining 0.7; accumulator = 0.15
    timer.update(0.20, 0.20); // total 0.65 -> fires at 0.6 -> remaining 0.4; accumulator = 0.05
    assert.deepEqual(ticks, [1, 0.7, 0.4]);
    timer.destroy();

    // 2. AudioModule async BGM fade-in starts only after load completes + pushBgm/popBgm preserves clip source
    const activeTokens: Array<{ assetKey: string; clip: unknown; volume: number; stopped: boolean }> = [];
    const audioBackend = new HookAudioBackend<{ assetKey: string; clip: unknown; volume: number; stopped: boolean }>({
        play(params) {
            const token = {
                assetKey: params.assetKey,
                clip: params.clip,
                volume: params.volume,
                stopped: false
            };
            activeTokens.push(token);
            return token;
        },
        stop(_playId, token) {
            if (token) {
                token.stopped = true;
            }
        },
        setVolume(_playId, volume, token) {
            if (token) {
                token.volume = volume;
            }
        }
    });

    let finishClipLoad: ((clip: Object) => void) | null = null;
    const audioMod = new AudioModule();
    audioMod.init();
    audioMod.setBackend(audioBackend);
    audioMod.setClipLoader(() => new Promise<Object>((resolve) => {
        finishClipLoad = resolve;
    }));

    audioMod.playBgm({ bundle: "bgm", assetPath: "theme" }, { fadeInSeconds: 1.0, volume: 1.0 });
    audioMod.update(0.8, 0.8); // Still loading! Must NOT advance fadeElapsed to 0.8!
    assert.ok(finishClipLoad);
    (finishClipLoad as (clip: Object) => void)({ id: "theme-clip" });
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(activeTokens.length, 1);
    assert.equal(activeTokens[0].volume, 0, "Fade-in must start at 0 right when async load finishes");
    audioMod.update(0.5, 0.5);
    assert.ok(Math.abs(activeTokens[0].volume - 0.5) < 1e-6);

    const directClipA = { id: "direct-bgm-a" };
    const directClipB = { id: "direct-bgm-b" };
    audioMod.playBgm({ assetKey: "direct:a", clip: directClipA }, { fadeInSeconds: 0 });
    await Promise.resolve();
    audioMod.pushBgm({ assetKey: "direct:b", clip: directClipB }, { fadeInSeconds: 0 });
    await Promise.resolve();
    assert.ok(audioMod.popBgm(0));
    await Promise.resolve();
    assert.equal(activeTokens[activeTokens.length - 1].clip, directClipA, "popBgm must restore original direct clip object");
    audioMod.destroy();

    // 3. FLAssetScope O(1) ownedAssetKeys disposal
    const assetMod = new FLAssetModule();
    assetMod.init();
    const scope = assetMod.createAssetScope("bag-panel");
    const key1 = assetMod.registerRuntimeAsset("icon-1", { tex: 1 });
    const key2 = assetMod.registerRuntimeAsset("icon-2", { tex: 2 });
    assetMod.retainLoadedAsset(key1, scope);
    assetMod.retainLoadedAsset(key2, scope);
    assert.equal(assetMod.getScopeInfo(scope.id)?.assetKeys.length, 2);
    assert.equal(assetMod.disposeAssetScope(scope), true);
    assert.equal(assetMod.getAssetRecordInfo(key1)?.refCount ?? 0, 0);
    assert.equal(assetMod.getAssetRecordInfo(key2)?.refCount ?? 0, 0);
    assetMod.destroy();

    // 4. HttpModule maxCacheEntries FIFO eviction
    const httpMod = new HttpModule();
    httpMod.init();
    httpMod.maxCacheEntries = 2;
    httpMod.setTransportBackend({
        async send(req) {
            return {
                status: HttpCodeEnum.SUCCESS,
                httpStatus: 200,
                statusText: "OK",
                headers: {},
                data: { url: req.url }
            };
        }
    });
    await httpMod.get("https://example.test/1", "json", undefined, 1000, 60000, "k1");
    await httpMod.get("https://example.test/2", "json", undefined, 1000, 60000, "k2");
    await httpMod.get("https://example.test/3", "json", undefined, 1000, 60000, "k3");
    assert.equal((httpMod as any)._responseCacheMap.size, 2);
    assert.equal((httpMod as any)._customCacheKeyMap.has("k1"), false);
    assert.equal((httpMod as any)._customCacheKeyMap.has("k2"), true);
    assert.equal((httpMod as any)._customCacheKeyMap.has("k3"), true);
    httpMod.destroy();
}

async function testEventErgonomicsGridVirtualListAndAliases(): Promise<void> {
    // 1. EventModule disposer, unsubscribeByOwner & tryUnsubscribe
    const eventMod = new EventModule();
    eventMod.init();
    const ownerA = { panel: "Bag" };
    let received = 0;
    const dispose1 = eventMod.subscribe(V2SampleEventArgs.EVENT_ID, (_s, e) => {
        received += (e as V2SampleEventArgs).value;
    }, ownerA);
    eventMod.subscribe(V2SampleEventArgs.EVENT_ID, (_s, e) => {
        received += (e as V2SampleEventArgs).value * 10;
    }, ownerA);

    eventMod.fireNow({}, V2SampleEventArgs.create(2));
    assert.equal(received, 22);

    dispose1();
    dispose1(); // idempotent!
    assert.equal(eventMod.count(V2SampleEventArgs.EVENT_ID), 1);
    assert.equal(eventMod.unsubscribeByOwner(ownerA), 1);
    assert.equal(eventMod.count(V2SampleEventArgs.EVENT_ID), 0);
    assert.equal(eventMod.tryUnsubscribe(V2SampleEventArgs.EVENT_ID, () => {}), false);
    eventMod.destroy();

    // 2. VirtualListController grid mode + variable size + cached frame reuse
    const gridList = new VirtualListController<string>();
    gridList.setDataSource({ items: Array.from({ length: 20 }, (_, i) => `cell-${i}`) });
    const gridViewport = {
        scrollOffset: 0,
        viewportSize: 200,
        itemSize: 50,
        columns: 4,
        rowGap: 10,
        columnGap: 8,
        crossItemSize: 40,
        overscan: 0
    };
    const frame0 = gridList.render(gridViewport);
    assert.equal(frame0.items.length, 16);
    assert.equal(frame0.items[5].rowIndex, 1);
    assert.equal(frame0.items[5].columnIndex, 1);
    assert.equal(frame0.items[5].offset, 60);
    assert.equal(frame0.items[5].crossOffset, 48);

    // Intra-row scroll keeps exact same visible index range -> reuses cached frame reference
    const frameSameRange = gridList.render({ ...gridViewport, scrollOffset: 12 });
    assert.equal(frameSameRange, frame0);

    // Variable height list
    const varList = new VirtualListController<number>();
    varList.setDataSource({ items: [0, 1, 2, 3, 4] });
    const resolver = (index: number) => (index % 2 === 0 ? 20 : 60);
    const varFrame = varList.render({
        scrollOffset: 80, // skips item 0 (20) + item 1 (60) = 80 -> starts at item 2
        viewportSize: 100,
        itemSize: 30,
        overscan: 0,
        itemSizeResolver: resolver
    });
    assert.equal(varFrame.range.startIndex, 2);
    assert.equal(varFrame.items[0].offset, 80);
    assert.equal(varFrame.items[0].size, 20);

    // Fractional world-space itemSize (0.5 units)
    const worldList = new VirtualListController<number>();
    worldList.setDataSource({ items: [1, 2, 3, 4, 5, 6] });
    assert.equal(worldList.render({ scrollOffset: 0, viewportSize: 1.8, itemSize: 0.5, overscan: 0 }).items.length, 4);

    // 3. Non-breaking naming aliases
    assert.equal(HttpCodeEnum.ResponseError, HttpCodeEnum.ResopnseError);
    assert.equal(coreExports.entity, coreExports.Entity);
    const entityMod = new EntityModule();
    assert.equal(typeof entityMod.setObjectPoolModule, "function");
    assert.equal(typeof entityMod.setAssetModule, "function");
    const assetMod = new FLAssetModule();
    assert.equal(typeof assetMod.setLoadAssetAgentHelper, "function");
}

async function testGodotCloseHelperThreadedLoaderNodeScopeAndMiniGameSubpath(): Promise<void> {
    // 1. Godot UI close helper + GodotUIGroupHelper default CanvasLayer depth
    const pool = new FLObjectPoolModule();
    const uiMod = new UIModule();
    const pageLayer = { layer: 0, add_child: () => {} };
    const popupRoot = new GodotControl("PopupRoot");
    uiMod.setObjectPoolModule(pool);
    uiMod.setAssetModule({
        loadPrefab(_b: string, _a: string, cb: (h: FLAssetHandle) => void) {
            cb(FLAssetHandle.create(new PackedScene(() => new GodotControl("Dialog")), 0, null));
        }
    } as any);
    uiMod.setUICtrlHelper(new GodotUICtrlHelper({
        7101: {
            bundleName: "ui",
            prefabPath: "popup/dialog",
            uiKind: UIKind.Popup,
            layer: UILayerName.Popup,
            closePolicy: { allowUserClose: true, closeOnEscapeKey: true, closeOnBackKey: true }
        }
    }));
    uiMod.addUIGroup("Page", new GodotUIGroupHelper({ hostRoot: pageLayer }), 100);
    uiMod.addUIGroup("Popup", new GodotUIGroupHelper({ hostRoot: popupRoot }), 200);
    assert.equal(pageLayer.layer, 100);

    uiMod.openUICtrl(7101);
    assert.equal(uiMod.hasUICtrl(7101), true);
    const closedByCancel = closeTopmostResponsiveGodotUI({
        uiModule: uiMod,
        trigger: "cancel"
    });
    assert.equal(closedByCancel, true);
    assert.equal(uiMod.hasUICtrl(7101), false);
    uiMod.destroy();
    pool.destroy();

    // 2. GodotResourceLoaderAssetBridge threaded async polling + progress
    let pollCount = 0;
    const progressValues: number[] = [];
    const loadedScene = new PackedScene(() => new GodotNode("BossArena"));
    const threadedBridge = new GodotResourceLoaderAssetBridge({
        useThreadedLoad: true,
        threadedPollIntervalMs: 1,
        resourceLoader: {
            exists: () => true,
            load: <T = Object>() => loadedScene as unknown as T,
            load_threaded_request: () => 0,
            load_threaded_get_status: (_path: string, progressOut?: number[]) => {
                pollCount += 1;
                if (pollCount < 3) {
                    if (progressOut) {
                        progressOut[0] = pollCount * 0.4;
                    }
                    return 1; // THREAD_LOAD_IN_PROGRESS
                }
                if (progressOut) {
                    progressOut[0] = 1;
                }
                return 3; // THREAD_LOAD_LOADED
            },
            load_threaded_get: <T = Object>() => loadedScene as unknown as T
        }
    });
    const result = await threadedBridge.loadPrefab(
        {
            packageName: "scenes",
            assetPath: "boss_arena",
            logicalAddress: "scenes/boss_arena",
            cacheKey: "scenes_boss_arena",
            sourceBundleName: "scenes",
            sourceAssetName: "boss_arena",
            operation: "prefab",
            resourceKey: "res://scenes/boss_arena.tscn"
        },
        (p: number) => progressValues.push(Number(p.toFixed(2)))
    );
    assert.equal(result, loadedScene);
    assert.ok(progressValues.includes(0.4));
    assert.ok(progressValues.includes(0.8));

    // 3. GodotAssetHelper.bindNodeAssetScope survives pooling remove_child and disposes on queue_free + tree_exited
    const assetMod = new FLAssetModule();
    assetMod.init();
    const godotAssetHelper = new GodotAssetHelper({
        assetModule: assetMod,
        bridge: {
            loadAsset: async <T>() => ({ id: "sprite-tex" } as unknown as T)
        }
    });
    assetMod.addLoadAssetAgentHelper(godotAssetHelper);

    const parentNode = new GodotNode("Parent");
    const pooledChild = new GodotNode("PooledSprite");
    parentNode.add_child(pooledChild);

    const runtimeTex = { id: "sprite-tex" };
    const runtimeKey = assetMod.registerRuntimeAsset("icons/sword", runtimeTex);
    const lease = godotAssetHelper.assignAssetToNode(runtimeKey, pooledChild, { slot: "icon" });
    assert.ok(lease);
    const boundScope = godotAssetHelper.bindNodeAssetScope(pooledChild)!;
    assert.equal(boundScope.isDisposed, false);
    assert.equal(assetMod.getAssetRecordInfo(runtimeKey)?.refCount, 1);

    // Simulate object-pool unspawn (remove_child WITHOUT queue_free) -> scope must stay alive!
    parentNode.remove_child(pooledChild);
    pooledChild.emit_signal("tree_exited");
    assert.equal(boundScope.isDisposed, false, "Pooled remove_child must not prematurely dispose Godot node scope");
    assert.equal(assetMod.getAssetRecordInfo(runtimeKey)?.refCount, 1);

    // Simulate real destruction (queue_free + tree_exited) -> scope disposes!
    pooledChild.queue_free();
    pooledChild.emit_signal("tree_exited");
    assert.equal(boundScope.isDisposed, true);
    assert.equal(assetMod.getAssetRecordInfo(runtimeKey)?.refCount ?? 0, 0);
    assetMod.destroy();

    // 4. MiniGame subpath (HTTP, NetSocket, Storage, Lifecycle & Bootstrap)
    FLFrameworkLaunch.shutdown();
    try {
        const kv = new Map<string, string>();
        let showHandler: ((res?: unknown) => void) | undefined;
        let hideHandler: (() => void) | undefined;
        let memoryHandler: ((res?: { level?: number }) => void) | undefined;
        const createdSocketUrls: string[] = [];

        const mockWx: minigameSubpathExports.MiniGameHost = {
            request(opts) {
                if (opts.url.includes("abort")) {
                    return {
                        abort() {
                            opts.fail?.({ errMsg: "request:fail abort" });
                        }
                    };
                }
                opts.success?.({
                    statusCode: 200,
                    data: { ok: true, echo: opts.url },
                    header: { "x-mg": "1" }
                });
                return { abort() {} };
            },
            connectSocket(opts) {
                createdSocketUrls.push(opts.url);
                let onOpenCb: ((res: unknown) => void) | undefined;
                let onMsgCb: ((res: { data: string | ArrayBuffer }) => void) | undefined;
                return {
                    onOpen(cb) {
                        onOpenCb = cb;
                        Promise.resolve().then(() => onOpenCb?.({}));
                    },
                    onMessage(cb) { onMsgCb = cb; },
                    onError() {},
                    onClose() {},
                    send(sendOpts) {
                        if (sendOpts.data instanceof ArrayBuffer) {
                            onMsgCb?.({ data: sendOpts.data });
                        }
                    },
                    close() {}
                };
            },
            getStorageSync: (k) => kv.get(k) ?? "",
            setStorageSync: (k, v) => { kv.set(k, String(v)); },
            removeStorageSync: (k) => { kv.delete(k); },
            clearStorageSync: () => { kv.clear(); },
            getStorageInfoSync: () => ({ keys: Array.from(kv.keys()) }),
            onShow: (cb) => { showHandler = cb; },
            offShow: () => { showHandler = undefined; },
            onHide: (cb) => { hideHandler = cb; },
            offHide: () => { hideHandler = undefined; },
            onMemoryWarning: (cb) => { memoryHandler = cb; },
            offMemoryWarning: () => { memoryHandler = undefined; }
        };

        const httpMod = FLFrameworkLaunch.getModule(HttpModule);
        const storageMod = FLFrameworkLaunch.getModule(StorageModule);
        const timerMod = FLFrameworkLaunch.getModule(TimerModule);
        const audioMod2 = FLFrameworkLaunch.getModule(AudioModule);
        const assetMod2 = FLFrameworkLaunch.getModule(FLAssetModule);
        let lowMemCleaned = 0;
        const origCleanup = assetMod2.runLowMemoryCleanup.bind(assetMod2);
        assetMod2.runLowMemoryCleanup = (level) => {
            lowMemCleaned += level === "critical" ? 10 : 1;
            return origCleanup(level);
        };

        const installed = minigameSubpathExports.installMiniGameAdapters({
            host: mockWx,
            bindLifecycle: { pauseTimersOnHide: true }
        });
        assert.equal(installed.installed, true);

        // HTTP
        const res = await httpMod.get<{ ok: boolean; echo: string }>("https://mg.test/hello");
        assert.equal(res?.ok, true);

        // Storage clearScope via getStorageInfoSync().keys
        const userScope = StorageScopes.account("u1");
        const globalScope = StorageScopes.global();
        storageMod.setJson("gold", 99, userScope);
        storageMod.setString("lang", "zh", globalScope);
        storageMod.clearScope(userScope);
        assert.equal(storageMod.getJson("gold", userScope), null);
        assert.equal(storageMod.getString("lang", globalScope), "zh");

        // SocketTask subarray slicing + concurrent connect
        const socketFactory = minigameSubpathExports.createMiniGameSocketFactory({ host: mockWx });
        const sock1 = socketFactory("wss://mg.test/gate1");
        const sock2 = socketFactory("wss://mg.test/gate2");
        let echoedBytes: Uint8Array | null = null;
        sock1.initHandler?.(undefined, (data: unknown) => {
            echoedBytes = new Uint8Array(data as ArrayBuffer);
        });
        await Promise.all([sock1.connectAsync(), sock2.connectAsync()]);
        assert.deepEqual(createdSocketUrls, ["wss://mg.test/gate1", "wss://mg.test/gate2"]);
        const backing = new Uint8Array([99, 11, 22, 33, 88]);
        sock1.send(backing.subarray(1, 4));
        assert.deepEqual(Array.from(echoedBytes!), [11, 22, 33]);
        sock1.close();
        sock2.close();

        // Lifecycle hide/show/memoryWarning
        hideHandler?.();
        assert.equal(audioMod2.dumpDiagnosticsSnapshot().appFocused, false);
        assert.equal(timerMod.isPaused, true);
        showHandler?.();
        assert.equal(audioMod2.dumpDiagnosticsSnapshot().appFocused, true);
        assert.equal(timerMod.isPaused, false);
        memoryHandler?.({ level: 15 });
        assert.equal(lowMemCleaned, 10);

        installed.dispose();
    } finally {
        FLFrameworkLaunch.shutdown();
    }
}

class SyncPlayerStore extends MVVMDataBase {
    public hp = 100;
    public realm = "凡人";
    public unlocked = false;

    public constructor() {
        super({ batchUpdates: false });
    }

    protected override pickProperties(model: this): Record<string, unknown> {
        return {
            hp: model.hp,
            realm: model.realm,
            unlocked: model.unlocked
        };
    }
}

async function testMvvmSyncPatchViewBinderDisposableGroupAndGdExtensionCompat(): Promise<void> {
    // 1. MVVMDataBase synchronous patch/set + MVVMViewBinder cross-engine bindings
    const store = new SyncPlayerStore();
    const binder = new MVVMViewBinder();
    const godotLabel = { text: "" };
    const cocosLabel = { string: "" };
    const godotPanel = { visible: false };
    const cocosNode = { active: false };
    const godotBtn = { disabled: false };
    const cocosBtn = { interactable: true };

    binder.bindText(godotLabel, store, "hp", (v) => `气血 ${v}`);
    binder.bindText(cocosLabel, store, "realm");
    binder.bindVisible(godotPanel, store, "unlocked");
    binder.bindVisible(cocosNode, store, "hp", (v) => v > 50);
    binder.bindDisabled(godotBtn, store, "hp", (v) => v <= 0);
    binder.bindDisabled(cocosBtn, store, "hp", (v) => v <= 0);

    assert.equal(godotLabel.text, "气血 100");
    assert.equal(cocosLabel.string, "凡人");
    assert.equal(godotPanel.visible, false);
    assert.equal(cocosNode.active, true);
    assert.equal(godotBtn.disabled, false);
    assert.equal(cocosBtn.interactable, true);

    // Synchronous same-frame patch updates BOTH instance fields and reactive bindings without setTimeout!
    store.patch({ hp: 0, realm: "筑基", unlocked: true });
    assert.equal(store.hp, 0);
    assert.equal(store.realm, "筑基");
    assert.equal(godotLabel.text, "气血 0");
    assert.equal(cocosLabel.string, "筑基");
    assert.equal(godotPanel.visible, true);
    assert.equal(cocosNode.active, false);
    assert.equal(godotBtn.disabled, true);
    assert.equal(cocosBtn.interactable, false);

    store.set("hp", 80);
    assert.equal(store.hp, 80);
    assert.equal(godotLabel.text, "气血 80");
    assert.equal(godotBtn.disabled, false);
    assert.equal(cocosBtn.interactable, true);

    // DisposableGroup LIFO order, cancelable support & pooled reuse
    const order: string[] = [];
    const group = new coreExports.DisposableGroup();
    group.add(() => order.push("first"));
    group.add({ dispose: () => order.push("second-dispose") });
    group.add({ cancel: () => order.push("third-cancel") });
    binder.add(group);
    assert.equal(group.count, 3);

    binder.dispose();
    assert.deepEqual(order, ["third-cancel", "second-dispose", "first"]);
    assert.equal(group.count, 0);
    assert.equal(binder.count, 0);

    // Mutations after binder.dispose() no longer update disposed views, and binder is reusable
    store.patch({ hp: 999 });
    assert.equal(godotLabel.text, "气血 80");
    binder.bindText(godotLabel, store, "hp", (v) => `重开 ${v}`);
    assert.equal(godotLabel.text, "重开 999");
    binder.dispose();
    store.destroy();

    // 2. Godot 4 GDExtension (JsBradge) StringName + bigint + Object.connect("finished") compatibility
    let maskReusedCount = 0;
    const existingMask = {
        name: { toString: () => "Mask" },
        color: { r: 0, g: 0, b: 0, a: 0.7 },
        mouseFilter: 0n
    };
    const gdRoot = {
        getChildCount: () => 1n,
        getChild: () => existingMask,
        addChild: () => {
            maskReusedCount += 1;
        }
    };
    const resolvedMask = ensureGodotMaskNode(gdRoot);
    assert.equal(resolvedMask, existingMask, "ensureGodotMaskNode must match StringName child and bigint childCount");
    assert.equal(maskReusedCount, 0);

    let connectedSignalCallback: (() => void) | null = null;
    let disconnectedSignal = false;
    let endedTriggered = 0;
    const gdExtBackend = new GodotAudioBackend({
        createPlayer: () => ({
            volumeDb: 0,
            pitchScale: 1,
            streamPaused: false,
            connect: (sig: string, cb: () => void) => {
                if (sig === "finished") {
                    connectedSignalCallback = cb;
                }
                return 0n;
            },
            disconnect: (sig: string) => {
                if (sig === "finished") {
                    disconnectedSignal = true;
                }
            },
            play: () => {},
            stop: () => {}
        })
    });
    gdExtBackend.play({
        playId: 1,
        channel: "sfx" as any,
        assetKey: "sfx_sword",
        clip: { id: "wav" },
        volume: 0.5,
        pitch: 1,
        pan: 0,
        loop: false,
        startTimeSeconds: 0,
        onEnded: () => {
            endedTriggered += 1;
        },
        onError: () => {}
    });
    assert.ok(connectedSignalCallback, "GodotAudioBackend must fall back to player.connect('finished', cb)");
    (connectedSignalCallback as () => void)();
    assert.equal(endedTriggered, 1);
    assert.equal(disconnectedSignal, true);
    gdExtBackend.destroy();
}

export function createV2OptimizationsRegressionCases(): RegressionTestCase[] {
    return [
        { name: "v2: cocos and godot stacked popup z-order and sibling input order stay aligned", run: testCocosAndGodotStackedPopupDepthOrder },
        { name: "v2: ui async FocusExisting, popToPage on StackNew, and freeze affectLayers/epoch", run: testUiAsyncFocusExistingPopToStackNewAndFreezeAffectLayers },
        { name: "v2: linkedlist pooling, destroy mid-connect, framer shrink, and zero-eval protobuf reflection", run: testLinkedListPoolingDestroyDuringConnectFramerShrinkAndNoEvalProtobuf },
        { name: "v2: timer countdown step remainder, async bgm fade, O(1) asset scope, and http cache cap", run: testTimerCountdownAudioAsyncFadeAssetScopeAndHttpCacheCap },
        { name: "v2: event disposer/owner, grid & variable virtual list, and naming aliases", run: testEventErgonomicsGridVirtualListAndAliases },
        { name: "v2: godot close/threaded-load/node-scope and minigame subpath adapter suite", run: testGodotCloseHelperThreadedLoaderNodeScopeAndMiniGameSubpath },
        { name: "v2: mvvm sync patch, MVVMViewBinder, DisposableGroup, and GDExtension bigint/StringName compat", run: testMvvmSyncPatchViewBinderDisposableGroupAndGdExtensionCompat }
    ];
}
