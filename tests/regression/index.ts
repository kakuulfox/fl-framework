import * as assert from "node:assert/strict";
import * as crypto from "node:crypto";

import * as frameworkExports from "../../src/fl-framework";
import * as godotFrameworkExports from "../../src/entries/fl-framework.godot";
import * as unityFrameworkExports from "../../src/entries/fl-framework.unity";
import * as profilerSubpathExports from "../../src/entries/subpaths/fl-framework.profiler";
import * as cocosHotUpdateSubpathExports from "../../src/entries/subpaths/fl-framework.hot-update.cocos";
import { createCrossEngineRefactoringRegressionCases } from "./suites";
import { FLBundleReleasePolicy } from "../../src/asset/enum/fl-bundle-release-policy";
import { FLLoadAssetStatus } from "../../src/asset/enum/fl-load-asset-status";
import { FLAssetRecordState } from "../../src/asset/enum/fl-asset-record-state";
import { FLAssetModule } from "../../src/asset/fl-asset-module";
import { FLAssetHandle } from "../../src/asset/handle/fl-asset-handle";
import { IAssetReleaseBackend } from "../../src/asset/interface/i-asset-release-backend";
import { FlFrameworkException } from "../../src/base/framework/core/fl-framework-exception";
import { FLLogger, FLLogEntry, IFLLogger, IFLLogSink } from "../../src/base/fl-logger";
import {
    recordRuntimeProfilerTimelineEvent,
    removeRuntimeProfilerResourceAttribution,
    upsertRuntimeProfilerResourceAttribution
} from "../../src/base/fl-runtime-profiler-trace";
import { BaseEventArgs } from "../../src/base/event-pool/base-event-args";
import { EventPool } from "../../src/base/event-pool/event-pool";
import { EventPoolModeType } from "../../src/base/event-pool/event-pool-mode-type";
import { FLFrameworkMultiMap } from "../../src/base/framework/core/fl-framework-multi-map";
import { FLFrameworkLinkedList } from "../../src/base/framework/core/fl-framework-linkedlist";
import { FLFrameworkLaunch } from "../../src/base/fl-framework-launch";
import { FLFrameworkModule } from "../../src/base/framework/fl-framework-module";
import { TypeNamePair } from "../../src/base/data-struct/type-name-pair";
import { CheckSuperCall } from "../../src/base/decorator/fl-decorator";
import { ReferencePool } from "../../src/base/reference-pool/reference-pool";
import { FLSingleton } from "../../src/base/singleton/fl-singleton";
import { Variable } from "../../src/base/variable/generic-variable";
import { FLAsyncTaskData, FLAsyncTaskExecuteMode, FLAsyncTaskQueue } from "../../src/base/fl-async-task-queue/fl-async-task-queue";
import { FLAsyncTaskBase, FLAsyncTaskChain } from "../../src/base/fl-async-task-queue/fl-async-task-base";
import { TaskPool } from "../../src/base/task-pool/task-pool";
import { TaskBase as BaseTaskPoolTaskBase } from "../../src/base/task-pool/task-base";
import { StartTaskStatus } from "../../src/base/task-pool/start-task-status";
import { ITaskAgent } from "../../src/base/task-pool/i-task-agent";
import { EntityModule } from "../../src/entity/entity-module";
import { ShowEntityInfo } from "../../src/entity/show-entity-info";
import { createMVVM } from "../../src/mvvm/mvvm";
import { HttpCodeEnum } from "../../src/http/http-enum";
import { HttpModule } from "../../src/http/http-module";
import { Constructor } from "../../src/base/data-struct/type";
import { Fsm } from "../../src/fsm/fsm";
import { FsmBase } from "../../src/fsm/fsm-base";
import { FsmModule } from "../../src/fsm/fsm-module";
import { FsmState } from "../../src/fsm/fsm-state";
import { IFsm } from "../../src/fsm/i-fsm";
import { LinkedList } from "../../src/util/linked-list";
import { BrowserLocalizationStorage } from "../../src/localization/storage/browser-localization-storage";
import { LocalizationTextMap } from "../../src/localization/i-localization-module";
import { LocalizationModule } from "../../src/localization/localization-module";
import { LanguageType } from "../../src/localization/language-type";
import { JsonLocalizationSource } from "../../src/localization/sources/json-localization-source";
import { RemoteLocalizationSource } from "../../src/localization/sources/remote-localization-source";
import { IMessageHeartbeatHandler } from "../../src/network/interface/handler/i-message-heartbeat-handler";
import { IMessage } from "../../src/network/interface/message/i-message";
import { message } from "../../src/network/decorator/net-decorator";
import { NetChannelState } from "../../src/network/enum/net-channel-state";
import { NetChannelCloseSource } from "../../src/network/enum/net-channel-close-source";
import { NetMessageType } from "../../src/network/enum/net-message-type";
import { NetworkErrorCodeEnum } from "../../src/network/enum/network-error-code-enum";
import { NetChannelBase } from "../../src/network/impl/net-channel-base";
import { NetMessageCMDHandler } from "../../src/network/impl/net-message-cmd-handler";
import { NetMessageHandler } from "../../src/network/impl/net-message-handler";
import { NetworkModule } from "../../src/network/impl/network-module";
import { NetRequestObject } from "../../src/network/impl/net-request-object";
import { NetRpcResponseError } from "../../src/network/impl/net-rpc-response-error";
import { NetResponseObject } from "../../src/network/impl/net-response-object";
import { ProtobufNetworkChannelHelper } from "../../src/network/extensions/protobuf/protobuf-network-channel-helper";
import { ProtobufMessageReceiveHeaderHandler } from "../../src/network/extensions/protobuf/protobuf-message-receive-header-handler";
import { ProtobufMessageSendHandler } from "../../src/network/extensions/protobuf/protobuf-message-send-handler";
import { INetworkReconnectContext } from "../../src/network/interface/i-network-reconnect-context";
import { INetworkReconnectPolicy } from "../../src/network/interface/i-network-reconnect-policy";
import { WebSocketChannel } from "../../src/network/impl/websocket/websocket-channel";
import { NetSendStream } from "../../src/network/stream/net-send-stream";
import { FLObjectBase } from "../../src/object-pool/fl-object-base";
import { FLObjectPoolModule } from "../../src/object-pool/fl-object-pool-module";
import { ProcedureBase } from "../../src/procedure/procedure-base";
import { ProcedureModule } from "../../src/procedure/procedure-module";
import { TaskManager } from "../../src/task/task-module";
import { TaskBase as FrameworkTaskBase } from "../../src/task/task-base";
import { TaskStatus } from "../../src/task/task-status";
import { UIModule } from "../../src/ui/ui-module";
import { OpenUICtrlInfo } from "../../src/ui/open-ui-ctrl-info";
import { UIDuplicateOpenPolicy, UIKind, UILayerName, UINavigationIntent } from "../../src/ui/ui-show-config";
import { calculateVirtualListRange, VirtualListController } from "../../src/ui/virtual-list";
import { FLZip } from "../../src/helper/fl-zip";
import { assetManager, Camera as CocosCamera, Canvas as CocosCanvas, ImageAsset, Layers as CocosLayers, native as CocosNative, Node as CocosNode, SpriteFrame, sys as CocosSys, UITransform as CocosUITransform } from "cc";
import { ColorRect as GodotColorRect, Control as GodotControl, Node as GodotNode, PackedScene, ResourceLoader } from "godot";
import { CocosAssetReleaseBackend } from "../../adapter/cocos/asset/cocos-asset-release-backend";
import { CocosAssetHelper } from "../../adapter/cocos/asset/cocos-asset-helper";
import { CocosAssetScopeComponent } from "../../adapter/cocos/asset/cocos-asset-scope-component";
import { bootstrapCocosFramework, getCocosFrameworkUICamera } from "../../adapter/cocos/bootstrap/cocos-framework-bootstrap";
import {
    closeTopmostResponsiveCocosUI,
    findTopmostResponsiveCocosUI,
    resolveCocosUIClosePolicy
} from "../../adapter/cocos/ui/cocos-ui-close-helper";
import { CocosUIFreezeBackend } from "../../adapter/cocos/ui/cocos-ui-freeze-backend";
import { CocosUICtrlHelper } from "../../adapter/cocos/ui/cocos-ui-ctrl-helper";
import { JsonNetworkCodec as CocosJsonNetworkCodec } from "../../adapter/cocos/network/cocos-network-channel-helper";
import { CocosLocalStorageBackend } from "../../adapter/cocos/storage/cocos-local-storage-backend";
import { UnityAssetReleaseBackend } from "../../adapter/unity/asset/unity-asset-release-backend";
import { UnityAssetHelper } from "../../adapter/unity/asset/unity-asset-helper";
import { bindUnityFrameworkAdapters, bootstrapUnityFramework, UnityFrameworkDriver } from "../../adapter/unity/bootstrap/unity-framework-bootstrap";
import { UnityEntityHelper } from "../../adapter/unity/entity/unity-entity-helper";
import { UnityJsonNetworkCodec } from "../../adapter/unity/network/unity-network-channel-helper";
import { UnityStorageBackend } from "../../adapter/unity/storage/unity-storage-backend";
import { UnityUICtrlHelper } from "../../adapter/unity/ui/unity-ui-ctrl-helper";
import { GodotAssetReleaseBackend } from "../../adapter/godot/asset/godot-asset-release-backend";
import { DefaultGodotAssetAddressResolver, GodotAssetHelper } from "../../adapter/godot/asset/godot-asset-helper";
import { GodotResourceLoaderAssetBridge } from "../../adapter/godot/asset/godot-resource-loader-asset-bridge";
import { bindGodotFrameworkAdapters, bootstrapGodotFramework, GodotFrameworkDriver } from "../../adapter/godot/bootstrap/godot-framework-bootstrap";
import { GodotEntityGroupHelper } from "../../adapter/godot/entity/godot-entity-group-helper";
import { GodotEntityHelper } from "../../adapter/godot/entity/godot-entity-helper";
import { GodotJsonNetworkCodec } from "../../adapter/godot/network/godot-network-channel-helper";
import { createGodotNetworkChannel } from "../../adapter/godot/network/godot-network-bootstrap";
import { GodotNativeNodeHandle, instantiateGodotNativeNode, isGodotNativeNodeHandle } from "../../adapter/godot/runtime/godot-native-node-handle";
import { GodotStorageBackend } from "../../adapter/godot/storage/godot-storage-backend";
import { GodotUICtrlHelper } from "../../adapter/godot/ui/godot-ui-ctrl-helper";
import { GodotUIGroupHelper } from "../../adapter/godot/ui/godot-ui-group-helper";
import { applyGodotMaskVisual, bindGodotMaskClose, ensureGodotMaskNode } from "../../adapter/godot/ui/godot-ui-mask-helper";
import { RuntimeDiagnosticsModule } from "../../src/diagnostics/runtime-diagnostics-module";
import {
    RuntimeProfilerFileDiagnosticBundleSink,
    RuntimeProfilerMemoryDiagnosticBundleSink,
    RuntimeProfilerRemoteQueuedDiagnosticBundleSink,
    registerRuntimeProfilerDefaultDiagnosticBundleSinks
} from "../../src/diagnostics/runtime-profiler-default-sinks";
import { createRuntimeProfilerInspectorView } from "../../src/diagnostics/runtime-profiler-inspector-view";
import { RuntimeProfilerModule } from "../../src/diagnostics/runtime-profiler-module";
import { GuideFlowResult, GuideModule, defineGuideTree } from "../../src/guide";
import { RedDotModule, defineRedDotTree } from "../../src/red-dot";
import { BrowserLocalStorageBackend, MemoryStorageBackend, StorageModule, StorageScopes, StorageScopeType } from "../../src/storage";
import { FLHotUpdateService } from "../../src/hot-update/fl-hot-update-service";
import {
    HotUpdateActiveState,
    HotUpdateBackend,
    HotUpdateCheckRequest,
    HotUpdateCheckResult,
    HotUpdateDownloadRequest,
    HotUpdateDownloadResult,
    HotUpdateProgressReporter,
    HotUpdateVersionInfo,
    HotUpdateVersionStore
} from "../../src/hot-update";
import { applyCocosHotUpdateSearchPaths } from "../../adapter/cocos/hot-update/cocos-hot-update-boot";
import { CocosJsHotUpdateBackend } from "../../adapter/cocos/hot-update/cocos-js-hot-update-backend";
import { CocosNativeHotUpdateBackend } from "../../adapter/cocos/hot-update/cocos-native-hot-update-backend";
import { CocosHotUpdateFileVersionStore } from "../../adapter/cocos/hot-update/cocos-hot-update-version-store";
import { CocosHotUpdateFileUtils } from "../../adapter/cocos/hot-update/cocos-hot-update-types";

type RegressionCase = {
    name: string;
    run: () => Promise<void> | void;
};

type FakeXhrBehavior = {
    headers?: string;
    openError?: Error;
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
    public onprogress: ((event: ProgressEvent) => void) | null = null;
    public ontimeout: (() => void) | null = null;
    public async = true;
    public method = "";
    public response: any = null;
    public responseText = "";
    public responseType: XMLHttpRequestResponseType = "";
    public responseXML: Document | null = null;
    public status = 0;
    public statusText = "";
    public timeout = 0;
    public url = "";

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
        this.method = method;
        this.url = url;
        this.async = async;
        if (this._behavior.openError) {
            throw this._behavior.openError;
        }
    }

    send(body?: any): void {
        void body;
        if (this._behavior.type === "manual") {
            return;
        }

        this.status = this._behavior.status ?? 200;
        this.statusText = this._behavior.statusText ?? "OK";
        this.responseText = this._behavior.responseText ?? "";
        this.response = this._behavior.response
            ?? (this.responseType === "arraybuffer" ? textToArrayBuffer(this.responseText) : this.responseText);
        this._headers = this._behavior.headers ?? "content-type: application/json\n";
        const total = this.response instanceof ArrayBuffer
            ? this.response.byteLength
            : typeof this.responseText === "string"
                ? this.responseText.length
                : 0;
        this.onprogress?.({
            lengthComputable: total > 0,
            loaded: total,
            total
        } as ProgressEvent);
        this.onload?.();
    }

    setRequestHeader(key: string, value: string): void {
        this._requestHeaders[key] = value;
    }
}

function textToArrayBuffer(value: string): ArrayBuffer {
    const bytes = new TextEncoder().encode(value);
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    return copy.buffer;
}

function md5Text(value: string): string {
    return crypto.createHash("md5").update(value).digest("hex");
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

class FakeLateCloseWebSocket {
    static instances: FakeLateCloseWebSocket[] = [];

    public binaryType: BinaryType = "blob";
    public onclose: ((event: CloseEvent) => void) | null = null;
    public onerror: ((event: Event) => void) | null = null;
    public onmessage: ((event: MessageEvent) => void) | null = null;
    public onopen: ((event: Event) => void) | null = null;

    constructor(address: string, protocols?: string | string[]) {
        void address;
        void protocols;
        FakeLateCloseWebSocket.instances.push(this);
    }

    close(): void {
    }

    emitOpen(): void {
        this.onopen?.({} as Event);
    }

    emitLateClose(reason = "late-close"): void {
        this.onclose?.({ reason } as CloseEvent);
    }

    emitLateError(): void {
        this.onerror?.({} as Event);
    }

    send(data: unknown): void {
        void data;
    }
}

class FakeChannelSocket {
    public closeCount = 0;
    public closeError: Error | null = null;
    public isConnected = true;
    public shutDownCount = 0;

    close(): void {
        this.closeCount++;
        this.isConnected = false;
        if (this.closeError) {
            throw this.closeError;
        }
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
    public static override readonly EVENT_ID: Symbol = Symbol("test-event-args");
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
    public static override readonly EVENT_ID: Symbol = Symbol("no-handler-event-args");

    public override get id(): Symbol {
        return NoHandlerEventArgs.EVENT_ID;
    }

    clear(): void {}

    static create(): NoHandlerEventArgs {
        return ReferencePool.acquire(NoHandlerEventArgs);
    }
}

class SingletonA {
    public readonly value: string;

    constructor(value: string) {
        this.value = value;
    }
}

class SingletonB {
    public readonly value: string;

    constructor(value: string) {
        this.value = value;
    }
}

class TestVariable extends Variable<Record<string, unknown>> {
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

class ThrowOnDestroyProcedure extends ProcedureBase {
    public override onDestroy(_fsm: IFsm<ProcedureModule>): void {
        throw new Error("procedure destroy failure");
    }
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
    public enterCount = 0;
    public exitCount = 0;

    public onDestroy(_fsm: IFsm<DummyFsmOwner>): void {}
    public onEnter(_fsm: IFsm<DummyFsmOwner>): void {
        this.enterCount++;
    }
    public onExit(_fsm: IFsm<DummyFsmOwner>, _isShutdown: boolean): void {
        this.exitCount++;
    }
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
    private _task: TaskPoolDummyTask = null!;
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
        this._task = null!;
    }

    public start(task: TaskPoolDummyTask): StartTaskStatus {
        this._task = task;
        return this.startStatus;
    }

    public reset(): void {
        this.resetCount++;
        this._task = null!;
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

class LaunchThrowingInitModule extends FLFrameworkModule {
    public static constructorCount = 0;
    public static initCount = 0;
    public static destroyCount = 0;

    constructor() {
        super();
        LaunchThrowingInitModule.constructorCount++;
    }

    public override init(): void {
        LaunchThrowingInitModule.initCount++;
        throw new Error("launch init failure");
    }

    public override update(_elapseSeconds: number, _realElapseSec: number): void {}

    public override destroy(): void {
        LaunchThrowingInitModule.destroyCount++;
    }
}

class FakeAssetHelper {
    public readonly LoadAssetAgentHelperUpdate = { add(): void {}, remove(): void {} };
    public readonly LoadAssetAgentHelperLoadComplete = { add(): void {}, remove(): void {} };
    public readonly LoadAssetAgentHelperError = { add(): void {}, remove(): void {} };

    private readonly _assetResults = new Map<string, FLAssetHandle<any>>();
    private readonly _prefabResults = new Map<string, FLAssetHandle<any>>();
    private readonly _bundleResults = new Map<string, FLAssetHandle<any>>();

    public setAssetResult(bundleName: string, assetName: string, handle: FLAssetHandle<any>, assetType?: Function | { name?: string }): void {
        this._assetResults.set(this.createAssetKey(bundleName, assetName, assetType), handle);
    }

    public setPrefabResult(bundleName: string, assetName: string, handle: FLAssetHandle<any>): void {
        this._prefabResults.set(`${bundleName}:${assetName}`, handle);
    }

    public setBundleResult(bundleName: string, handle: FLAssetHandle<any>): void {
        this._bundleResults.set(bundleName, handle);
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
    public loadBundle(bundleName: string, loadAssetCallback: (handle: FLAssetHandle) => void): void {
        loadAssetCallback?.((this._bundleResults.get(bundleName) ?? null) as FLAssetHandle);
    }
    public async loadBundleAsync<T>(bundleName: string): Promise<T> {
        return ((this._bundleResults.get(bundleName) ?? null) as FLAssetHandle<T>)?.asset ?? null as T;
    }

    private createAssetKey(bundleName: string, assetName: string, assetType?: Function | { name?: string }): string {
        return `${bundleName}:${assetName}:${assetType?.name ?? ""}`;
    }
}

class TestAssetReleaseBackend implements IAssetReleaseBackend {
    public readonly operations: string[] = [];

    public retainAsset(asset: Object): void {
        this.operations.push(`retainAsset:${this.resolveName(asset)}`);
    }

    public releaseAsset(asset: Object): void {
        this.operations.push(`releaseAsset:${this.resolveName(asset)}`);
    }

    public retainBundle(bundleName: string, bundle: Object): void {
        this.operations.push(`retainBundle:${bundleName}:${this.resolveName(bundle)}`);
    }

    public releaseBundle(bundleName: string, bundle: Object): void {
        this.operations.push(`releaseBundle:${bundleName}:${this.resolveName(bundle)}`);
    }

    private resolveName(target: Object): string {
        return ((target as { id?: string; name?: string }).id ?? (target as { id?: string; name?: string }).name ?? "unknown");
    }
}

class TestAssetScope {
    public readonly id: string;
    public readonly name: string;
    public isDisposed = false;
    public disposeCount = 0;

    constructor(id: string, name: string) {
        this.id = id;
        this.name = name;
    }

    public dispose(): boolean {
        if (this.isDisposed) {
            return false;
        }

        this.isDisposed = true;
        this.disposeCount++;
        return true;
    }
}

class FakeCocosNode {
    public readonly name: string;
    private _component: Record<string, unknown> | null = null;
    private _destroyCallbacks: Array<() => void> = [];

    constructor(name: string) {
        this.name = name;
    }

    public once(_eventName: string, callback: () => void): void {
        this._destroyCallbacks.push(callback);
    }

    public getComponent<T>(): T | null {
        return this._component as T | null;
    }

    public setComponent(component: Record<string, unknown>): void {
        this._component = component;
    }

    public destroy(): void {
        const callbacks = this._destroyCallbacks.slice();
        this._destroyCallbacks.length = 0;
        for (const callback of callbacks) {
            callback();
        }
    }
}

function createShimCanvasRoot(name: string): InstanceType<typeof CocosNode> {
    const root = new CocosNode(name);
    const canvas = root.addComponent(CocosCanvas);
    const transform = root.addComponent(CocosUITransform);
    transform.setContentSize(1280, 720);
    canvas.alignCanvasWithScreen = true;
    return root;
}

class TestNetChannel extends NetChannelBase {
    public markConnected(): void {
        this.setState(NetChannelState.Connected);
        this.active = true;
    }

    public peekPendingRequest(): NetRequestObject | undefined {
        return this._sendMessagePoolQueue.peek();
    }

    public enqueueResponse(
        messageId: number,
        messageData: unknown,
        sequence: number,
        messageType: NetMessageType = NetMessageType.Unknown,
        errorCode = 0
    ): void {
        const response = NetResponseObject.create();
        response.messageId = messageId;
        response.messageData = messageData;
        response.setSequence(sequence);
        response.setRpcCallId(sequence);
        response.setMessageType(messageType);
        response.setErrorCode(errorCode);
        this._executionMessageLinkedList.addLast(response);
    }

    public getPendingRpcCount(): number {
        return (this as any)._waitRequestMap.size;
    }
}

class TrackingReconnectChannel extends TestNetChannel {
    public readonly connectCalls: Array<{ address: string; protocols?: string | string[] }> = [];
    public connectResult = true;
    public connectResolvers: Array<(result: boolean) => void> = [];
    public deferConnect = false;

    override async connect(address: string, protocols?: string | string[]): Promise<boolean> {
        this.connectCalls.push({ address, protocols });
        if (this.deferConnect) {
            const canConnect = await super.connect(address, protocols);
            if (!canConnect) {
                return false;
            }
            this.isConnecting = true;
            return await new Promise<boolean>((resolve) => {
                this.connectResolvers.push((result: boolean) => {
                    this.deferConnect = false;
                    if (result) {
                        this.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
                        this.markConnected();
                    } else {
                        this.setState(NetChannelState.Disconnected);
                        this.isConnecting = false;
                    }
                    resolve(result);
                });
            });
        }
        const canConnect = await super.connect(address, protocols);
        if (!canConnect) {
            return false;
        }

        if (this.connectResult) {
            this.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
            this.markConnected();
            return true;
        }

        this.setState(NetChannelState.Disconnected);
        this.isConnecting = false;
        return false;
    }

    public simulateRemoteClose(): void {
        this.active = false;
        this.isConnecting = false;
        this.socket = null as any;
        this._setLastCloseSource(NetChannelCloseSource.Remote);
        this.setState(NetChannelState.Disconnected);
        this.onNetChannelClosed?.(this);
    }

    public resolveDeferredConnect(result: boolean): void {
        const resolver = this.connectResolvers.shift();
        resolver?.(result);
    }
}

class TestReconnectNetworkModule extends NetworkModule {
    public lastCreatedChannel: TrackingReconnectChannel | null = null;

    protected override createNetChannelInstance(channelId: number, networkChannelHelper: any, rpcTimeout: number): NetChannelBase {
        const channel = new TrackingReconnectChannel(channelId, networkChannelHelper, rpcTimeout);
        this.lastCreatedChannel = channel;
        return channel;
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
    public activeCount = 0;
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
    onActive(userData?: Object): void {
        void userData;
        this.activeCount++;
    }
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

function createProtobufPacket(cmd: number, sequence: number, errorCode: number, body: Uint8Array, isCompressed = false): Uint8Array {
    const headerLength = 1 + 4 + 2 + 4 + 4;
    const packet = new Uint8Array(headerLength + body.length);
    const view = new DataView(packet.buffer);
    view.setUint8(0, isCompressed ? 1 : 0);
    view.setInt32(1, body.length, false);
    view.setInt16(5, cmd, false);
    view.setInt32(7, sequence, false);
    view.setInt32(11, errorCode, false);
    packet.set(body, headerLength);
    return packet;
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

async function testHttpSyncXhrFailureResolvesFailureResult(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    (globalThis as any).XMLHttpRequest = FakeXMLHttpRequest;

    try {
        FakeXMLHttpRequest.behaviors = [{
            openError: new Error("open failed"),
            type: "manual"
        }];
        const httpModule = new HttpModule();
        const result = await httpModule.getResult("/sync-failure", "json");
        try {
            assert.equal(result.status, HttpCodeEnum.ResopnseError);
            assert.match(result.statusText, /open failed/);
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
    const eventSequence: string[] = [];

    const activeChannel = new WebSocketChannel(1, createMockNetChannelHelper(), 1000);
    activeChannel.onNetChannelClosed = () => {
        eventSequence.push("active:closed");
        closeReasons.push("active");
    };
    activeChannel.onNetChannelError = (_channel, errorCode) => {
        eventSequence.push("active:error");
        errors.push(errorCode);
    };
    activeChannel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    activeChannel.active = true;
    (activeChannel as any)._onClose({ reason: "server-close" });

    const connectingChannel = new WebSocketChannel(2, createMockNetChannelHelper(), 1000);
    connectingChannel.onNetChannelClosed = () => {
        eventSequence.push("connecting:closed");
        closeReasons.push("connecting");
    };
    connectingChannel.onNetChannelError = (_channel, errorCode) => {
        eventSequence.push("connecting:error");
        errors.push(errorCode);
    };
    connectingChannel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: false, shutDown(): void {} } as any;
    connectingChannel.isConnecting = true;
    (connectingChannel as any)._onClose({ reason: "connect-close" });

    assert.deepEqual(errors, [NetworkErrorCodeEnum.ChannelClosed, NetworkErrorCodeEnum.ConnectClosed]);
    assert.deepEqual(closeReasons, ["active", "connecting"]);
    assert.deepEqual(eventSequence, [
        "active:error",
        "active:closed",
        "connecting:error",
        "connecting:closed"
    ]);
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
    assert.throws(() => {
        networkModule.getNetChannel(999);
    }, /does not exist/);

    const channel = networkModule.createNetChannel(11, createMockNetChannelHelper(), 100) as any;
    assert.equal(networkModule.getNetChannel(11), channel);
    assert.equal(networkModule.getNetChannelState(11), NetChannelState.Disconnected);

    channel.setState(NetChannelState.Connecting);
    assert.equal(networkModule.getNetChannelState(11), NetChannelState.Connecting);
    assert.deepEqual(networkModule.getNetChannelsByState(NetChannelState.Connecting), [channel]);

    networkModule.destroyNetChannel(11);
    assert.equal(networkModule.getNetChannelState(11), null);
}

async function testNetworkModuleReconnectPolicyReconnectsRemoteClose(): Promise<void> {
    const networkModule = new TestReconnectNetworkModule();
    const contexts: INetworkReconnectContext[] = [];
    const policy: INetworkReconnectPolicy = {
        getReconnectDelaySeconds(context: INetworkReconnectContext): number {
            return context.attempt === 1 ? 0 : 999;
        },
        shouldReconnect(context: INetworkReconnectContext): boolean {
            contexts.push({ ...context });
            return context.attempt === 1;
        }
    };

    networkModule.reconnectPolicy = policy;
    const channel = networkModule.createNetChannel(61, createMockNetChannelHelper(), 100) as TrackingReconnectChannel;

    await channel.connect("ws://reconnect-host", ["proto-a"]);
    assert.equal(channel.lastConnectAddress, "ws://reconnect-host");
    assert.deepEqual(channel.lastConnectProtocols, ["proto-a"]);

    channel.simulateRemoteClose();
    networkModule.update(0, 0);
    await Promise.resolve();

    assert.equal(contexts.length, 1);
    assert.equal(contexts[0].channelId, 61);
    assert.equal(contexts[0].attempt, 1);
    assert.equal(contexts[0].closeSource, NetChannelCloseSource.Remote);
    assert.equal(contexts[0].address, "ws://reconnect-host");
    assert.deepEqual(contexts[0].protocols, ["proto-a"]);
    assert.equal(channel.connectCalls.length, 2);
    assert.equal(channel.connectCalls[1].address, "ws://reconnect-host");
    assert.deepEqual(channel.connectCalls[1].protocols, ["proto-a"]);

    networkModule.destroy();
}

async function testNetworkModuleReconnectPolicySkipsManualClose(): Promise<void> {
    const networkModule = new TestReconnectNetworkModule();
    let shouldReconnectCalled = false;
    networkModule.reconnectPolicy = {
        getReconnectDelaySeconds(): number {
            return 0;
        },
        shouldReconnect(): boolean {
            shouldReconnectCalled = true;
            return true;
        }
    };

    const channel = networkModule.createNetChannel(62, createMockNetChannelHelper(), 100) as TrackingReconnectChannel;
    await channel.connect("ws://manual-close");
    channel.close();

    networkModule.update(0, 1);
    await Promise.resolve();

    assert.equal(channel.lastCloseSource, NetChannelCloseSource.Manual);
    assert.equal(shouldReconnectCalled, false);
    assert.equal(channel.connectCalls.length, 1);

    networkModule.destroy();
}

async function testNetworkModuleCancelReconnectStopsQueuedRetry(): Promise<void> {
    const networkModule = new TestReconnectNetworkModule();
    networkModule.reconnectPolicy = {
        getReconnectDelaySeconds(): number {
            return 10;
        },
        shouldReconnect(): boolean {
            return true;
        }
    };

    const channel = networkModule.createNetChannel(63, createMockNetChannelHelper(), 100) as TrackingReconnectChannel;
    await channel.connect("ws://cancel-reconnect");

    channel.simulateRemoteClose();
    assert.equal(networkModule.cancelReconnect(63), true);

    networkModule.update(0, 20);
    await Promise.resolve();

    assert.equal(channel.connectCalls.length, 1);
    assert.equal(networkModule.cancelReconnect(63), false);

    networkModule.destroy();
}

async function testNetworkModuleCancelReconnectStopsInFlightReconnect(): Promise<void> {
    const networkModule = new TestReconnectNetworkModule();
    networkModule.reconnectPolicy = {
        getReconnectDelaySeconds(): number {
            return 0;
        },
        shouldReconnect(): boolean {
            return true;
        }
    };

    const channel = networkModule.createNetChannel(64, createMockNetChannelHelper(), 100) as TrackingReconnectChannel;
    await channel.connect("ws://cancel-inflight");
    channel.deferConnect = true;

    channel.simulateRemoteClose();
    networkModule.update(0, 0);
    await Promise.resolve();
    assert.equal(channel.connectCalls.length, 2);
    assert.equal(channel.isConnecting, true);

    assert.equal(networkModule.cancelReconnect(64), true);
    channel.resolveDeferredConnect(true);
    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.equal(channel.state, NetChannelState.Disconnected);
    assert.equal(channel.lastCloseSource, NetChannelCloseSource.Manual);

    networkModule.destroy();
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

async function testSendUsesNotifyMetadata(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(41, createMockNetChannelHelper(), 20);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    channel.send(new RegisteredDummyMessage());

    const request = channel.peekPendingRequest()!;
    assert.ok(request);
    assert.equal(request.getMessageType(), NetMessageType.Notify);
    assert.equal(request.getSequence(), 0);
    assert.equal(request.getRpcCallId(), 0);

    channel.close();
}

async function testSendAsyncUsesRequestMetadata(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(42, createMockNetChannelHelper(), 20);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    const pending = channel.sendAsync(new RegisteredDummyMessage(), 50);
    const request = channel.peekPendingRequest()!;
    assert.ok(request);
    assert.equal(request.getMessageType(), NetMessageType.Request);
    assert.ok(request.getSequence() > 0);

    channel.enqueueResponse(9001, { ok: true }, request.getSequence(), NetMessageType.Response);
    channel.update(0, 0);

    await assert.doesNotReject(async () => {
        await pending;
    });

    channel.close();
}

async function testCancelableRpcCanBeCancelledExplicitly(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(43, createMockNetChannelHelper(), 50);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    const request = channel.sendCancelableAsync<RegisteredDummyMessage, any>(new RegisteredDummyMessage(), 50);
    assert.ok(request.sequence > 0);
    assert.equal(channel.getPendingRpcCount(), 1);

    const cancelResult = request.cancel();
    assert.equal(cancelResult, true);

    await assert.rejects(async () => {
        await request.task;
    }, /RPC request cancelled/);

    assert.equal(request.isCancelled, true);
    assert.equal(request.isCompleted, true);
    assert.equal(channel.getPendingRpcCount(), 0);

    channel.close();
}

async function testRpcTimeoutCleansPendingRequest(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(44, createMockNetChannelHelper(), 5);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    const request = channel.sendCancelableAsync<RegisteredDummyMessage, any>(new RegisteredDummyMessage(), 5);
    assert.equal(channel.getPendingRpcCount(), 1);

    await assert.rejects(async () => {
        await request.task;
    }, /Async task timeout/);

    await Promise.resolve();
    assert.equal(channel.getPendingRpcCount(), 0);

    channel.close();
}

async function testRpcSerializeThrowRejectsPendingRequest(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(45, {
        ...createMockNetChannelHelper(),
        serializeMessage(): boolean {
            throw new Error("serialize exploded");
        }
    }, 0);
    const errors: NetworkErrorCodeEnum[] = [];
    channel.onNetChannelError = (_channel, errorCode) => {
        errors.push(errorCode);
    };
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    const request = channel.sendCancelableAsync<RegisteredDummyMessage, any>(new RegisteredDummyMessage(), 0);
    assert.equal(channel.getPendingRpcCount(), 1);

    channel.update(0, 0);

    await assert.rejects(async () => {
        await request.task;
    }, /serialize exploded/);
    assert.equal(channel.getPendingRpcCount(), 0);
    assert.deepEqual(errors, [NetworkErrorCodeEnum.SerializeError]);

    channel.close();
}

async function testRpcSerializeFalseRejectsPendingRequest(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(46, {
        ...createMockNetChannelHelper(),
        serializeMessage(): boolean {
            return false;
        }
    }, 0);
    const errors: NetworkErrorCodeEnum[] = [];
    channel.onNetChannelError = (_channel, errorCode) => {
        errors.push(errorCode);
    };
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    const request = channel.sendCancelableAsync<RegisteredDummyMessage, any>(new RegisteredDummyMessage(), 0);
    assert.equal(channel.getPendingRpcCount(), 1);

    channel.update(0, 0);

    await assert.rejects(async () => {
        await request.task;
    }, /Serialized message failure/);
    assert.equal(channel.getPendingRpcCount(), 0);
    assert.deepEqual(errors, [NetworkErrorCodeEnum.SerializeError]);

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

async function testExplicitResponseResolvesPendingRpc(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(51, createMockNetChannelHelper(), 100);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    const pending = channel.sendAsync<RegisteredDummyMessage, any>(new RegisteredDummyMessage(), 100);
    const request = channel.peekPendingRequest()!;
    assert.ok(request);
    const sequence = request.getSequence();

    channel.update(0, 0);
    channel.enqueueResponse(9001, { ok: true }, sequence, NetMessageType.Response);
    channel.update(0, 0);

    const result = await pending;
    assert.deepEqual(result, { ok: true });

    channel.close();
}

async function testLegacyRpcCallIdResponseStillResolvesPendingRpc(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(52, createMockNetChannelHelper(), 100);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    const pending = channel.sendAsync<RegisteredDummyMessage, any>(new RegisteredDummyMessage(), 100);
    const request = channel.peekPendingRequest()!;
    assert.ok(request);
    const sequence = request.getSequence();

    channel.update(0, 0);
    channel.enqueueResponse(9001, { legacy: true }, sequence, NetMessageType.Unknown);
    channel.update(0, 0);

    const result = await pending;
    assert.deepEqual(result, { legacy: true });

    channel.close();
}

async function testPushMessageDoesNotResolvePendingRpc(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(53, createMockNetChannelHelper(), 100);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    let resolved = false;
    const pending = channel.sendAsync<RegisteredDummyMessage, any>(new RegisteredDummyMessage(), 100);
    pending.then(() => {
        resolved = true;
    }).catch(() => {
    });

    const request = channel.peekPendingRequest()!;
    assert.ok(request);
    const sequence = request.getSequence();

    channel.update(0, 0);
    channel.enqueueResponse(9001, { pushed: true }, sequence, NetMessageType.Push);
    channel.update(0, 0);
    await Promise.resolve();

    assert.equal(resolved, false);

    channel.close();

    await assert.rejects(async () => {
        await pending;
    }, /Network channel closed/);
}

async function testLateRpcResponseWithoutPendingRequestIsIgnored(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(5301, createMockNetChannelHelper(), 100);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    const businessMessages: unknown[] = [];
    const lateResponseHandler = {
        onMessage(payload: unknown): void {
            businessMessages.push(payload);
        }
    };
    NetMessageHandler.addMessageHandler(9901, lateResponseHandler, lateResponseHandler.onMessage);

    const pending = channel.sendAsync<RegisteredDummyMessage, any>(new RegisteredDummyMessage(), 100);
    const request = channel.peekPendingRequest()!;
    assert.ok(request);
    const sequence = request.getSequence();

    channel.update(0, 0);
    channel.enqueueResponse(9001, { ok: true }, sequence, NetMessageType.Response);
    channel.update(0, 0);

    const result = await pending;
    assert.deepEqual(result, { ok: true });
    assert.equal(channel.getPendingRpcCount(), 0);

    channel.enqueueResponse(9901, { stale: true }, sequence, NetMessageType.Response);
    channel.update(0, 0);

    assert.equal(channel.getPendingRpcCount(), 0);
    assert.deepEqual(businessMessages, []);

    channel.close();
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

async function testCloseCleansUpWhenSocketCloseThrows(): Promise<void> {
    const closedStates: NetChannelState[] = [];
    const channel = new WebSocketChannel(81, createMockNetChannelHelper(), 100);
    const socket = new FakeChannelSocket();
    socket.closeError = new Error("close failed");

    channel.onNetChannelClosed = () => {
        closedStates.push(channel.state);
    };
    channel.socket = socket as any;
    channel.active = true;
    (channel as any).setState(NetChannelState.Connected);

    assert.doesNotThrow(() => channel.close());
    assert.deepEqual(closedStates, [NetChannelState.Disconnected]);
    assert.equal(socket.shutDownCount, 1);
    assert.equal(socket.closeCount, 1);
    assert.equal(channel.socket, null);
    assert.equal(channel.state, NetChannelState.Disconnected);
}

async function testManualCloseIgnoresLateSocketCloseEvent(): Promise<void> {
    const previousWebSocket = globalThis.WebSocket;
    (globalThis as any).WebSocket = FakeLateCloseWebSocket;
    FakeLateCloseWebSocket.instances = [];

    try {
        const errors: NetworkErrorCodeEnum[] = [];
        let closeCount = 0;
        const channel = new WebSocketChannel(80, createMockNetChannelHelper(), 100);
        const connectTask = channel.connect("ws://late-close");
        await Promise.resolve();

        FakeLateCloseWebSocket.instances[0].emitOpen();
        assert.equal(await connectTask, true);

        channel.onNetChannelClosed = () => {
            closeCount++;
        };
        channel.onNetChannelError = (_channel, errorCode) => {
            errors.push(errorCode);
        };

        channel.close();
        FakeLateCloseWebSocket.instances[0].emitLateClose();

        assert.equal(closeCount, 1);
        assert.deepEqual(errors, []);
        assert.equal(channel.state, NetChannelState.Disconnected);
        assert.equal(channel.lastCloseSource, NetChannelCloseSource.Manual);
    } finally {
        (globalThis as any).WebSocket = previousWebSocket;
    }
}

class ModalTrackingUICtrl {
    private _depthInGroup = 0;
    private _uiGroup: unknown = null;
    private readonly _uiHandler: Object;
    private _uiId = 0;
    private _uiCtrlAssetName = "";
    private _pauseCovered = false;

    public pauseCount = 0;
    public resumeCount = 0;
    public coverCount = 0;
    public uncoverCount = 0;
    public coveredByModalCount = 0;
    public uncoveredByModalCount = 0;
    public suspendHeavyEffectsCount = 0;
    public resumeHeavyEffectsCount = 0;
    public freezeStartCount = 0;
    public freezeEndCount = 0;
    public readonly lifecycleEvents: string[] = [];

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
        return this._pauseCovered;
    }

    onInit(UIID: number, uiCtrlAssetName: string, uiGroup: unknown, pauseCoveredUIForm: boolean): void {
        this._uiId = UIID;
        this._uiCtrlAssetName = uiCtrlAssetName;
        this._uiGroup = uiGroup;
        this._pauseCovered = pauseCoveredUIForm;
    }

    onShow(): void {}
    onRecycle(): void {}
    onClose(): void {}

    onPause(): void {
        this.pauseCount++;
    }

    onResume(): void {
        this.resumeCount++;
    }

    onCover(): void {
        this.coverCount++;
    }

    onUncover(): void {
        this.uncoverCount++;
    }

    onActive(userData?: Object): void {
        void userData;
    }

    onUpdate(elapseSeconds: number, realElapseSec: number): void {
        void elapseSeconds;
        void realElapseSec;
    }

    onDepthChanged(uiGroupDepth: number, depthInGroup: number): void {
        void uiGroupDepth;
        this._depthInGroup = depthInGroup;
    }

    onCoveredByModal(): void {
        this.lifecycleEvents.push("coveredByModal");
        this.coveredByModalCount++;
    }

    onUncoveredByModal(): void {
        this.lifecycleEvents.push("uncoveredByModal");
        this.uncoveredByModalCount++;
    }

    onSuspendHeavyEffects(): void {
        this.lifecycleEvents.push("suspendHeavyEffects");
        this.suspendHeavyEffectsCount++;
    }

    onResumeHeavyEffects(): void {
        this.lifecycleEvents.push("resumeHeavyEffects");
        this.resumeHeavyEffectsCount++;
    }

    onFreezeStart(): void {
        this.lifecycleEvents.push("freezeStart");
        this.freezeStartCount++;
    }

    onFreezeEnd(): void {
        this.lifecycleEvents.push("freezeEnd");
        this.freezeEndCount++;
    }
}

async function testManualCloseIgnoresLateSocketErrorEvent(): Promise<void> {
    const previousWebSocket = globalThis.WebSocket;
    (globalThis as any).WebSocket = FakeLateCloseWebSocket;
    FakeLateCloseWebSocket.instances = [];

    try {
        const errors: NetworkErrorCodeEnum[] = [];
        let closeCount = 0;
        const channel = new WebSocketChannel(81, createMockNetChannelHelper(), 100);
        const connectTask = channel.connect("ws://late-error");
        await Promise.resolve();

        FakeLateCloseWebSocket.instances[0].emitOpen();
        assert.equal(await connectTask, true);

        channel.onNetChannelClosed = () => {
            closeCount++;
        };
        channel.onNetChannelError = (_channel, errorCode) => {
            errors.push(errorCode);
        };

        channel.close();
        FakeLateCloseWebSocket.instances[0].emitLateError();

        assert.equal(closeCount, 1);
        assert.deepEqual(errors, []);
        assert.equal(channel.state, NetChannelState.Disconnected);
        assert.equal(channel.lastCloseSource, NetChannelCloseSource.Manual);
    } finally {
        (globalThis as any).WebSocket = previousWebSocket;
    }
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

async function testRpcHeaderErrorRejectsPendingRpc(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(54, createMockNetChannelHelper(), 100);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    const pending = channel.sendAsync<RegisteredDummyMessage, any>(new RegisteredDummyMessage(), 100);
    const request = channel.peekPendingRequest()!;
    assert.ok(request);
    const sequence = request.getSequence();

    channel.update(0, 0);
    channel.enqueueResponse(9001, null, sequence, NetMessageType.Response, 404);
    channel.update(0, 0);

    await assert.rejects(async () => {
        await pending;
    }, (error: unknown) => {
        assert.ok(error instanceof NetRpcResponseError);
        const rpcError = error as NetRpcResponseError;
        assert.equal(rpcError.errorCode, 404);
        assert.equal(rpcError.sequence, sequence);
        assert.equal(rpcError.messageId, 9001);
        assert.equal(rpcError.errorMessage, null);
        assert.equal(rpcError.response, null);
        assert.match((error as Error).message, /RPC response error, code: 404/);
        return true;
    });

    channel.close();
}

async function testRpcBodyErrorRejectsPendingRpc(): Promise<void> {
    ensureRegisteredDummyMessage();
    const channel = new TestNetChannel(55, createMockNetChannelHelper(), 100);
    channel.socket = { close(): void {}, initBinaryType(): void {}, isConnected: true, shutDown(): void {} } as any;
    channel.markConnected();

    const pending = channel.sendAsync<RegisteredDummyMessage, { ok?: boolean; errorCode: number; errorMessage?: string }>(new RegisteredDummyMessage(), 100);
    const request = channel.peekPendingRequest()!;
    assert.ok(request);
    const sequence = request.getSequence();
    const responseBody = {
        errorCode: 7001,
        errorMessage: "actor already exists"
    };

    channel.update(0, 0);
    channel.enqueueResponse(9002, responseBody, sequence, NetMessageType.Response, 0);
    channel.update(0, 0);

    await assert.rejects(async () => {
        await pending;
    }, (error: unknown) => {
        assert.ok(error instanceof NetRpcResponseError);
        const rpcError = error as NetRpcResponseError;
        assert.equal(rpcError.errorCode, 7001);
        assert.equal(rpcError.sequence, sequence);
        assert.equal(rpcError.messageId, 9002);
        assert.equal(rpcError.errorMessage, "actor already exists");
        assert.deepEqual(rpcError.response, responseBody);
        assert.match((error as Error).message, /actor already exists/);
        return true;
    });

    channel.close();
}

async function testWebSocketChannelClosedSendReleasesRequestOnce(): Promise<void> {
    ReferencePool.clearAll();
    ensureRegisteredDummyMessage();

    const errors: NetworkErrorCodeEnum[] = [];
    const channel = new WebSocketChannel(92, createMockNetChannelHelper(), 100);
    const socket = {
        close(): void {},
        initBinaryType(): void {},
        isConnected: true,
        send(_data: unknown): void {},
        shutDown(): void {}
    };

    channel.onNetChannelError = (_channel, errorCode) => {
        errors.push(errorCode);
    };
    channel.socket = socket as any;
    channel.active = true;
    (channel as any).setState(NetChannelState.Connected);

    channel.send(new RegisteredDummyMessage());
    socket.isConnected = false;
    channel.update(0, 0);

    const requestInfo = ReferencePool.getAllReferencePoolInfos().find(info => info.referenceType === NetRequestObject);
    assert.equal(requestInfo?.usingReferenceCount ?? 0, 0);
    assert.equal(requestInfo?.releaseReferenceCount ?? 0, 1);
    assert.deepEqual(errors, [NetworkErrorCodeEnum.SendError]);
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
                errorMessage: null,
                handler(): boolean {
                    return true;
                },
                id: 7001,
                isCompressed: false,
                messageType: NetMessageType.Unknown,
                msgHeaderLength: 0,
                msgLength: 1,
                sequence: 0,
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
    ReferencePool.clearAll();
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
        getUICtrlShowConfig(): { bundleName: string; prefabPath: string; uiKind: UIKind.Page } {
            return { bundleName: "bundle", prefabPath: "ui/test", uiKind: UIKind.Page };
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
    const info = ReferencePool.getAllReferencePoolInfos().find(item => item.referenceType === OpenUICtrlInfo);
    assert.equal(info?.usingReferenceCount ?? 0, 0);
}

async function testUiAsyncLoadRejectClearsLoadingState(): Promise<void> {
    ReferencePool.clearAll();
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const asset = { name: "ui-asset" };
    const createdInstance = { name: "ui-instance" };
    let shouldReject = true;

    const assetModule = {
        async loadPrefabAsync(): Promise<any> {
            if (shouldReject) {
                throw new Error("bridge load failure");
            }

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
        createUICtrl(instance: Object): CountingUICtrl {
            return new CountingUICtrl(instance);
        },
        getUICtrlShowConfig(): { bundleName: string; prefabPath: string; uiKind: UIKind.Page } {
            return { bundleName: "bundle", prefabPath: "ui/retry", uiKind: UIKind.Page };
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

    await assert.rejects(async () => {
        await uiModule.openUICtrlAsync(1002, "default");
    }, /bridge load failure|Load UI ctrl failure|Load UI form failure/);

    assert.equal(uiModule.isLoadingUICtrl(1002), false);
    shouldReject = false;

    const uiCtrl = await uiModule.openUICtrlAsync(1002, "default");
    assert.equal(uiCtrl.UIID, 1002);
    assert.equal(uiModule.hasUICtrl(1002), true);
    assert.equal(uiModule.isLoadingUICtrl(1002), false);
}

async function testUiCallbackLoadThrowClearsLoadingState(): Promise<void> {
    ReferencePool.clearAll();
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const asset = { name: "ui-callback-asset" };
    const createdInstance = { name: "ui-callback-instance" };
    let shouldThrow = true;

    const assetModule = {
        loadPrefab(_bundleName: string | null, _assetName: string, callback: (handle: any) => void): void {
            if (shouldThrow) {
                throw new Error("callback bridge load failure");
            }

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
        createUICtrl(instance: Object): CountingUICtrl {
            return new CountingUICtrl(instance);
        },
        getUICtrlShowConfig(): { bundleName: string; prefabPath: string; uiKind: UIKind.Page } {
            return { bundleName: "bundle", prefabPath: "ui/callback-retry", uiKind: UIKind.Page };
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

    assert.throws(() => {
        uiModule.openUICtrl(1003, "default");
    }, /callback bridge load failure|Load UI form failure/);

    assert.equal(uiModule.isLoadingUICtrl(1003), false);
    shouldThrow = false;

    uiModule.openUICtrl(1003, "default");
    assert.equal(uiModule.hasUICtrl(1003), true);
    assert.equal(uiModule.isLoadingUICtrl(1003), false);
}

async function testEntityRollbackOnShowFailure(): Promise<void> {
    ReferencePool.clearAll();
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
    assert.throws(() => {
        entityModule.showEntity(2001, "monster", "default");
    }, /Entity show failure/);

    const entityGroup = entityModule.getEntityGroup("default") as any;
    assert.equal(entityModule.hasEntity(2001), false);
    assert.equal(entityGroup.entityCount, 0);
    assert.equal(entityGroup._instancePool.count, 0);
    assert.equal(released.length, 1);
    assert.equal(released[0].asset, asset);
    assert.equal(released[0].instance, createdInstance);
    const info = ReferencePool.getAllReferencePoolInfos().find(item => item.referenceType === ShowEntityInfo);
    assert.equal(info?.usingReferenceCount ?? 0, 0);
}

async function testEntityLoadThrowClearsLoadingState(): Promise<void> {
    ReferencePool.clearAll();
    const objectPoolModule = new FLObjectPoolModule();
    const entityModule = new EntityModule();
    const asset = { name: "entity-callback-asset" };
    const createdInstance = { name: "entity-callback-instance" };
    let shouldThrow = true;

    const assetModule = {
        loadPrefab(_bundleName: string | null, _assetName: string, callback: (handle: any) => void): void {
            if (shouldThrow) {
                throw new Error("entity bridge load failure");
            }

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
        createEntity(instance: Object): CountingEntity {
            return new CountingEntity(instance);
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

    assert.throws(() => {
        entityModule.showEntity(2002, "monster-retry", "default");
    }, /entity bridge load failure|Load entity failure/);

    assert.equal(entityModule.isLoadingEntity(2002), false);
    shouldThrow = false;

    entityModule.showEntity(2002, "monster-retry", "default");
    assert.equal(entityModule.hasEntity(2002), true);
    assert.equal(entityModule.isLoadingEntity(2002), false);
}

async function testEntityShowAsyncResolvesAfterLoad(): Promise<void> {
    ReferencePool.clearAll();
    const objectPoolModule = new FLObjectPoolModule();
    const entityModule = new EntityModule();
    const asset = { name: "entity-async-asset" };
    const createdInstance = { name: "entity-async-instance" };
    let loadCallback: ((handle: any) => void) | null = null;

    const assetModule = {
        loadPrefab(_bundleName: string | null, _assetName: string, callback: (handle: any) => void): void {
            loadCallback = callback;
        }
    };

    const entityHelper = {
        createEntity(instance: Object): CountingEntity {
            return new CountingEntity(instance);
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

    const showTask = entityModule.showEntityAsync(2003, "monster-async", "default");
    assert.equal(entityModule.isLoadingEntity(2003), true);
    assert.ok(loadCallback);

    (loadCallback as ((handle: any) => void) | null)!({
        asset,
        duration: 7,
        error: null,
        isSucceed: true,
        status: FLLoadAssetStatus.Success
    });

    const entity = await showTask;
    assert.equal(entity.id, 2003);
    assert.equal(entityModule.getEntity(2003), entity);
}

async function testEntityShowAsyncRejectsWhenLoadingCancelled(): Promise<void> {
    ReferencePool.clearAll();
    const objectPoolModule = new FLObjectPoolModule();
    const entityModule = new EntityModule();

    const assetModule = {
        loadPrefab(_bundleName: string | null, _assetName: string, _callback: (handle: any) => void): void {
        }
    };

    const entityHelper = {
        createEntity(instance: Object): CountingEntity {
            return new CountingEntity(instance);
        },
        instantiateEntity(): Object {
            return {};
        },
        releaseEntity(): void {}
    };

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule as any);
    entityModule.setEntityHelper(entityHelper as any);
    entityModule.addEntityGroup("default", 0, 16, Number.MAX_SAFE_INTEGER, 0, {} as any);

    const showTask = entityModule.showEntityAsync(2004, "monster-cancel", "default");
    entityModule.hideEntity(2004);

    await assert.rejects(async () => {
        await showTask;
    }, /show was cancelled/);
    assert.equal(entityModule.isLoadingEntity(2004), false);
}

async function testUiCreateContextIncludesShowConfig(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const capturedContexts: Array<{
        UIID: number;
        uiCtrlAssetName: string;
        bundleName: string;
        prefabPath: string;
        uiKind?: UIKind;
        layer?: UILayerName;
    }> = [];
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
                    prefabPath: context.prefabPath,
                    uiKind: context.uiKind,
                    layer: context.layer
                });
            }
            return new CountingUICtrl(instance);
        },
        getUICtrlShowConfig(UIID: number): { bundleName: string; prefabPath: string; uiKind: UIKind.Page; layer: UILayerName.Page } {
            return { bundleName: "ui-bundle", prefabPath: `panel/ui-${UIID}`, uiKind: UIKind.Page, layer: UILayerName.Page };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("Page", { setDepth(): void {} } as any);

    uiModule.openUICtrl(3401, { userData });

    assert.equal(capturedContexts.length, 1);
    assert.deepEqual(capturedContexts[0], {
        UIID: 3401,
        uiCtrlAssetName: "ui-bundle_panel/ui-3401",
        bundleName: "ui-bundle",
        prefabPath: "panel/ui-3401",
        uiKind: UIKind.Page,
        layer: UILayerName.Page
    });
    assert.equal(uiModule.hasUICtrl(3401), true);

    uiModule.closeUICtrl(3401);
    uiModule.update(0, 0);
}

async function testUiOpenOptionsInferUiGroupFromUiKindAndPauseDefault(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    let capturedGroupName = "";
    let capturedPauseCovered = false;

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
        createUICtrl(instance: Object): any {
            return {
                _depthInGroup: 0,
                _uiGroup: null,
                _uiHandler: instance,
                _uiId: 0,
                _uiCtrlAssetName: "",
                _pauseCovered: false,
                get UIID(): number { return this._uiId; },
                get uiCtrlAssetName(): string { return this._uiCtrlAssetName; },
                get uiHandler(): Object { return this._uiHandler; },
                get uiGroup(): unknown { return this._uiGroup; },
                get depthInGroup(): number { return this._depthInGroup; },
                get pauseCoverdUICtrl(): boolean { return this._pauseCovered; },
                onInit(UIID: number, uiCtrlAssetName: string, uiGroup: unknown, pauseCoveredUIForm: boolean): void {
                    this._uiId = UIID;
                    this._uiCtrlAssetName = uiCtrlAssetName;
                    this._uiGroup = uiGroup;
                    this._pauseCovered = pauseCoveredUIForm;
                    capturedGroupName = (uiGroup as { name: string }).name;
                    capturedPauseCovered = pauseCoveredUIForm;
                },
                onShow(): void {},
                onRecycle(): void {},
                onClose(): void {},
                onPause(): void {},
                onResume(): void {},
                onCover(): void {},
                onUncover(): void {},
                onActive(userData?: Object): void { void userData; },
                onUpdate(elapseSeconds: number, realElapseSec: number): void { void elapseSeconds; void realElapseSec; },
                onDepthChanged(uiGroupDepth: number, depthInGroup: number): void {
                    void uiGroupDepth;
                    this._depthInGroup = depthInGroup;
                }
            };
        },
        getUICtrlShowConfig(): { bundleName: string; prefabPath: string; uiKind: UIKind.Popup; pauseCovered: true } {
            return {
                bundleName: "ui-bundle",
                prefabPath: "panel/popup-default",
                uiKind: UIKind.Popup,
                pauseCovered: true
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("Popup", { setDepth(): void {} } as any);

    uiModule.openUICtrl(3402);

    assert.equal(capturedGroupName, "Popup");
    assert.equal(capturedPauseCovered, true);
    assert.equal(uiModule.hasUICtrl(3402), true);

    uiModule.closeUICtrl(3402);
    uiModule.update(0, 0);
}

async function testUiOpenOptionsMergeRuntimePoliciesIntoCreateContext(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    let capturedContext: any = null;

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
        createUICtrl(instance: Object, _uiGroup: unknown, _userData: Object, context?: any): ModalTrackingUICtrl {
            capturedContext = context ? JSON.parse(JSON.stringify(context)) : null;
            return new ModalTrackingUICtrl(instance);
        },
        getUICtrlShowConfig(): any {
            return {
                bundleName: "ui-bundle",
                prefabPath: "panel/popup-override",
                uiKind: UIKind.Popup,
                maskPolicy: {
                    opacity: 160
                },
                modalPolicy: {
                    enabled: true,
                    affectLayers: [UILayerName.Page, UILayerName.HUD],
                    pauseBelow: true,
                    suspendHeavyEffectsBelow: true
                },
                closePolicy: {
                    closeOnMaskTap: false
                }
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("Overlay", { setDepth(): void {} } as any);

    uiModule.openUICtrl(3403, {
        targetLayer: UILayerName.Overlay,
        maskPolicyOverride: {
            color: "#112233",
            opacity: 99
        },
        modalPolicyOverride: {
            affectLayers: [UILayerName.Page],
            pauseBelow: false
        },
        closePolicyOverride: {
            closeOnMaskTap: true
        }
    });

    const ctrl = uiModule.getUICtrl(3403) as ModalTrackingUICtrl;
    assert.ok(capturedContext);
    assert.equal(capturedContext.layer, UILayerName.Overlay);
    assert.equal(capturedContext.uiKind, UIKind.Popup);
    assert.equal(capturedContext.maskPolicy.enabled, true);
    assert.equal(capturedContext.maskPolicy.opacity, 99);
    assert.equal(capturedContext.maskPolicy.color, "#112233");
    assert.equal(capturedContext.modalPolicy.enabled, true);
    assert.deepEqual(capturedContext.modalPolicy.affectLayers, [UILayerName.Page]);
    assert.equal(capturedContext.modalPolicy.pauseBelow, false);
    assert.equal(capturedContext.closePolicy.closeOnMaskTap, true);
    assert.equal(ctrl.pauseCoverdUICtrl, false);

    uiModule.closeUICtrl(3403);
    uiModule.update(0, 0);
}

async function testUiOpenAppliesDefaultOverlayAndToastRuntimePolicies(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const capturedContexts = new Map<number, any>();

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
        createUICtrl(instance: Object, _uiGroup: unknown, _userData: Object, context?: any): ModalTrackingUICtrl {
            if (context) {
                capturedContexts.set(context.UIID, JSON.parse(JSON.stringify(context)));
            }
            return new ModalTrackingUICtrl(instance);
        },
        getUICtrlShowConfig(uiid: number): any {
            if (uiid === 3404) {
                return {
                    bundleName: "ui-bundle",
                    prefabPath: "panel/overlay-defaults",
                    uiKind: UIKind.Overlay
                };
            }

            return {
                bundleName: "ui-bundle",
                prefabPath: "panel/toast-defaults",
                uiKind: UIKind.Toast
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("Overlay", { setDepth(): void {} } as any);
    uiModule.addUIGroup("Toast", { setDepth(): void {} } as any);

    uiModule.openUICtrl(3404);
    uiModule.openUICtrl(3405);

    const overlayContext = capturedContexts.get(3404);
    const toastContext = capturedContexts.get(3405);

    assert.ok(overlayContext);
    assert.equal(overlayContext.layer, UILayerName.Overlay);
    assert.equal(overlayContext.uiKind, UIKind.Overlay);
    assert.equal(overlayContext.maskPolicy.enabled, true);
    assert.equal(overlayContext.modalPolicy.enabled, true);
    assert.deepEqual(overlayContext.modalPolicy.affectLayers, [UILayerName.Page, UILayerName.HUD, UILayerName.Popup]);
    assert.equal(overlayContext.modalPolicy.pauseBelow, true);
    assert.equal(overlayContext.closePolicy.closeOnBackKey, true);
    assert.equal(overlayContext.closePolicy.closeOnEscapeKey, true);

    assert.ok(toastContext);
    assert.equal(toastContext.layer, UILayerName.Toast);
    assert.equal(toastContext.uiKind, UIKind.Toast);
    assert.equal(toastContext.maskPolicy, undefined);
    assert.equal(toastContext.modalPolicy.enabled, false);
    assert.deepEqual(toastContext.modalPolicy.affectLayers, []);
    assert.equal(toastContext.closePolicy.closeOnBackKey, false);
    assert.equal(toastContext.closePolicy.closeOnEscapeKey, false);
    assert.equal(toastContext.runtimeFeatures.consumeInput, false);

    uiModule.closeUICtrl(3404);
    uiModule.closeUICtrl(3405);
    uiModule.update(0, 0);
}

async function testUiNavigationDiagnosticsExposeRuntimeStacks(): Promise<void> {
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
            return new CountingUICtrl(instance);
        },
        getUICtrlShowConfig(UIID: number): any {
            if (UIID === 3411) {
                return {
                    bundleName: "ui-bundle",
                    prefabPath: "panel/nav-home",
                    uiKind: UIKind.Page,
                    navigationPolicy: {
                        routeKey: "home",
                        intent: UINavigationIntent.Push
                    }
                };
            }
            if (UIID === 3412) {
                return {
                    bundleName: "ui-bundle",
                    prefabPath: "panel/nav-activity-popup",
                    uiKind: UIKind.Popup,
                    navigationPolicy: {
                        routeKey: "activity.reward",
                        intent: UINavigationIntent.Popup,
                        popupPriority: 80,
                        popupMergeKey: "activity.reward.daily",
                        popupMutexGroup: "activity"
                    }
                };
            }

            return {
                bundleName: "ui-bundle",
                prefabPath: "panel/nav-guide-overlay",
                uiKind: UIKind.Overlay,
                navigationPolicy: {
                    routeKey: "guide.force",
                    intent: UINavigationIntent.Overlay
                }
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("Page", { setDepth(): void {} } as any, 10);
    uiModule.addUIGroup("Popup", { setDepth(): void {} } as any, 30);
    uiModule.addUIGroup("Overlay", { setDepth(): void {} } as any, 40);

    uiModule.openUICtrl(3411);
    uiModule.openUICtrl(3412);
    uiModule.openUICtrl(3413);

    const snapshot = uiModule.dumpDiagnosticsSnapshot();
    assert.deepEqual(snapshot.navigationStack.map((entry) => entry.uiId), [3413, 3412, 3411]);
    assert.deepEqual(snapshot.pageStack.map((entry) => entry.routeKey), ["home"]);
    assert.deepEqual(snapshot.overlayStack.map((entry) => entry.routeKey), ["guide.force"]);
    assert.equal(snapshot.popupStack.length, 1);
    assert.equal(snapshot.popupStack[0].routeKey, "activity.reward");
    assert.equal(snapshot.popupStack[0].popupPriority, 80);
    assert.equal(snapshot.popupStack[0].popupMergeKey, "activity.reward.daily");
    assert.equal(snapshot.popupStack[0].popupMutexGroup, "activity");
    assert.equal(snapshot.popupStack[0].intent, UINavigationIntent.Popup);

    uiModule.closeAllLoadedUICtrls();
    uiModule.update(0, 0);
}

async function testUiDuplicateFocusExistingPolicyActivatesLoadedCtrl(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    let loadCount = 0;
    let createCount = 0;
    let createdCtrl: CountingUICtrl | null = null;

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            loadCount++;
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
            createCount++;
            createdCtrl = new CountingUICtrl(instance);
            return createdCtrl;
        },
        getUICtrlShowConfig(): any {
            return {
                bundleName: "ui-bundle",
                prefabPath: "panel/focus-existing",
                uiKind: UIKind.Page,
                navigationPolicy: {
                    routeKey: "home.focus-existing",
                    duplicatePolicy: UIDuplicateOpenPolicy.FocusExisting
                }
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("Page", { setDepth(): void {} } as any);

    const firstOpenId = uiModule.openUICtrl(3414);
    const secondOpenId = uiModule.openUICtrl(3414);

    assert.equal(firstOpenId, 3414);
    assert.equal(secondOpenId, 3414);
    assert.equal(loadCount, 1);
    assert.equal(createCount, 1);
    assert.equal((createdCtrl as CountingUICtrl | null)?.activeCount, 1);
    assert.equal(uiModule.getUIGroup("Page")!.uiCtrlCount, 1);
    assert.equal(uiModule.dumpDiagnosticsSnapshot().pageStack[0].duplicatePolicy, UIDuplicateOpenPolicy.FocusExisting);

    uiModule.closeUICtrl(3414);
    uiModule.update(0, 0);
}

async function testUiCloseTopmostUserClosableSkipsLockedOverlay(): Promise<void> {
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
            return new CountingUICtrl(instance);
        },
        getUICtrlShowConfig(UIID: number): any {
            if (UIID === 3415) {
                return {
                    bundleName: "ui-bundle",
                    prefabPath: "panel/back-page",
                    uiKind: UIKind.Page
                };
            }
            if (UIID === 3416) {
                return {
                    bundleName: "ui-bundle",
                    prefabPath: "panel/back-popup",
                    uiKind: UIKind.Popup,
                    closePolicy: {
                        allowUserClose: true,
                        closeOnBackKey: true
                    }
                };
            }

            return {
                bundleName: "ui-bundle",
                prefabPath: "panel/back-locked-overlay",
                uiKind: UIKind.Overlay,
                closePolicy: {
                    allowUserClose: false,
                    closeOnBackKey: true
                }
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("Page", { setDepth(): void {} } as any);
    uiModule.addUIGroup("Popup", { setDepth(): void {} } as any);
    uiModule.addUIGroup("Overlay", { setDepth(): void {} } as any);

    uiModule.openUICtrl(3415);
    uiModule.openUICtrl(3416);
    uiModule.openUICtrl(3417);

    const hit = uiModule.findTopmostUserClosableUICtrl("back")!;
    assert.ok(hit);
    assert.equal(hit.UIID, 3416);
    assert.equal(uiModule.closeTopmostUserClosableUICtrl("back", { trigger: "back" }), true);
    assert.equal(uiModule.hasUICtrl(3416), false);
    assert.equal(uiModule.hasUICtrl(3417), true);
    assert.equal(uiModule.closeTopmostUserClosableUICtrl("back"), false);

    uiModule.closeUICtrl(3417);
    uiModule.closeUICtrl(3415);
    uiModule.update(0, 0);
}

async function testUiPageNavigationApisManagePageStack(): Promise<void> {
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
            return new CountingUICtrl(instance);
        },
        getUICtrlShowConfig(UIID: number): any {
            return {
                bundleName: "ui-bundle",
                prefabPath: `panel/page-${UIID}`,
                uiKind: UIKind.Page
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("Page", { setDepth(): void {} } as any);

    uiModule.pushPage(3418, { navigationPolicyOverride: { routeKey: "home" } });
    uiModule.pushPage(3419, { navigationPolicyOverride: { routeKey: "bag" } });
    assert.deepEqual(uiModule.dumpDiagnosticsSnapshot().pageStack.map((entry) => entry.uiId), [3419, 3418]);
    assert.equal(uiModule.dumpDiagnosticsSnapshot().pageStack[0].intent, UINavigationIntent.Push);

    assert.equal(uiModule.popPage({ trigger: "back" }), true);
    assert.deepEqual(uiModule.dumpDiagnosticsSnapshot().pageStack.map((entry) => entry.uiId), [3418]);
    assert.equal(uiModule.popPage(), false);

    uiModule.pushPage(3419, { navigationPolicyOverride: { routeKey: "bag" } });
    uiModule.pushPage(3420, { navigationPolicyOverride: { routeKey: "shop" } });
    assert.equal(uiModule.getUIGroup("Page")!.currentUICtrl!.UIID, 3420);
    assert.equal(uiModule.popToRoute("home"), true);
    assert.deepEqual(uiModule.dumpDiagnosticsSnapshot().pageStack.map((entry) => entry.uiId), [3418]);

    uiModule.replacePage(3419, { navigationPolicyOverride: { routeKey: "bag" } });
    let pageStack = uiModule.dumpDiagnosticsSnapshot().pageStack;
    assert.deepEqual(pageStack.map((entry) => entry.uiId), [3419]);
    assert.equal(pageStack[0].intent, UINavigationIntent.Replace);

    uiModule.resetPageStack(3420, { navigationPolicyOverride: { routeKey: "shop" } });
    pageStack = uiModule.dumpDiagnosticsSnapshot().pageStack;
    assert.deepEqual(pageStack.map((entry) => entry.uiId), [3420]);
    assert.equal(pageStack[0].routeKey, "shop");

    uiModule.closeAllLoadedUICtrls();
    uiModule.update(0, 0);
}

async function testUiPopupQueueSchedulesMergeExpiryAndInterrupt(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            callback({ asset: { name: assetName }, duration: 0, error: null, isSucceed: true, status: FLLoadAssetStatus.Success });
        },
        async loadPrefabAsync(bundleName: string | null, assetName: string): Promise<any> {
            void bundleName;
            return { asset: { name: assetName }, duration: 0, error: null, isSucceed: true, status: FLLoadAssetStatus.Success };
        }
    };
    const uiCtrlHelper = {
        createUICtrl(instance: Object): CountingUICtrl {
            return new CountingUICtrl(instance);
        },
        getUICtrlShowConfig(UIID: number): any {
            const configById: Record<number, any> = {
                5101: { popupPriority: 1, popupMergeKey: "first" },
                5102: { popupPriority: 3, popupMergeKey: "merge" },
                5103: { popupPriority: 4, popupMergeKey: "merge" },
                5104: { popupPriority: 2, popupMergeKey: "expire", popupExpireMs: 1 },
                5111: { popupPriority: 1, popupMutexGroup: "system" },
                5112: { popupPriority: 10, popupMutexGroup: "system", popupInterruptLowerPriority: true }
            };
            const policy = configById[UIID] ?? {};
            return {
                bundleName: "ui-bundle",
                prefabPath: `panel/popup-${UIID}`,
                uiKind: UIKind.Popup,
                layer: UILayerName.Popup,
                navigationPolicy: {
                    ...policy,
                    popupQueue: true
                }
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("Popup", { setDepth(): void {} } as any);

    uiModule.openUICtrl(5101);
    assert.equal(uiModule.openUICtrl(5102), 5102);
    assert.equal(uiModule.openUICtrl(5103), 5102);
    let snapshot = uiModule.dumpDiagnosticsSnapshot();
    assert.deepEqual(snapshot.popupStack.map((entry) => entry.uiId), [5101]);
    assert.deepEqual(snapshot.popupQueue.map((entry) => entry.uiId), [5102]);
    assert.equal(snapshot.popupQueue[0].popupQueued, true);
    assert.equal(snapshot.popupQueue[0].popupMergeKey, "merge");

    uiModule.closeUICtrl(5101);
    await Promise.resolve();
    await Promise.resolve();
    snapshot = uiModule.dumpDiagnosticsSnapshot();
    assert.deepEqual(snapshot.popupStack.map((entry) => entry.uiId), [5102]);
    assert.equal(snapshot.popupStack[0].popupQueued, true);
    assert.equal(snapshot.popupQueue.length, 0);

    uiModule.openUICtrl(5104);
    await new Promise((resolve) => setTimeout(resolve, 20));
    uiModule.closeUICtrl(5102);
    await Promise.resolve();
    await Promise.resolve();
    snapshot = uiModule.dumpDiagnosticsSnapshot();
    assert.equal(snapshot.popupStack.length, 0);
    assert.equal(snapshot.popupQueue.length, 0);

    uiModule.openUICtrl(5111);
    uiModule.openUICtrl(5112);
    snapshot = uiModule.dumpDiagnosticsSnapshot();
    assert.deepEqual(snapshot.popupStack.map((entry) => entry.uiId), [5112]);
    assert.equal(uiModule.hasUICtrl(5111), false);
}

async function testUiStackNewCreatesDistinctRuntimeInstances(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const createContexts: any[] = [];
    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            callback({ asset: { name: assetName }, duration: 0, error: null, isSucceed: true, status: FLLoadAssetStatus.Success });
        }
    };
    const uiCtrlHelper = {
        createUICtrl(instance: Object, _uiGroup: unknown, _userData: Object, context?: any): CountingUICtrl {
            createContexts.push(context);
            return new CountingUICtrl(instance);
        },
        getUICtrlShowConfig(): any {
            return {
                bundleName: "ui-bundle",
                prefabPath: "panel/stack-new",
                uiKind: UIKind.Page,
                layer: UILayerName.Page,
                navigationPolicy: {
                    duplicatePolicy: UIDuplicateOpenPolicy.StackNew
                }
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("Page", { setDepth(): void {} } as any);

    const firstId = uiModule.openUICtrl(5121);
    const secondId = uiModule.openUICtrl(5121);
    const snapshot = uiModule.dumpDiagnosticsSnapshot();

    assert.equal(firstId, 5121);
    assert.notEqual(secondId, 5121);
    assert.equal(snapshot.pageStack.length, 2);
    assert.deepEqual(snapshot.pageStack.map((entry) => entry.sourceUIId), [5121, 5121]);
    assert.deepEqual(createContexts.map((context) => context.sourceUIID), [5121, 5121]);
}

async function testResolveCocosUIClosePolicyPrefersRuntimeContext(): Promise<void> {
    const runtimeUiCtrl = {
        UIID: 34031,
        runtimeCreateContext: {
            closePolicy: {
                closeOnBackKey: true,
                closeOnEscapeKey: false
            }
        }
    } as any;

    const resolved = resolveCocosUIClosePolicy(runtimeUiCtrl, {
        34031: {
            closePolicy: {
                closeOnBackKey: false,
                closeOnEscapeKey: true
            }
        }
    })!;

    assert.ok(resolved);
    assert.equal(resolved.closeOnBackKey, true);
    assert.equal(resolved.closeOnEscapeKey, false);

    resolved.closeOnBackKey = false;
    assert.equal(runtimeUiCtrl.runtimeCreateContext.closePolicy.closeOnBackKey, true);
}

async function testCloseTopmostResponsiveCocosUIRespectsPriorityAndTrigger(): Promise<void> {
    const overlayCtrl = {
        UIID: 34041,
        runtimeCreateContext: {
            closePolicy: {
                closeOnBackKey: true,
                closeOnEscapeKey: true
            }
        }
    } as any;
    const popupCtrl = {
        UIID: 34042
    } as any;
    const pageCtrl = {
        UIID: 34043,
        runtimeCreateContext: {
            closePolicy: {
                closeOnBackKey: true,
                closeOnEscapeKey: false
            }
        }
    } as any;

    const currentCtrls = new Map<string, any>([
        ["Overlay", overlayCtrl],
        ["Popup", popupCtrl],
        ["Page", pageCtrl]
    ]);
    const closeOperations: Array<{ uiCtrl: any; userData: Object | undefined }> = [];
    const uiModule = {
        hasUIGroup(groupName: string): boolean {
            return currentCtrls.has(groupName);
        },
        getUIGroup(groupName: string): { currentUICtrl: any } {
            return {
                currentUICtrl: currentCtrls.get(groupName) ?? null
            };
        },
        closeUICtrl(uiCtrl: any, userData?: Object): void {
            closeOperations.push({
                uiCtrl,
                userData
            });
        }
    };
    const registry = {
        34042: {
            closePolicy: {
                closeOnBackKey: true,
                closeOnEscapeKey: true
            }
        }
    };

    const overlayHit = findTopmostResponsiveCocosUI({
        uiModule: uiModule as any,
        groupScanOrder: ["Overlay", "Popup", "Page"],
        trigger: "back",
        uiConfigRegistry: registry
    })!;
    assert.ok(overlayHit);
    assert.equal(overlayHit.groupName, "Overlay");
    assert.equal(overlayHit.uiCtrl, overlayCtrl);

    const closedOverlay = closeTopmostResponsiveCocosUI({
        uiModule: uiModule as any,
        groupScanOrder: ["Overlay", "Popup", "Page"],
        trigger: "back",
        uiConfigRegistry: registry,
        closeUserData: {
            source: "test",
            trigger: "back"
        }
    });
    assert.equal(closedOverlay, true);
    assert.equal(closeOperations.length, 1);
    assert.equal(closeOperations[0].uiCtrl, overlayCtrl);
    assert.deepEqual(closeOperations[0].userData, {
        source: "test",
        trigger: "back"
    });

    currentCtrls.set("Overlay", null);
    const popupHit = findTopmostResponsiveCocosUI({
        uiModule: uiModule as any,
        groupScanOrder: ["Overlay", "Popup", "Page"],
        trigger: "escape",
        uiConfigRegistry: registry
    })!;
    assert.ok(popupHit);
    assert.equal(popupHit.groupName, "Popup");
    assert.equal(popupHit.uiCtrl, popupCtrl);

    currentCtrls.set("Popup", null);
    const pageEscapeHit = findTopmostResponsiveCocosUI({
        uiModule: uiModule as any,
        groupScanOrder: ["Overlay", "Popup", "Page"],
        trigger: "escape",
        uiConfigRegistry: registry
    });
    assert.equal(pageEscapeHit, null);
}

async function testUiModalCoordinatorPausesCoveredPageByPopup(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const createdCtrls = new Map<number, ModalTrackingUICtrl>();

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
        createUICtrl(instance: Object, _uiGroup: unknown, _userData: Object, context?: any): ModalTrackingUICtrl {
            const ctrl = new ModalTrackingUICtrl(instance);
            if (context?.UIID) {
                createdCtrls.set(context.UIID, ctrl);
            }
            return ctrl;
        },
        getUICtrlShowConfig(UIID: number): any {
            if (UIID === 4101) {
                return {
                    bundleName: "ui-bundle",
                    prefabPath: "panel/page-main",
                    uiKind: UIKind.Page,
                    layer: UILayerName.Page
                };
            }

            return {
                bundleName: "ui-bundle",
                prefabPath: "panel/popup-main",
                uiKind: UIKind.Popup,
                layer: UILayerName.Popup,
                modalPolicy: {
                    enabled: true,
                    affectLayers: [UILayerName.Page],
                    pauseBelow: true,
                    suspendHeavyEffectsBelow: true
                },
                closePolicy: {
                    closeOnMaskTap: true
                },
                pauseCovered: true
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("Page", { setDepth(): void {} } as any);
    uiModule.addUIGroup("Popup", { setDepth(): void {} } as any);

    uiModule.openUICtrl(4101);
    uiModule.openUICtrl(4102);

    const pageCtrl = createdCtrls.get(4101);
    assert.ok(pageCtrl);
    assert.equal((uiModule.getUIGroup("Page") as any).pause, true);
    assert.equal(pageCtrl!.pauseCount, 1);
    assert.equal(pageCtrl!.coverCount, 1);
    assert.equal(pageCtrl!.coveredByModalCount, 1);
    assert.equal(pageCtrl!.suspendHeavyEffectsCount, 1);
    const resumeCountBeforeClose = pageCtrl!.resumeCount;
    const uncoverCountBeforeClose = pageCtrl!.uncoverCount;

    uiModule.closeUICtrl(4102);
    uiModule.update(0, 0);

    assert.equal((uiModule.getUIGroup("Page") as any).pause, false);
    assert.equal(pageCtrl!.resumeCount, resumeCountBeforeClose + 1);
    assert.equal(pageCtrl!.uncoverCount, uncoverCountBeforeClose + 1);
    assert.equal(pageCtrl!.uncoveredByModalCount, 1);
    assert.equal(pageCtrl!.resumeHeavyEffectsCount, 1);

    uiModule.closeUICtrl(4101);
    uiModule.update(0, 0);
}

async function testUiFreezeCoordinatorCreatesAndReleasesPageSession(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const createdCtrls = new Map<number, ModalTrackingUICtrl>();
    const createRequests: Array<{ sessionKey: string; uiCtrl: ModalTrackingUICtrl }> = [];
    const releasedSessions: string[] = [];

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
        createUICtrl(instance: Object, _uiGroup: unknown, _userData: Object, context?: any): ModalTrackingUICtrl {
            const ctrl = new ModalTrackingUICtrl(instance);
            if (context?.UIID) {
                createdCtrls.set(context.UIID, ctrl);
            }
            return ctrl;
        },
        getUICtrlShowConfig(UIID: number): any {
            if (UIID === 4111) {
                return {
                    bundleName: "ui-bundle",
                    prefabPath: "panel/page-freeze",
                    uiKind: UIKind.Page,
                    layer: UILayerName.Page
                };
            }

            return {
                bundleName: "ui-bundle",
                prefabPath: "panel/popup-freeze",
                uiKind: UIKind.Popup,
                layer: UILayerName.Popup,
                modalPolicy: {
                    enabled: true,
                    affectLayers: [UILayerName.Page],
                    pauseBelow: true,
                    suspendHeavyEffectsBelow: true,
                    freezeBelow: true
                }
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.setFreezeBackend({
        getCapability(): any {
            return {
                supported: true,
                mode: "screenshot"
            };
        },
        createSession(request: any): any {
            createRequests.push({
                sessionKey: request.sessionKey,
                uiCtrl: request.uiCtrl
            });
            return {
                sessionKey: request.sessionKey,
                mode: "screenshot",
                uiCtrl: request.uiCtrl,
                targetLayer: request.targetLayer
            };
        },
        releaseSession(session: any): void {
            releasedSessions.push(session.sessionKey);
        }
    } as any);
    uiModule.addUIGroup("Page", { setDepth(): void {} } as any);
    uiModule.addUIGroup("Popup", { setDepth(): void {} } as any);

    uiModule.openUICtrl(4111);
    assert.equal(createRequests.length, 0);

    uiModule.openUICtrl(4112);

    const pageCtrl = createdCtrls.get(4111);
    assert.ok(pageCtrl);
    assert.equal(createRequests.length, 1);
    assert.equal(createRequests[0].uiCtrl, pageCtrl);
    assert.match(createRequests[0].sessionKey, /^4111:Page:Popup$/);
    assert.equal(pageCtrl!.coveredByModalCount, 1);
    assert.equal(pageCtrl!.suspendHeavyEffectsCount, 1);
    assert.equal(pageCtrl!.freezeStartCount, 1);
    assert.deepEqual(pageCtrl!.lifecycleEvents, [
        "coveredByModal",
        "suspendHeavyEffects",
        "freezeStart"
    ]);

    uiModule.closeUICtrl(4112);
    uiModule.update(0, 0);

    assert.deepEqual(releasedSessions, [createRequests[0].sessionKey]);
    assert.equal(pageCtrl!.uncoveredByModalCount, 1);
    assert.equal(pageCtrl!.resumeHeavyEffectsCount, 1);
    assert.equal(pageCtrl!.freezeEndCount, 1);
    assert.deepEqual(pageCtrl!.lifecycleEvents, [
        "coveredByModal",
        "suspendHeavyEffects",
        "freezeStart",
        "uncoveredByModal",
        "resumeHeavyEffects",
        "freezeEnd"
    ]);

    uiModule.closeUICtrl(4111);
    uiModule.update(0, 0);
}

async function testUiFreezeCoordinatorFallsBackWhenBackendCreateFails(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const createdCtrls = new Map<number, ModalTrackingUICtrl>();
    let createAttemptCount = 0;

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
        createUICtrl(instance: Object, _uiGroup: unknown, _userData: Object, context?: any): ModalTrackingUICtrl {
            const ctrl = new ModalTrackingUICtrl(instance);
            if (context?.UIID) {
                createdCtrls.set(context.UIID, ctrl);
            }
            return ctrl;
        },
        getUICtrlShowConfig(UIID: number): any {
            if (UIID === 4121) {
                return {
                    bundleName: "ui-bundle",
                    prefabPath: "panel/page-freeze-fallback",
                    uiKind: UIKind.Page,
                    layer: UILayerName.Page
                };
            }

            return {
                bundleName: "ui-bundle",
                prefabPath: "panel/popup-freeze-fallback",
                uiKind: UIKind.Popup,
                layer: UILayerName.Popup,
                modalPolicy: {
                    enabled: true,
                    affectLayers: [UILayerName.Page],
                    pauseBelow: true,
                    suspendHeavyEffectsBelow: true,
                    freezeBelow: true
                }
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.setFreezeBackend({
        getCapability(): any {
            return {
                supported: true,
                mode: "screenshot"
            };
        },
        createSession(): any {
            createAttemptCount++;
            throw new Error("freeze backend failure");
        },
        releaseSession(): void {}
    } as any);
    uiModule.addUIGroup("Page", { setDepth(): void {} } as any);
    uiModule.addUIGroup("Popup", { setDepth(): void {} } as any);

    uiModule.openUICtrl(4121);
    uiModule.openUICtrl(4122);

    const pageCtrl = createdCtrls.get(4121);
    assert.ok(pageCtrl);
    assert.equal(createAttemptCount, 1);
    assert.equal((uiModule.getUIGroup("Page") as any).pause, true);
    assert.equal(pageCtrl!.pauseCount, 1);
    assert.equal(pageCtrl!.coveredByModalCount, 1);
    assert.equal(pageCtrl!.suspendHeavyEffectsCount, 1);
    assert.equal(pageCtrl!.freezeStartCount, 0);
    assert.equal(pageCtrl!.freezeEndCount, 0);

    uiModule.closeUICtrl(4122);
    uiModule.update(0, 0);

    assert.equal((uiModule.getUIGroup("Page") as any).pause, false);
    assert.equal(pageCtrl!.uncoveredByModalCount, 1);
    assert.equal(pageCtrl!.resumeHeavyEffectsCount, 1);

    uiModule.closeUICtrl(4121);
    uiModule.update(0, 0);
}

async function testUiFreezeCoordinatorReleasesSessionBeforeClosingFrozenPage(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const createdCtrls = new Map<number, ModalTrackingUICtrl>();
    const releasedSessions: string[] = [];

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
        createUICtrl(instance: Object, _uiGroup: unknown, _userData: Object, context?: any): ModalTrackingUICtrl {
            const ctrl = new ModalTrackingUICtrl(instance);
            if (context?.UIID) {
                createdCtrls.set(context.UIID, ctrl);
            }
            return ctrl;
        },
        getUICtrlShowConfig(UIID: number): any {
            if (UIID === 4131) {
                return {
                    bundleName: "ui-bundle",
                    prefabPath: "panel/page-freeze-close",
                    uiKind: UIKind.Page,
                    layer: UILayerName.Page
                };
            }

            return {
                bundleName: "ui-bundle",
                prefabPath: "panel/popup-freeze-close",
                uiKind: UIKind.Popup,
                layer: UILayerName.Popup,
                modalPolicy: {
                    enabled: true,
                    affectLayers: [UILayerName.Page],
                    pauseBelow: true,
                    suspendHeavyEffectsBelow: true,
                    freezeBelow: true
                }
            };
        },
        instantiateUICtrl(asset: Object): Object {
            return { key: (asset as any).name };
        },
        releaseUICtrl(): void {}
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.setFreezeBackend({
        getCapability(): any {
            return {
                supported: true,
                mode: "screenshot"
            };
        },
        createSession(request: any): any {
            return {
                sessionKey: request.sessionKey,
                mode: "screenshot",
                uiCtrl: request.uiCtrl,
                targetLayer: request.targetLayer
            };
        },
        releaseSession(session: any): void {
            releasedSessions.push(session.sessionKey);
        }
    } as any);
    uiModule.addUIGroup("Page", { setDepth(): void {} } as any);
    uiModule.addUIGroup("Popup", { setDepth(): void {} } as any);

    uiModule.openUICtrl(4131);
    uiModule.openUICtrl(4132);

    const pageCtrl = createdCtrls.get(4131);
    assert.ok(pageCtrl);
    assert.equal(pageCtrl!.freezeStartCount, 1);
    assert.equal(pageCtrl!.freezeEndCount, 0);

    uiModule.closeUICtrl(4131);
    uiModule.update(0, 0);

    assert.equal(releasedSessions.length, 1);
    assert.equal(pageCtrl!.freezeEndCount, 1);
    assert.equal(pageCtrl!.freezeStartCount, 1);
}

async function testUiOpenRejectsDuplicateId(): Promise<void> {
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
            return new CountingUICtrl(instance);
        },
        getUICtrlShowConfig(UIID: number): { bundleName: string; prefabPath: string; uiKind: UIKind.Page } {
            return { bundleName: "bundle", prefabPath: `ui/dup-${UIID}`, uiKind: UIKind.Page };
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

    uiModule.openUICtrl(3501, "default");

    assert.throws(() => {
        uiModule.openUICtrl(3501, "default");
    }, /already exist/);

    await assert.rejects(async () => {
        await uiModule.openUICtrlAsync(3501, "default");
    }, /already exist/);
}

async function testUiOpenRejectsDuplicateLoadingId(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    let pendingCallback: ((handle: any) => void) | null = null;

    const assetModule = {
        loadPrefab(bundleName: string | null, assetName: string, callback: (handle: any) => void): void {
            void bundleName;
            void assetName;
            pendingCallback = callback;
        }
    };

    const uiCtrlHelper = {
        createUICtrl(instance: Object): CountingUICtrl {
            return new CountingUICtrl(instance);
        },
        getUICtrlShowConfig(UIID: number): { bundleName: string; prefabPath: string; uiKind: UIKind.Page } {
            return { bundleName: "bundle", prefabPath: `ui/loading-${UIID}`, uiKind: UIKind.Page };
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

    uiModule.openUICtrl(3502, "default");
    assert.equal(uiModule.isLoadingUICtrl(3502), true);

    assert.throws(() => {
        uiModule.openUICtrl(3502, "default");
    }, /is loading/);

    assert.ok(pendingCallback);
    (pendingCallback as ((handle: any) => void) | null)?.({
        asset: { name: "ui/loading-3502" },
        duration: 0,
        error: null,
        isSucceed: true,
        status: FLLoadAssetStatus.Success
    });

    assert.equal(uiModule.isLoadingUICtrl(3502), false);
    assert.equal(uiModule.hasUICtrl(3502), true);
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
        getUICtrlShowConfig(): { bundleName: string; prefabPath: string; uiKind: UIKind.Page } {
            return { bundleName: "bundle", prefabPath: "ui/destroy", uiKind: UIKind.Page };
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

async function testUiAssetScopesSeparateInstanceAndSessionLifecycle(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const createdInstances: Object[] = [];
    const released: Array<{ asset: Object; instance: Object }> = [];
    const createdScopes: TestAssetScope[] = [];
    const retainedScopes: string[] = [];
    const asset = { name: "ui-scope-asset" };

    const assetModule = {
        createAssetScope(name: string): TestAssetScope {
            const scope = new TestAssetScope(`scope-${createdScopes.length + 1}`, name);
            createdScopes.push(scope);
            return scope;
        },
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
        },
        retainLoadedAsset(_asset: Object, scope: TestAssetScope): { release(): boolean } {
            retainedScopes.push(scope.name);
            return { release(): boolean { return true; } };
        }
    };

    const uiCtrlHelper = {
        createUICtrl(instance: Object): CountingUICtrl {
            return new CountingUICtrl(instance);
        },
        getUICtrlShowConfig(): { bundleName: string; prefabPath: string; uiKind: UIKind.Page } {
            return { bundleName: "bundle", prefabPath: "ui/scope", uiKind: UIKind.Page };
        },
        instantiateUICtrl(): Object {
            const instance = { key: `instance-${createdInstances.length + 1}` };
            createdInstances.push(instance);
            return instance;
        },
        releaseUICtrl(uiCtrlAsset: Object, uiCtrlInstance: Object): void {
            released.push({ asset: uiCtrlAsset, instance: uiCtrlInstance });
        }
    };

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule as any);
    uiModule.setUICtrlHelper(uiCtrlHelper as any);
    uiModule.addUIGroup("default", { setDepth(): void {} } as any);

    uiModule.openUICtrl(3201, "default");
    assert.equal(createdScopes.length, 2);
    assert.equal(createdScopes[0].name, "ui-instance:bundle_ui/scope");
    assert.equal(createdScopes[1].name, "ui-session:3201:bundle_ui/scope");
    assert.deepEqual(retainedScopes, ["ui-instance:bundle_ui/scope"]);

    uiModule.closeUICtrl(3201);
    uiModule.update(0, 0);
    assert.equal(createdScopes[0].disposeCount, 0);
    assert.equal(createdScopes[1].disposeCount, 1);
    assert.equal(released.length, 0);

    uiModule.openUICtrl(3202, "default");
    assert.equal(createdInstances.length, 1);
    assert.equal(createdScopes.length, 3);
    assert.equal(createdScopes[2].name, "ui-session:3202:bundle_ui/scope");
    assert.deepEqual(retainedScopes, ["ui-instance:bundle_ui/scope"]);

    uiModule.closeUICtrl(3202);
    uiModule.update(0, 0);
    assert.equal(createdScopes[2].disposeCount, 1);

    (uiModule as any)._instancePool.releaseAllUnused();
    assert.equal(createdScopes[0].disposeCount, 1);
    assert.equal(released.length, 1);
    assert.equal(released[0].asset, asset);
    assert.equal(released[0].instance, createdInstances[0]);
}

async function testUiCloseFailureStillRecyclesCtrl(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const uiModule = new UIModule();
    const asset = { name: "ui-close-asset" };
    const createdInstance = { name: "ui-close-instance" };
    let createdCtrl: ThrowingCloseUICtrl | null = null;
    const createdScopes: TestAssetScope[] = [];

    const assetModule = {
        createAssetScope(name: string): TestAssetScope {
            const scope = new TestAssetScope(`scope-${createdScopes.length + 1}`, name);
            createdScopes.push(scope);
            return scope;
        },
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
        },
        retainLoadedAsset(): { release(): boolean } {
            return { release(): boolean { return true; } };
        }
    };

    const uiCtrlHelper = {
        createUICtrl(instance: Object): ThrowingCloseUICtrl {
            createdCtrl = new ThrowingCloseUICtrl(instance);
            return createdCtrl;
        },
        getUICtrlShowConfig(): { bundleName: string; prefabPath: string; uiKind: UIKind.Page } {
            return { bundleName: "bundle", prefabPath: "ui/close-failure", uiKind: UIKind.Page };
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
    assert.equal(createdScopes[1].disposeCount, 1);
    assert.equal(createdScopes[0].disposeCount, 0);
    uiModule.update(0, 0);
    assert.equal((createdCtrl as ThrowingCloseUICtrl | null)?.closeCount, 1);
    assert.equal((createdCtrl as ThrowingCloseUICtrl | null)?.recycleCount, 1);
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

async function testEntityAssetScopesSeparateInstanceAndSessionLifecycle(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const entityModule = new EntityModule();
    const createdInstances: Object[] = [];
    const released: Array<{ asset: Object; instance: Object }> = [];
    const createdScopes: TestAssetScope[] = [];
    const retainedScopes: string[] = [];
    const asset = { name: "entity-scope-asset" };

    const assetModule = {
        createAssetScope(name: string): TestAssetScope {
            const scope = new TestAssetScope(`scope-${createdScopes.length + 1}`, name);
            createdScopes.push(scope);
            return scope;
        },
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
        },
        retainLoadedAsset(_asset: Object, scope: TestAssetScope): { release(): boolean } {
            retainedScopes.push(scope.name);
            return { release(): boolean { return true; } };
        }
    };

    const entityHelper = {
        createEntity(instance: Object): CountingEntity {
            return new CountingEntity(instance);
        },
        instantiateEntity(): Object {
            const instance = { key: `entity-instance-${createdInstances.length + 1}` };
            createdInstances.push(instance);
            return instance;
        },
        releaseEntity(entityAsset: Object, entityInstance: Object): void {
            released.push({ asset: entityAsset, instance: entityInstance });
        }
    };

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule as any);
    entityModule.setEntityHelper(entityHelper as any);
    entityModule.addEntityGroup("default", 0, 16, Number.MAX_SAFE_INTEGER, 0, {} as any);
    const entityGroup = entityModule.getEntityGroup("default") as any;

    entityModule.showEntity(4051, "monster-scope", "default");
    assert.equal(createdScopes.length, 2);
    assert.equal(createdScopes[0].name, "entity-instance:resources_monster-scope");
    assert.equal(createdScopes[1].name, "entity-session:4051:monster-scope");
    assert.deepEqual(retainedScopes, ["entity-instance:resources_monster-scope"]);

    entityModule.hideEntity(4051);
    entityModule.update(0, 0);
    assert.equal(createdScopes[0].disposeCount, 0);
    assert.equal(createdScopes[1].disposeCount, 1);
    assert.equal(released.length, 0);

    entityModule.showEntity(4052, "monster-scope", "default");
    assert.equal(createdInstances.length, 1);
    assert.equal(createdScopes.length, 3);
    assert.equal(createdScopes[2].name, "entity-session:4052:monster-scope");
    assert.deepEqual(retainedScopes, ["entity-instance:resources_monster-scope"]);

    entityModule.hideEntity(4052);
    entityModule.update(0, 0);
    assert.equal(createdScopes[2].disposeCount, 1);

    entityGroup._instancePool.releaseAllUnused();
    assert.equal(createdScopes[0].disposeCount, 1);
    assert.equal(released.length, 1);
    assert.equal(released[0].asset, asset);
    assert.equal(released[0].instance, createdInstances[0]);
}

async function testEntityHideFailureStillRecyclesEntity(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const entityModule = new EntityModule();
    const asset = { name: "entity-hide-asset" };
    const createdInstance = { name: "entity-hide-instance" };
    let createdEntity: ThrowingHideEntity | null = null;
    const createdScopes: TestAssetScope[] = [];

    const assetModule = {
        createAssetScope(name: string): TestAssetScope {
            const scope = new TestAssetScope(`scope-${createdScopes.length + 1}`, name);
            createdScopes.push(scope);
            return scope;
        },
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
        },
        retainLoadedAsset(): { release(): boolean } {
            return { release(): boolean { return true; } };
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
    assert.equal(createdScopes[1].disposeCount, 1);
    assert.equal(createdScopes[0].disposeCount, 0);
    entityModule.update(0, 0);
    assert.equal((createdEntity as ThrowingHideEntity | null)?.hideCount, 1);
    assert.equal((createdEntity as ThrowingHideEntity | null)?.recycleCount, 1);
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
        getUICtrlShowConfig(UIID: number): { bundleName: string; prefabPath: string; uiKind: UIKind.Page } {
            return { bundleName: "bundle", prefabPath: `ui/bulk-${UIID}`, uiKind: UIKind.Page };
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
        getUICtrlShowConfig(UIID: number): { bundleName: string; prefabPath: string; uiKind: UIKind.Page } {
            return { bundleName: "bundle", prefabPath: `ui/destroy-${UIID}`, uiKind: UIKind.Page };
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

async function testFLLoggerSinksReceiveLogsWithoutReplacingLogger(): Promise<void> {
    const capture = new CaptureLogger();
    const entries: FLLogEntry[] = [];
    const sink: IFLLogSink = {
        log(entry) {
            entries.push(entry);
        }
    };

    FLLogger.clearLogSinks();
    FLLogger.setLogger(capture);
    try {
        assert.equal(FLLogger.addLogSink(sink), true);
        assert.equal(FLLogger.addLogSink(sink), false);

        FLLogger.info("sink-info", { value: 7 });
        FLLogger.warn("sink-warn");

        assert.equal(capture.infos.some((item) => item.includes("sink-info")), true);
        assert.equal(capture.warnings.some((item) => item.includes("sink-warn")), true);
        assert.equal(entries.length, 2);
        assert.equal(entries[0].level, "info");
        assert.match(entries[0].text, /sink-info/);
        assert.match(entries[0].text, /"value":7/);
        assert.equal(entries[1].level, "warn");
        assert.equal(FLLogger.getLogSinkCount(), 1);

        assert.equal(FLLogger.removeLogSink(sink), true);
        FLLogger.error("after-remove");
        assert.equal(entries.length, 2);
    } finally {
        FLLogger.clearLogSinks();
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

async function testMvvmSubscribeArrayElementRequiresArrayProperty(): Promise<void> {
    const mvvm = createMVVM({ hp: 100, items: [1, 2, 3] });

    try {
        assert.throws(() => {
            mvvm.subscribeArrayElement("hp", 0, () => {});
        }, (error: unknown) => {
            assert.ok(error instanceof FlFrameworkException);
            assert.match((error as Error).message, /Property hp is not an array/);
            return true;
        });
    } finally {
        mvvm.destroy();
    }
}

async function testLinkedListInvalidOperationsThrowFrameworkException(): Promise<void> {
    const orderedList = new LinkedList<number>();
    orderedList.addFirst(1);
    orderedList.addFirst(2);
    orderedList.addFirst(3);
    assert.deepEqual([...orderedList], [3, 2, 1]);

    const listA = new LinkedList<number>();
    const listB = new LinkedList<number>();
    const foreignNode = listB.addLast(2);
    const existingNode = listA.addLast(1);

    assert.throws(() => {
        listA.addLast(existingNode);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Node already belongs to a list/);
        return true;
    });

    assert.throws(() => {
        listA.remove(foreignNode);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Node does not belong to this list/);
        return true;
    });

    assert.throws(() => {
        listA.copyTo(null as unknown as number[], 0);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /null/);
        return true;
    });

    assert.throws(() => {
        listA.copyToWith([] as string[], -1, (value) => String(value));
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /0/);
        return true;
    });
}

async function testFrameworkLinkedListClearsCachedNodeLinks(): Promise<void> {
    const list = new FLFrameworkLinkedList<number>();
    list.addFirst(1);
    list.addFirst(2);
    assert.deepEqual([...list], [2, 1]);

    assert.equal(list.remove(2), true);
    assert.deepEqual([...list], [1]);

    list.addFirst(3);
    assert.equal(list.count, 2);
    assert.deepEqual([...list], [3, 1]);

    list.clear();
    assert.deepEqual([...list], []);
    list.addFirst(4);
    assert.equal(list.count, 1);
    assert.deepEqual([...list], [4]);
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

async function testObjectPoolZeroAutoReleaseIntervalDisablesFrameSweep(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const pool = objectPoolModule.createSingleSpawnObjectPool(DummyPooledObject, "zero-auto-release", 0, 10, 0, 0);
    const object = new DummyPooledObject();
    object.init({ id: "pooled-target" }, "pooled");
    object.lastUseTime = 0;
    pool.register(object, false);

    (pool as any).update(0, 999);

    assert.equal(pool.count, 1);
    assert.equal(pool.canReleaseCount, 1);

    pool.releaseAllUnused();
    assert.equal(pool.count, 0);
}

async function testObjectPoolReleaseUsesSortedCandidates(): Promise<void> {
    const objectPoolModule = new FLObjectPoolModule();
    const pool = objectPoolModule.createSingleSpawnObjectPool(DummyPooledObject, "sorted-release", 0, 10, Number.MAX_SAFE_INTEGER, 0);
    const lowPriorityOld = new DummyPooledObject();
    const lowPriorityNew = new DummyPooledObject();
    const highPriorityOld = new DummyPooledObject();

    lowPriorityOld.init({ id: "low-old" }, "same", false, 1);
    lowPriorityNew.init({ id: "low-new" }, "same", false, 1);
    highPriorityOld.init({ id: "high-old" }, "same", false, 5);
    lowPriorityOld.lastUseTime = 10;
    lowPriorityNew.lastUseTime = 20;
    highPriorityOld.lastUseTime = 1;

    pool.register(lowPriorityNew, false);
    pool.register(highPriorityOld, false);
    pool.register(lowPriorityOld, false);
    pool.release(2);

    assert.equal(pool.count, 1);
    assert.equal(pool.canSpawn("same"), true);
    assert.equal(pool.spawn("same"), highPriorityOld);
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
    assert.equal(stableState.enterCount, 1);
    assert.equal(stableState.exitCount, 0);

    assert.throws(() => {
        stableState.changeTo(fsm, ThrowOnEnterChangeState);
    }, /change enter failure/);
    assert.equal(fsm.currentState, stableState);
    assert.equal(fsm.currentStateTime, 1.5);
    assert.equal(stableState.enterCount, 2);
    assert.equal(stableState.exitCount, 1);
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

async function testProcedureDiagnosticsSnapshotTracksRunningState(): Promise<void> {
    const fsmModule = new FsmModule();
    const procedureModule = new ProcedureModule();

    assert.deepEqual(procedureModule.dumpDiagnosticsSnapshot(), {
        currentProcedureName: null,
        currentProcedureStayTime: 0,
        initialized: false,
        procedureCount: 0,
        procedures: [],
        running: false
    });

    procedureModule.initialize(fsmModule, new DummyProcedureA(), new DummyProcedureB());

    const initializedSnapshot = procedureModule.dumpDiagnosticsSnapshot();
    assert.equal(initializedSnapshot.initialized, true);
    assert.equal(initializedSnapshot.running, false);
    assert.equal(initializedSnapshot.currentProcedureName, null);
    assert.equal(initializedSnapshot.currentProcedureStayTime, 0);
    assert.equal(initializedSnapshot.procedureCount, 2);
    assert.deepEqual(initializedSnapshot.procedures.map((item) => item.name), ["DummyProcedureA", "DummyProcedureB"]);
    assert.equal(initializedSnapshot.procedures.some((item) => item.current), false);

    procedureModule.startProcedure(DummyProcedureB);
    procedureModule.update(0.25, 0.25);

    const runningSnapshot = procedureModule.dumpDiagnosticsSnapshot();
    assert.equal(runningSnapshot.initialized, true);
    assert.equal(runningSnapshot.running, true);
    assert.equal(runningSnapshot.currentProcedureName, "DummyProcedureB");
    assert.equal(runningSnapshot.currentProcedureStayTime, 0.25);
    assert.equal(runningSnapshot.procedureCount, 2);
    assert.equal(runningSnapshot.procedures.find((item) => item.name === "DummyProcedureB")?.current, true);
    assert.equal(runningSnapshot.procedures.find((item) => item.name === "DummyProcedureA")?.current, false);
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

async function testProcedureReinitializeDestroyFailureClearsRemovedFsmState(): Promise<void> {
    ReferencePool.clearAll();

    const fsmModule = new FsmModule();
    const procedureModule = new ProcedureModule();

    procedureModule.initialize(fsmModule, new ThrowOnDestroyProcedure());
    procedureModule.startProcedure(ThrowOnDestroyProcedure);

    assert.throws(() => {
        procedureModule.initialize(fsmModule, new DummyProcedureB());
    }, /procedure destroy failure/);

    assert.equal(fsmModule.count, 0);
    assert.throws(() => {
        procedureModule.startProcedure(DummyProcedureB);
    }, /initialize procedure first/);
    assert.throws(() => {
        void procedureModule.currentProcedure;
    }, /initialize procedure first/);

    const info = ReferencePool.getAllReferencePoolInfos().find(item => item.referenceType === Fsm);
    assert.equal(info?.usingReferenceCount ?? 0, 0);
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

async function testFrameworkLaunchCreateModuleRollsBackOnInitFailure(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    LaunchThrowingInitModule.constructorCount = 0;
    LaunchThrowingInitModule.initCount = 0;
    LaunchThrowingInitModule.destroyCount = 0;

    assert.throws(() => {
        FLFrameworkLaunch.getModule(LaunchThrowingInitModule);
    }, /launch init failure/);

    assert.equal(LaunchThrowingInitModule.constructorCount, 1);
    assert.equal(LaunchThrowingInitModule.initCount, 1);
    assert.equal(LaunchThrowingInitModule.destroyCount, 1);

    assert.throws(() => {
        FLFrameworkLaunch.getModule(LaunchThrowingInitModule);
    }, /launch init failure/);

    assert.equal(LaunchThrowingInitModule.constructorCount, 2);
    assert.equal(LaunchThrowingInitModule.initCount, 2);
    assert.equal(LaunchThrowingInitModule.destroyCount, 2);

    FLFrameworkLaunch.shutdown();
}

async function testFrameworkLaunchTryGetModuleDoesNotCreateModule(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    LaunchTrackingDestroyModule.constructorCount = 0;

    assert.equal(FLFrameworkLaunch.tryGetModule(LaunchTrackingDestroyModule), null);
    assert.equal(FLFrameworkLaunch.hasModule(LaunchTrackingDestroyModule), false);
    assert.equal(LaunchTrackingDestroyModule.constructorCount, 0);
    assert.equal(FLFrameworkLaunch.dumpModuleDiagnosticsSnapshot().moduleCount, 0);

    const module = FLFrameworkLaunch.getModule(LaunchTrackingDestroyModule);
    assert.equal(FLFrameworkLaunch.tryGetModule(LaunchTrackingDestroyModule), module);
    assert.equal(FLFrameworkLaunch.hasModule(LaunchTrackingDestroyModule), true);
    assert.equal(LaunchTrackingDestroyModule.constructorCount, 1);

    const snapshot = FLFrameworkLaunch.dumpModuleDiagnosticsSnapshot();
    assert.equal(snapshot.moduleCount, 1);
    assert.equal(snapshot.modules[0].name, "LaunchTrackingDestroyModule");

    FLFrameworkLaunch.shutdown();
}

async function testRuntimeDiagnosticsModuleCapturesDefaultStateWithoutCreatingModules(): Promise<void> {
    FLFrameworkLaunch.shutdown();

    const diagnosticsModule = FLFrameworkLaunch.getModule(RuntimeDiagnosticsModule);
    const snapshot = diagnosticsModule.captureSnapshot({ activeAssetsOnly: true, includeAssetHistory: false });
    const sectionIds = snapshot.sections.map((section) => section.id).sort((a, b) => a.localeCompare(b));

    assert.deepEqual(sectionIds, ["asset", "entity", "framework", "network", "objectPool", "procedure", "ui"]);
    assert.equal(snapshot.issues.length, 0);
    assert.equal(diagnosticsModule.providerCount, 7);
    assert.equal(snapshot.framework.moduleCount, 1);
    assert.equal(snapshot.framework.modules[0].name, "RuntimeDiagnosticsModule");
    assert.equal(FLFrameworkLaunch.hasModule(FLAssetModule), false);
    assert.equal(FLFrameworkLaunch.hasModule(UIModule), false);
    assert.equal(FLFrameworkLaunch.hasModule(EntityModule), false);
    assert.equal(FLFrameworkLaunch.hasModule(NetworkModule), false);
    assert.equal(FLFrameworkLaunch.hasModule(FLObjectPoolModule), false);
    assert.equal(FLFrameworkLaunch.hasModule(ProcedureModule), false);

    const assetSection = snapshot.sections.find((section) => section.id === "asset");
    const procedureSection = snapshot.sections.find((section) => section.id === "procedure");
    assert.equal((assetSection?.data as { initialized: boolean } | undefined)?.initialized, false);
    assert.equal((procedureSection?.data as { initialized: boolean } | undefined)?.initialized, false);

    FLFrameworkLaunch.shutdown();
}

async function testRuntimeDiagnosticsModuleCapturesCreatedModules(): Promise<void> {
    FLFrameworkLaunch.shutdown();

    FLFrameworkLaunch.getModule(FLAssetModule);
    FLFrameworkLaunch.getModule(FLObjectPoolModule);
    FLFrameworkLaunch.getModule(UIModule);
    FLFrameworkLaunch.getModule(EntityModule);
    FLFrameworkLaunch.getModule(NetworkModule);
    const diagnosticsModule = FLFrameworkLaunch.getModule(RuntimeDiagnosticsModule);

    const snapshot = diagnosticsModule.captureSnapshot();
    assert.equal(snapshot.issues.length, 0);
    assert.equal(snapshot.framework.moduleCount, 6);

    const assetSection = snapshot.sections.find((section) => section.id === "asset");
    const uiSection = snapshot.sections.find((section) => section.id === "ui");
    const entitySection = snapshot.sections.find((section) => section.id === "entity");
    const networkSection = snapshot.sections.find((section) => section.id === "network");
    const objectPoolSection = snapshot.sections.find((section) => section.id === "objectPool");
    const procedureSection = snapshot.sections.find((section) => section.id === "procedure");

    assert.equal((assetSection?.data as { summary: { assetCount: number } } | undefined)?.summary.assetCount, 0);
    assert.equal((uiSection?.data as { uiGroupCount: number } | undefined)?.uiGroupCount, 0);
    assert.equal((entitySection?.data as { entityGroupCount: number } | undefined)?.entityGroupCount, 0);
    assert.equal((networkSection?.data as { channelCount: number } | undefined)?.channelCount, 0);
    assert.equal((objectPoolSection?.data as { poolCount: number } | undefined)?.poolCount, 0);
    assert.equal((procedureSection?.data as { initialized: boolean } | undefined)?.initialized, false);

    FLFrameworkLaunch.shutdown();
}

async function testRuntimeDiagnosticsProviderFailureIsCapturedAsIssue(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    const diagnosticsModule = new RuntimeDiagnosticsModule();
    diagnosticsModule.init();

    assert.equal(diagnosticsModule.registerProvider({
        id: "broken",
        capture() {
            throw new Error("broken provider");
        }
    }), true);

    const snapshot = diagnosticsModule.captureSnapshot();
    assert.equal(snapshot.issues.length, 1);
    assert.equal(snapshot.issues[0].source, "broken");
    assert.match(snapshot.issues[0].message, /broken provider/);

    diagnosticsModule.destroy();
}

async function testRuntimeDiagnosticsAggregatesProviderIssues(): Promise<void> {
    const diagnosticsModule = new RuntimeDiagnosticsModule();
    diagnosticsModule.init();

    try {
        assert.equal(diagnosticsModule.registerProvider({
            id: "issue-source",
            title: "Issue Source",
            capture(context) {
                return {
                    capturedAt: context.capturedAt,
                    data: { value: 1 },
                    id: "issue-source",
                    issues: [
                        {
                            details: { id: 7 },
                            id: "issue-source.warning",
                            message: "diagnostic warning",
                            severity: "warning",
                            source: "IssueSource",
                            timestamp: context.capturedAt
                        }
                    ],
                    title: "Issue Source"
                };
            }
        }), true);

        const snapshot = diagnosticsModule.captureSnapshot();
        assert.ok(snapshot.issues.some((issue) => issue.id === "issue-source.warning"));
        assert.ok(snapshot.sections.some((section) => section.id === "issue-source" && section.issues?.length === 1));
    } finally {
        diagnosticsModule.destroy();
    }
}

async function testRuntimeProfilerCapturesFrameStatsAndLogs(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    FLLogger.clearLogSinks();

    try {
        const profilerModule = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
        profilerModule.configure({
            healthThresholds: {
                warnDrawCalls: 5,
                warnTriangles: 20
            },
            maxFrameSamples: 3,
            maxTrendSamples: 2,
            maxLogEntries: 3,
            slowFrameThresholdMs: 20
        });

        profilerModule.recordFrame(1 / 60);
        profilerModule.recordFrame(0.025);
        profilerModule.recordFrame(0.1);
        profilerModule.recordFrame(0.016);

        FLLogger.info("profiler-info");
        FLLogger.warn("profiler-warn");
        FLLogger.error("profiler-error");
        FLLogger.debug("profiler-debug");

        const snapshot = profilerModule.captureSnapshot({
            logOptions: {
                limit: 10,
                reverse: true
            }
        });

        assert.equal(snapshot.frame.sampleCount, 3);
        assert.equal(snapshot.frame.slowFrameCount, 2);
        assert.equal(snapshot.logSummary.totalCount, 3);
        assert.equal(snapshot.logSummary.warnCount, 1);
        assert.equal(snapshot.logSummary.errorCount, 1);
        assert.equal(snapshot.logs.length, 3);
        assert.equal(snapshot.logs[0].level, "debug");
        assert.match(snapshot.logs[0].text, /profiler-debug/);
        assert.equal(snapshot.diagnostics, null);
        assert.equal(snapshot.render.supported, false);
        assert.equal(snapshot.health.severity, "error");
        assert.ok(snapshot.health.alerts.some((alert) => alert.source === "Log"));
        assert.equal(snapshot.trends.length, 1);
        assert.equal(snapshot.trends[0].warnLogCount, 1);
        assert.equal(snapshot.trends[0].errorLogCount, 1);
        assert.equal(snapshot.trends[0].resourceCount, 0);

        profilerModule.setRenderSampler({
            captureRenderStats: () => ({
                batches: 6,
                bufferMemoryBytes: 2048,
                counterMap: {
                    frame: {
                        label: "Frame",
                        name: "frame",
                        source: "test-render-sampler",
                        unit: "ms",
                        value: 16.7
                    }
                },
                counters: [
                    {
                        label: "Frame",
                        name: "frame",
                        source: "test-render-sampler",
                        unit: "ms",
                        value: 16.7
                    }
                ],
                drawCalls: 7,
                gpuFrameMs: 5.5,
                instances: 2,
                materialCount: 3,
                nodeCount: 11,
                source: "test-render-sampler",
                shaderCount: 2,
                supported: true,
                textureMemoryBytes: 4096,
                triangles: 30,
                vertices: 90
            })
        });
        const renderSnapshot = profilerModule.captureSnapshot();
        assert.equal(renderSnapshot.render.supported, true);
        assert.equal(renderSnapshot.render.drawCalls, 7);
        assert.equal(renderSnapshot.render.batches, 6);
        assert.equal(renderSnapshot.render.triangles, 30);
        assert.equal(renderSnapshot.render.vertices, 90);
        assert.equal(renderSnapshot.render.nodeCount, 11);
        assert.equal(renderSnapshot.render.materialCount, 3);
        assert.equal(renderSnapshot.render.shaderCount, 2);
        assert.equal(renderSnapshot.render.gpuFrameMs, 5.5);
        assert.equal(renderSnapshot.render.counters?.[0]?.name, "frame");
        assert.equal(RuntimeProfilerModule.findRenderCounter(renderSnapshot, "frame")?.value, 16.7);
        assert.equal(RuntimeProfilerModule.findRenderCounter(renderSnapshot.render, "missing"), null);
        assert.ok(renderSnapshot.health.alerts.some((alert) => alert.source === "Render"));
        assert.equal(renderSnapshot.trends.length, 2);

        const diagnosticSnapshot = profilerModule.captureSnapshot({ includeDiagnostics: true });
        assert.ok(diagnosticSnapshot.diagnostics);
        assert.ok(diagnosticSnapshot.diagnostics!.sections.some((section) => section.id === "framework"));

        profilerModule.clearLogs();
        assert.equal(profilerModule.captureSnapshot().logSummary.totalCount, 0);
    } finally {
        FLFrameworkLaunch.shutdown();
        FLLogger.clearLogSinks();
        FLLogger.setLogger();
    }
}

async function testRuntimeProfilerTimelineAndResourceAttribution(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    FLLogger.clearLogSinks();

    try {
        const profilerModule = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
        profilerModule.configure({
            maxLogEntries: 10,
            maxResourceAttributions: 2,
            maxTimelineEvents: 3
        });

        assert.equal(profilerModule.recordTimelineEvent({ category: "", name: "" }), null);
        profilerModule.recordTimelineEvent({
            category: "ui",
            data: { uiId: 1 },
            name: "open-home",
            ownerId: "home",
            ownerType: "ui",
            source: "UIModule",
            tags: ["page"],
            timestamp: 1000
        });
        profilerModule.recordTimelineEvent({
            category: "asset",
            correlationId: "boot",
            durationMs: 12,
            name: "load-bundle",
            severity: "warning",
            source: "FLAssetModule"
        });
        FLLogger.error("timeline-error");
        profilerModule.recordTimelineEvent({
            category: "network",
            name: "connect",
            source: "NetworkModule"
        });

        const timeline = profilerModule.getTimelineEvents({ limit: 10 });
        assert.equal(timeline.length, 3);
        assert.equal(timeline[0].category, "asset");
        assert.equal(timeline.some((event) => event.category === "ui"), false);
        const reverseErrors = profilerModule.getTimelineEvents({ reverse: true, severities: ["error"] });
        assert.equal(reverseErrors.length, 1);
        assert.equal(reverseErrors[0].category, "log");
        assert.equal(reverseErrors[0].data?.text, "timeline-error");

        profilerModule.upsertResourceAttribution({
            dependencies: ["bundle:main"],
            gpuMemoryBytes: 2048,
            id: "asset:texture-home",
            key: "textures/home",
            kind: "texture",
            ownerId: "home",
            ownerType: "ui",
            sizeBytes: 1024,
            source: "FLAssetModule",
            tags: ["home"]
        });
        profilerModule.upsertResourceAttribution({
            dependencies: ["asset:texture-home"],
            id: "asset:prefab-home",
            key: "ui/home",
            kind: "prefab",
            ownerId: "home",
            ownerName: "Home",
            ownerType: "ui",
            sizeBytes: 512,
            source: "FLAssetModule"
        });
        profilerModule.upsertResourceAttribution({
            id: "asset:audio-click",
            key: "audio/click",
            kind: "audio",
            ownerType: "system",
            sizeBytes: 128,
            source: "FLAssetModule"
        });
        profilerModule.upsertResourceAttribution({
            dependencies: ["asset:texture-home", "bundle:main"],
            gpuMemoryBytes: 256,
            id: "asset:prefab-home",
            key: "ui/home",
            kind: "prefab",
            ownerId: "home",
            ownerName: "Home",
            ownerType: "ui",
            sizeBytes: 768,
            source: "FLAssetModule"
        });

        const uiResources = profilerModule.getResourceAttributions({ ownerTypes: ["ui"] });
        assert.equal(uiResources.length, 1);
        assert.equal(uiResources[0].id, "asset:prefab-home");
        assert.equal(uiResources[0].sizeBytes, 768);
        assert.equal(uiResources[0].dependencies?.length, 2);
        assert.equal(profilerModule.removeResourceAttribution("asset:audio-click"), true);

        const snapshot = profilerModule.captureSnapshot({
            resourceOptions: {
                ownerTypes: ["ui"]
            },
            timelineOptions: {
                categories: ["log"]
            }
        });
        assert.equal(snapshot.timeline.length, 1);
        assert.equal(snapshot.timelineSummary.totalCount, 3);
        assert.equal(snapshot.timelineSummary.errorCount, 1);
        assert.equal(snapshot.resources.length, 1);
        assert.equal(snapshot.resourceSummary.totalCount, 1);
        assert.equal(snapshot.resourceSummary.totalSizeBytes, 768);
        assert.equal(snapshot.resourceSummary.totalGpuMemoryBytes, 256);
        assert.equal(snapshot.resourceSummary.dependencyCount, 2);
        assert.equal(snapshot.settings.maxTimelineEvents, 3);
        assert.equal(snapshot.settings.maxResourceAttributions, 2);
        assert.equal(snapshot.trends[snapshot.trends.length - 1].resourceCount, 1);
        assert.equal(snapshot.trends[snapshot.trends.length - 1].resourceSizeBytes, 768);
        assert.equal(snapshot.trends[snapshot.trends.length - 1].resourceGpuMemoryBytes, 256);

        profilerModule.clearTimelineEvents();
        profilerModule.clearResourceAttributions();
        const clearedSnapshot = profilerModule.captureSnapshot();
        assert.equal(clearedSnapshot.timelineSummary.totalCount, 0);
        assert.equal(clearedSnapshot.resourceSummary.totalCount, 0);
    } finally {
        FLFrameworkLaunch.shutdown();
        FLLogger.clearLogSinks();
        FLLogger.setLogger();
    }
}

async function testRuntimeProfilerTraceSinkRegistry(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    FLLogger.clearLogSinks();

    try {
        recordRuntimeProfilerTimelineEvent({
            category: "custom",
            name: "before-profiler"
        });

        const profilerModule = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
        profilerModule.configure({
            maxResourceAttributions: 10,
            maxTimelineEvents: 10
        });

        recordRuntimeProfilerTimelineEvent({
            category: "asset",
            data: {
                assetKey: "runtime-profiler-auto"
            },
            name: "asset.auto-trace",
            ownerId: "runtime-profiler-auto",
            ownerType: "asset",
            source: "test"
        });
        upsertRuntimeProfilerResourceAttribution({
            id: "trace:runtime-profiler-auto",
            key: "runtime-profiler-auto",
            kind: "asset",
            ownerId: "test-owner",
            ownerType: "test",
            source: "test"
        });

        assert.equal(profilerModule.getTimelineEvents({ searchText: "auto-trace" }).length, 1);
        assert.equal(profilerModule.getResourceAttributions({ searchText: "runtime-profiler-auto" }).length, 1);

        removeRuntimeProfilerResourceAttribution("trace:runtime-profiler-auto");
        assert.equal(profilerModule.getResourceAttributions({ searchText: "runtime-profiler-auto" }).length, 0);

        const assetModule = FLFrameworkLaunch.getModule(FLAssetModule);
        assetModule.registerRuntimeAsset("runtime-profiler-auto-asset", {});
        assert.equal(profilerModule.getTimelineEvents({ searchText: "runtime.registered" }).length, 1);
        assert.equal(profilerModule.getResourceAttributions({ searchText: "runtime-profiler-auto-asset" }).length, 1);

        FLFrameworkLaunch.shutdown();
        recordRuntimeProfilerTimelineEvent({
            category: "custom",
            name: "after-profiler-destroy"
        });
        upsertRuntimeProfilerResourceAttribution({
            id: "trace:after-profiler-destroy",
            key: "after-profiler-destroy",
            kind: "custom"
        });
    } finally {
        FLFrameworkLaunch.shutdown();
        FLLogger.clearLogSinks();
        FLLogger.setLogger();
    }
}

async function testRuntimeProfilerMemorySamplerAndReport(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    FLLogger.clearLogSinks();

    try {
        const profilerModule = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
        let memoryCaptureCount = 0;
        profilerModule.configure({
            maxLogEntries: 20,
            maxResourceAttributions: 20,
            maxTimelineEvents: 20,
            maxTrendSamples: 20
        });
        profilerModule.configureMonitor({
            minSustainedTrendWindowMs: 0,
            rules: {
                errorSustainedMemoryGrowthBytes: 64 * 1024,
                warnSustainedMemoryGrowthBytes: 8 * 1024
            }
        });
        profilerModule.setRenderSampler({
            captureRenderStats: () => ({
                bufferMemoryBytes: 2 * 1024,
                drawCalls: 12,
                source: "test-render",
                supported: true,
                textureMemoryBytes: 4 * 1024,
                triangles: 300,
                vertices: 900
            })
        });
        profilerModule.setMemorySampler({
            captureMemoryStats: (context) => {
                const growthStep = memoryCaptureCount++;
                assert.equal(context.render.textureMemoryBytes, 4 * 1024);
                return {
                    audioMemoryBytes: 512,
                    bufferMemoryBytes: context.render.bufferMemoryBytes,
                    gpuMemoryBytes: (6 + growthStep * 2) * 1024,
                    nativeMemoryBytes: 3 * 1024,
                    notes: ["host memory ready"],
                    source: "test-memory",
                    supported: true,
                    textureMemoryBytes: context.render.textureMemoryBytes,
                    totalMemoryBytes: 64 * 1024,
                    usedJSHeapSize: (8 + growthStep * 6) * 1024,
                    usedMemoryBytes: (18 + growthStep * 8) * 1024
                };
            }
        });

        profilerModule.recordFrame(1 / 60);
        FLLogger.warn("profiler report warning");
        profilerModule.upsertResourceAttribution({
            gpuMemoryBytes: 6 * 1024,
            id: "texture:test-report",
            key: "texture/test-report",
            kind: "texture",
            ownerId: "report",
            ownerType: "test",
            sizeBytes: 2 * 1024,
            source: "test"
        });

        const snapshot = profilerModule.captureSnapshot({
            logOptions: { limit: 5 },
            resourceOptions: { limit: 5 }
        });
        assert.equal(snapshot.memory.source.includes("test-memory"), true);
        assert.equal(snapshot.memory.usedMemoryBytes, 18 * 1024);
        assert.equal(snapshot.memory.gpuMemoryBytes, 6 * 1024);
        assert.equal(snapshot.memory.textureMemoryBytes, 4 * 1024);
        assert.equal(snapshot.memory.bufferMemoryBytes, 2 * 1024);
        assert.equal(snapshot.memory.audioMemoryBytes, 512);
        assert.equal(snapshot.trends.length, 1);
        assert.equal(snapshot.trends[0].jsMemoryBytes, 8 * 1024);
        assert.equal(snapshot.trends[0].gpuMemoryBytes, 6 * 1024);
        assert.equal(snapshot.trends[0].resourceCount, 1);

        const report = profilerModule.createReport({
            logOptions: { limit: 5 },
            maxLogLines: 2,
            resourceOptions: { limit: 5 },
            title: "Profiler Test Report"
        });
        assert.equal(report.title, "Profiler Test Report");
        assert.equal(report.text.includes("Memory:"), true);
        assert.equal(report.text.includes("Texture"), true);
        assert.equal(report.text.includes("Recent Logs:"), true);
        assert.equal(report.text.includes("profiler report warning"), true);
        assert.equal(report.text.includes("texture:test-report"), true);
        assert.equal(profilerModule.exportReportText({ title: "Profiler Text" }).startsWith("Profiler Text"), true);

        for (let index = 0; index < 5; index++) {
            profilerModule.captureSnapshot({
                includeDiagnostics: false,
                logOptions: { limit: 5 },
                resourceOptions: { limit: 5 }
            });
        }
        const sustainedInspector = profilerModule.captureInspectorSnapshot({ includeDiagnostics: false });
        assert.equal(
            sustainedInspector.ruleResults.some((result) =>
                result.id === "memory.sustained_growth"
                && result.severity !== "ok"
                && (result.trend?.delta ?? 0) > 0
            ),
            true
        );
    } finally {
        FLFrameworkLaunch.shutdown();
        FLLogger.clearLogSinks();
        FLLogger.setLogger();
    }
}

async function testRuntimeProfilerCapturesFrameworkInspectorSnapshot(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    FLLogger.clearLogSinks();

    try {
        const profilerModule = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
        profilerModule.configure({
            maxLogEntries: 20,
            maxResourceAttributions: 20,
            maxTimelineEvents: 20
        });
        const monitorSettings = profilerModule.configureMonitor({
            maxLogLines: 6,
            maxPanelLines: 12,
            minSustainedTrendWindowMs: 0,
            panelRefreshIntervalMs: 250,
            rules: {
                warnSustainedResourceGrowthCount: 2,
                warnSustainedResourceMemoryGrowthBytes: 1024,
                warnLogCount: 1,
                warnResourceGrowthCount: 1,
                warnResourceCount: 1,
                warnResourceMemoryBytes: 1024
            }
        });
        assert.equal(monitorSettings.monitor.panelRefreshIntervalMs, 250);
        assert.equal(profilerModule.getMonitorOptions().rules.warnLogCount, 1);
        const controlSnapshot = profilerModule.captureControlSnapshot();
        assert.equal(controlSnapshot.items.some((item) => item.key === "monitor.samplingIntervalMs"), true);
        assert.equal(controlSnapshot.actions.some((action) => action.kind === "toggle"), true);
        assert.equal(controlSnapshot.actions.some((action) => action.id === "controls.toggleMonitor" && action.targetKey === "monitor.enabled"), true);
        FLFrameworkLaunch.getModule(FLAssetModule);
        FLFrameworkLaunch.getModule(FLObjectPoolModule);
        FLFrameworkLaunch.getModule(UIModule);
        profilerModule.setRenderSampler({
            captureRenderStats: () => ({
                batches: 10,
                cpuFrameMs: 9.1,
                drawCalls: 18,
                gpuFrameMs: 3.4,
                materialCount: 5,
                nodeCount: 24,
                source: "test-render",
                shaderCount: 4,
                supported: true,
                textureMemoryBytes: 1024,
                triangles: 1200,
                vertices: 3600
            })
        });
        profilerModule.recordFrame(1 / 60);
        FLLogger.warn("inspector warning token=abc", { password: "secret" });
        profilerModule.recordTimelineEvent({
            category: "ui",
            name: "open",
            ownerId: "100",
            ownerType: "ui",
            source: "test"
        });
        profilerModule.upsertResourceAttribution({
            id: "asset:inspector",
            key: "assets/inspector",
            kind: "asset",
            ownerId: "100",
            ownerType: "ui",
            sizeBytes: 2048,
            source: "test"
        });

        const inspector = profilerModule.captureInspectorSnapshot({
            logOptions: { limit: 10 },
            maxLogLines: 4,
            maxPanelLines: 16,
            resourceOptions: { limit: 10 },
            timelineOptions: { limit: 10 },
            title: "Runtime Inspector Test"
        });
        const panelIds = new Set(inspector.panels.map((panel) => panel.id));

        assert.equal(inspector.title, "Runtime Inspector Test");
        assert.equal(inspector.snapshot.diagnostics != null, true);
        assert.equal(panelIds.has("overview"), true);
        assert.equal(panelIds.has("incidents"), true);
        assert.equal(panelIds.has("controls"), true);
        assert.equal(panelIds.has("rules"), true);
        assert.equal(panelIds.has("performance"), true);
        assert.equal(panelIds.has("memory"), true);
        assert.equal(panelIds.has("resources"), true);
        assert.equal(panelIds.has("timeline"), true);
        assert.equal(panelIds.has("logs"), true);
        assert.equal(panelIds.has("framework"), true);
        assert.equal(panelIds.has("ui"), true);
        assert.equal(panelIds.has("entity"), true);
        assert.equal(panelIds.has("network"), true);
        assert.equal(panelIds.has("objectPool"), true);
        assert.equal(panelIds.has("issues"), true);
        assert.equal(inspector.panelCount, inspector.panels.length);
        assert.equal(inspector.text.includes("Runtime Inspector Test"), true);
        assert.equal(inspector.text.includes("Rules"), true);
        assert.equal(inspector.text.includes("inspector warning"), true);
        assert.equal(inspector.text.includes("token=abc"), false);
        assert.equal(inspector.text.includes("secret"), false);
        assert.equal(inspector.text.includes("asset:inspector"), true);
        assert.equal(inspector.incidents.some((incident) => incident.id === "rule:logs:logs.warning_count" && incident.severity === "warning"), true);
        assert.equal(inspector.incidents.some((incident) => incident.panelIds.includes("logs") && incident.recommendedActions.length > 0), true);
        assert.equal(inspector.panels.find((panel) => panel.id === "incidents")?.lines.some((line) => line.includes("Evidence:")), true);
        assert.equal(inspector.ruleResults.some((result) => result.id === "logs.warning_count" && result.severity === "warning"), true);
        assert.equal(inspector.ruleResults.some((result) => result.id === "resources.cpu_memory" && result.severity === "warning"), true);
        assert.equal(inspector.panels.find((panel) => panel.id === "performance")?.entries.some((entry) => entry.name === "drawCalls"), true);
        assert.equal(inspector.panels.find((panel) => panel.id === "performance")?.entries.some((entry) => entry.name === "nodeCount"), true);
        assert.equal(inspector.panels.find((panel) => panel.id === "performance")?.visuals?.some((visual) => visual.kind === "sparkline"), true);
        assert.equal(inspector.panels.find((panel) => panel.id === "memory")?.visuals?.some((visual) => visual.id === "memory.trend" && (visual.legend?.length ?? 0) >= 4 && Boolean(visual.description)), true);
        assert.equal(inspector.panels.find((panel) => panel.id === "resources")?.visuals?.some((visual) => visual.kind === "resourceGraph" && (visual.legend?.length ?? 0) >= 3 && Boolean(visual.description) && (visual.nodes?.length ?? 0) > 0 && (visual.edges?.length ?? 0) > 0), true);
        assert.equal(inspector.panels.find((panel) => panel.id === "logs")?.actions?.some((action) => action.kind === "copyReport"), true);
        assert.equal(inspector.panels.find((panel) => panel.id === "logs")?.actions?.some((action) => action.kind === "copyBundle"), true);
        assert.equal(inspector.panels.find((panel) => panel.id === "logs")?.visuals?.some((visual) => visual.kind === "logList"), true);
        assert.equal(inspector.panels.find((panel) => panel.id === "controls")?.actions?.some((action) => action.kind === "toggle"), true);
        assert.equal(inspector.panels.find((panel) => panel.id === "framework")?.lines.some((line) => line.includes("模块链路")), true);
        assert.equal(inspector.panels.find((panel) => panel.id === "asset")?.lines.some((line) => line.includes("资源大盘")), true);
        assert.equal(inspector.panels.find((panel) => panel.id === "ui")?.lines.some((line) => line.includes("UI 状态")), true);
        assert.equal(profilerModule.exportInspectorText({ title: "Inspector Text" }).startsWith("Inspector Text"), true);

        for (let index = 0; index < 6; index++) {
            profilerModule.upsertResourceAttribution({
                id: `asset:inspector-${index + 2}`,
                key: `assets/inspector-${index + 2}`,
                kind: "asset",
                ownerId: "100",
                ownerType: "ui",
                sizeBytes: 256 + index * 128,
                source: "test"
            });
            profilerModule.captureInspectorSnapshot({ includeDiagnostics: false });
        }
        profilerModule.upsertResourceAttribution({
            id: "asset:inspector-final",
            key: "assets/inspector-final",
            kind: "asset",
            ownerId: "100",
            ownerType: "ui",
            sizeBytes: 1536,
            source: "test"
        });
        const growthInspector = profilerModule.captureInspectorSnapshot({ includeDiagnostics: false });
        assert.equal(growthInspector.ruleResults.some((result) => result.id === "resources.count_growth" && result.severity === "warning"), true);
        assert.equal(growthInspector.ruleResults.some((result) => result.id === "resources.sustained_count_growth" && result.severity === "warning"), true);
        assert.equal(growthInspector.ruleResults.some((result) => result.id === "resources.sustained_cpu_memory_growth" && result.severity === "warning"), true);

        profilerModule.configureMonitor({ enabled: false });
        const disabledInspector = profilerModule.captureInspectorSnapshot({ includeDiagnostics: false });
        assert.equal(disabledInspector.ruleResults[0]?.id, "monitor.disabled");
    } finally {
        FLFrameworkLaunch.shutdown();
        FLLogger.clearLogSinks();
        FLLogger.setLogger();
    }
}

async function testRuntimeProfilerBuildsInspectorViewModel(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    FLLogger.clearLogSinks();

    try {
        const profilerModule = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
        profilerModule.recordFrame(1 / 60);
        FLLogger.warn("view-model warning searchable-marker");
        FLLogger.error("view-model error fatal-marker");

        const inspector = profilerModule.captureInspectorSnapshot({
            logOptions: { limit: 10, reverse: true },
            maxLogLines: 10,
            maxPanelLines: 80,
            title: "Inspector View Test"
        });
        const logsView = createRuntimeProfilerInspectorView(inspector, {
            filter: "warning",
            pageIndex: 0,
            pageSize: 2,
            panelId: "logs",
            searchText: "view-model",
            wrapColumn: 36
        });

        assert.equal(logsView.title, "Inspector View Test");
        assert.equal(logsView.selectedPanelId, "logs");
        assert.equal(logsView.tabs.some((tab) => tab.id === "logs" && tab.selected), true);
        assert.equal(logsView.page.pageSize, 2);
        assert.equal(logsView.page.pageCount >= 1, true);
        assert.equal(logsView.page.renderedLineCount >= logsView.page.visibleLineCount, true);
        assert.equal(logsView.page.lines.some((line) => line.toLowerCase().includes("view-model")), true);
        assert.equal(logsView.copyText.includes("Inspector View Test"), true);
        assert.equal(logsView.copyText.includes("search=view-model"), true);
        assert.equal(logsView.actions.some((action) => action.kind === "copyReport"), true);
        assert.equal(logsView.filterHints.includes("warning"), true);

        const memoryView = createRuntimeProfilerInspectorView(inspector, {
            includePanelHeader: true,
            panelId: "memory",
            pageSize: 20
        });
        assert.equal(memoryView.visuals.some((visual) => visual.id === "memory.trend" && (visual.legend?.length ?? 0) >= 4), true);
        assert.equal(memoryView.page.lines.some((line) => line.includes("Visuals") || line.includes("Used")), true);

        const methodView = profilerModule.captureInspectorView({
            filter: "error",
            maxLogLines: 10,
            maxPanelLines: 80,
            pageSize: 5,
            panelId: "logs",
            searchText: "fatal-marker",
            title: "Inspector View Method"
        });
        assert.equal(methodView.selectedPanelId, "logs");
        assert.equal(methodView.copyText.includes("fatal-marker"), true);
        assert.equal(methodView.page.lines.some((line) => line.toLowerCase().includes("error") || line.includes("No matching")), true);

        const fallbackView = createRuntimeProfilerInspectorView(inspector, { panelId: "missing-panel" });
        assert.equal(fallbackView.selectedPanelId, inspector.panels[0]?.id ?? null);
        assert.equal(typeof profilerSubpathExports.createRuntimeProfilerInspectorView, "function");
        assert.equal("createRuntimeProfilerInspectorView" in (frameworkExports as Record<string, unknown>), false);
    } finally {
        FLFrameworkLaunch.shutdown();
        FLLogger.clearLogSinks();
        FLLogger.setLogger();
    }
}

async function testRuntimeProfilerExecutesInspectorActionsAndHostAdapterContract(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    FLLogger.clearLogSinks();

    try {
        const profilerModule = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
        let renderCaptureCount = 0;
        let memoryCaptureCount = 0;
        let hostActionCount = 0;

        profilerModule.setHostAdapter({
            captureEnvironmentInfo: () => ({
                buildType: "test",
                engine: "test-engine",
                engineVersion: "1.0.0",
                gfxAPI: "mock-gfx",
                metadata: {
                    shard: "regression"
                },
                platform: "test-platform",
                renderer: "mock-renderer",
                runtime: "node"
            }),
            captureMemoryStats: () => {
                memoryCaptureCount++;
                return {
                    bufferMemoryBytes: 256,
                    gpuMemoryBytes: 768,
                    source: "host-memory",
                    supported: true,
                    textureMemoryBytes: 512,
                    usedMemoryBytes: 4096
                };
            },
            captureRenderStats: () => {
                renderCaptureCount++;
                return {
                    drawCalls: 7,
                    source: "host-render",
                    supported: true,
                    triangles: 240,
                    vertices: 720
                };
            },
            executeProfilerAction: (request) => {
                if (request.actionId !== "host.customAction") {
                    return null;
                }
                hostActionCount++;
                return {
                    actionId: request.actionId,
                    handled: true,
                    message: "host action executed",
                    success: true,
                    value: "ok"
                };
            }
        });

        profilerModule.recordFrame(1 / 60);
        FLLogger.warn("runtime-profiler-action-test");

        const snapshot = profilerModule.captureSnapshot({ includeDiagnostics: false });
        assert.equal(snapshot.render.source, "host-render");
        assert.equal(snapshot.memory.source.includes("host-memory"), true);
        assert.equal(renderCaptureCount > 0, true);
        assert.equal(memoryCaptureCount > 0, true);
        assert.equal(profilerModule.captureEnvironmentInfo().engine, "test-engine");

        const toggleOffResult = profilerModule.executeInspectorAction({ actionId: "controls.toggleMonitor" });
        assert.equal(toggleOffResult.handled, true);
        assert.equal(toggleOffResult.success, true);
        assert.equal(toggleOffResult.controls?.settings.monitor.enabled, false);

        const toggleOnResult = profilerModule.executeInspectorAction({ actionId: "controls.toggleMonitor" });
        assert.equal(toggleOnResult.success, true);
        assert.equal(toggleOnResult.controls?.settings.monitor.enabled, true);

        const configureResult = profilerModule.executeInspectorAction({
            actionId: "controls.configure",
            controlKey: "monitor.samplingIntervalMs",
            value: 333
        });
        assert.equal(configureResult.success, true);
        assert.equal(profilerModule.getMonitorOptions().samplingIntervalMs, 333);

        const remoteUploadResult = profilerModule.executeInspectorAction({ actionId: "controls.remoteUpload" });
        assert.equal(remoteUploadResult.success, true);
        assert.equal(profilerModule.getMonitorOptions().remoteUploadEnabled, true);
        assert.equal(profilerModule.captureControlSnapshot().actions.some((action) => action.kind === "dispatchBundle"), true);

        const noSinkDispatchResult = profilerModule.executeInspectorAction({
            actionId: "controls.dispatchBundle",
            dispatchOptions: {
                bundleId: "no-sink-bundle",
                includeDiagnostics: false
            }
        });
        assert.equal(noSinkDispatchResult.success, false);
        assert.equal(noSinkDispatchResult.dispatch, undefined);
        assert.equal(noSinkDispatchResult.message?.includes("disabled"), true);

        const copyResult = profilerModule.executeInspectorAction({
            actionId: "logs.copyReport",
            inspectorOptions: {
                includeDiagnostics: false,
                title: "Action Export"
            }
        });
        assert.equal(copyResult.success, true);
        assert.equal(copyResult.text?.includes("Action Export"), true);

        const bundle = profilerModule.createDiagnosticBundle({
            buildId: "build-1",
            bundleId: "bundle-1",
            includeDiagnostics: false,
            metadata: {
                invalid: Number.NaN,
                scene: "home"
            },
            runtimeId: "runtime-1",
            sessionId: "session-1",
            tags: ["qa", "qa", " mobile "],
            title: "Bundle Export"
        });
        assert.equal(bundle.schemaVersion, "fl.profiler.bundle.v1");
        assert.equal(bundle.bundleId, "bundle-1");
        assert.equal(bundle.sessionId, "session-1");
        assert.equal(bundle.buildId, "build-1");
        assert.equal(bundle.runtimeId, "runtime-1");
        assert.equal(bundle.environment.engine, "test-engine");
        assert.deepEqual(bundle.tags, ["qa", "mobile"]);
        assert.equal(bundle.metadata.scene, "home");
        assert.equal("invalid" in bundle.metadata, false);
        assert.equal(bundle.report.text.includes("Bundle Export"), true);
        assert.equal(bundle.text.includes("Bundle: bundle-1"), true);

        const bundleJson = profilerModule.exportDiagnosticBundleJson({
            bundleId: "bundle-json",
            includeDiagnostics: false,
            title: "Bundle Json"
        });
        const parsedBundle = JSON.parse(bundleJson) as { schemaVersion?: string; bundleId?: string; environment?: { engine?: string } };
        assert.equal(parsedBundle.schemaVersion, "fl.profiler.bundle.v1");
        assert.equal(parsedBundle.bundleId, "bundle-json");
        assert.equal(parsedBundle.environment?.engine, "test-engine");

        const copyBundleResult = profilerModule.executeInspectorAction({
            actionId: "overview.copyBundle",
            bundleOptions: {
                bundleId: "action-bundle",
                includeDiagnostics: false,
                title: "Action Bundle"
            }
        });
        assert.equal(copyBundleResult.success, true);
        assert.equal(copyBundleResult.bundle?.bundleId, "action-bundle");
        assert.equal(copyBundleResult.text?.includes("\"schemaVersion\": \"fl.profiler.bundle.v1\""), true);

        let dispatchedBundleId = "";
        let disabledSinkCalled = false;
        profilerModule.addDiagnosticBundleSink({
            dispatchDiagnosticBundle: (nextBundle) => {
                dispatchedBundleId = nextBundle.bundleId;
                return {
                    handled: true,
                    kind: "memory",
                    message: "stored in memory",
                    metadata: {
                        bytes: nextBundle.text.length
                    },
                    sinkId: "memory-sink",
                    success: true,
                    text: "stored"
                };
            },
            id: " memory-sink ",
            kind: "memory"
        });
        profilerModule.addDiagnosticBundleSink({
            dispatchDiagnosticBundle: () => {
                disabledSinkCalled = true;
                return {
                    handled: true,
                    sinkId: "disabled-sink",
                    success: true
                };
            },
            enabled: false,
            id: "disabled-sink",
            kind: "custom"
        });
        assert.deepEqual(profilerModule.getDiagnosticBundleSinkIds(), ["memory-sink", "disabled-sink"]);

        const dispatchSummary = profilerModule.dispatchDiagnosticBundle({
            bundleId: "dispatch-bundle",
            includeDiagnostics: false,
            title: "Dispatch Bundle"
        });
        assert.equal(dispatchSummary.bundle.bundleId, "dispatch-bundle");
        assert.equal(dispatchSummary.successCount, 1);
        assert.equal(dispatchSummary.failureCount, 0);
        assert.equal(dispatchSummary.results[0]?.metadata?.bytes, dispatchSummary.bundle.text.length);
        assert.equal(dispatchedBundleId, "dispatch-bundle");
        assert.equal(disabledSinkCalled, false);

        const missingSinkSummary = profilerModule.dispatchDiagnosticBundle({
            bundleId: "missing-sink-bundle",
            includeDiagnostics: false,
            sinkIds: ["missing-sink"]
        });
        assert.equal(missingSinkSummary.successCount, 0);
        assert.equal(missingSinkSummary.failureCount, 1);
        assert.equal(missingSinkSummary.results[0]?.handled, false);

        const dispatchActionResult = profilerModule.executeInspectorAction({
            actionId: "overview.dispatchBundle",
            dispatchOptions: {
                bundleId: "action-dispatch-bundle",
                includeDiagnostics: false,
                sinkIds: ["memory-sink"]
            }
        });
        assert.equal(dispatchActionResult.success, true);
        assert.equal(dispatchActionResult.dispatch?.bundle.bundleId, "action-dispatch-bundle");
        assert.equal(dispatchActionResult.dispatch?.successCount, 1);
        assert.equal(dispatchActionResult.text?.includes("memory-sink"), true);
        assert.equal(profilerModule.removeDiagnosticBundleSink("memory-sink"), true);
        profilerModule.clearDiagnosticBundleSinks();
        assert.equal(profilerModule.getDiagnosticBundleSinkIds().length, 0);

        const clearLogsResult = profilerModule.executeInspectorAction({ actionId: "clearLogs" });
        assert.equal(clearLogsResult.success, true);
        assert.equal(profilerModule.captureSnapshot({ includeDiagnostics: false }).logSummary.totalCount, 0);

        const hostResult = profilerModule.executeInspectorAction({ actionId: "host.customAction" });
        assert.equal(hostResult.success, true);
        assert.equal(hostResult.value, "ok");
        assert.equal(hostActionCount, 1);
    } finally {
        FLFrameworkLaunch.shutdown();
        FLLogger.clearLogSinks();
        FLLogger.setLogger();
    }
}

async function testRuntimeProfilerDefaultDiagnosticBundleSinks(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    FLLogger.clearLogSinks();

    try {
        assert.equal(typeof profilerSubpathExports.registerRuntimeProfilerDefaultDiagnosticBundleSinks, "function");
        assert.equal(typeof profilerSubpathExports.RuntimeProfilerMemoryDiagnosticBundleSink, "function");
        assert.equal("registerRuntimeProfilerDefaultDiagnosticBundleSinks" in (frameworkExports as Record<string, unknown>), false);

        const profilerModule = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
        profilerModule.configureMonitor({ remoteUploadEnabled: true });
        profilerModule.recordFrame(1 / 60);
        FLLogger.warn("runtime-profiler-default-sink-test");

        const memorySink = new RuntimeProfilerMemoryDiagnosticBundleSink({
            id: "memory-default",
            maxBundles: 2
        });
        const fileSink = new RuntimeProfilerFileDiagnosticBundleSink({
            clock: () => 1000,
            filenameFactory: (bundle) => `qa:${bundle.bundleId}.json`,
            id: "file-default",
            maxPayloads: 1
        });
        const remoteSink = new RuntimeProfilerRemoteQueuedDiagnosticBundleSink({
            endpoint: "https://qa.example.invalid/profiler",
            id: "remote-default",
            maxQueueSize: 2,
            metadata: {
                channel: "qa"
            }
        });

        profilerModule.addDiagnosticBundleSink(memorySink);
        profilerModule.addDiagnosticBundleSink(fileSink);
        profilerModule.addDiagnosticBundleSink(remoteSink);

        const firstDispatch = profilerModule.dispatchDiagnosticBundle({
            bundleId: "default-a",
            includeDiagnostics: false,
            sinkIds: ["memory-default", "file-default", "remote-default"],
            title: "Default Sink A"
        });
        assert.equal(firstDispatch.successCount, 3);
        assert.equal(firstDispatch.failureCount, 0);
        assert.equal(memorySink.getLatestBundle()?.bundleId, "default-a");
        assert.equal(fileSink.getLatestPayload()?.filename, "qa_default-a.json");
        assert.equal(fileSink.getLatestPayload()?.text.includes("\"schemaVersion\": \"fl.profiler.bundle.v1\""), true);
        assert.equal(remoteSink.peekQueue()?.bundle.bundleId, "default-a");
        assert.equal(remoteSink.peekQueue()?.metadata.channel, "qa");

        profilerModule.dispatchDiagnosticBundle({ bundleId: "default-b", includeDiagnostics: false });
        profilerModule.dispatchDiagnosticBundle({ bundleId: "default-c", includeDiagnostics: false });
        assert.equal(memorySink.getBundleCount(), 2);
        assert.equal(memorySink.getBundle("default-a"), null);
        assert.equal(fileSink.getPayloadCount(), 1);
        assert.equal(fileSink.getLatestPayload()?.bundleId, "default-c");
        assert.equal(remoteSink.getQueueLength(), 2);
        assert.equal(remoteSink.peekQueue()?.bundle.bundleId, "default-b");
        const dequeued = remoteSink.dequeue();
        assert.equal(dequeued?.bundle.bundleId, "default-b");
        assert.equal(remoteSink.getQueueLength(), 1);
        assert.equal(remoteSink.removeQueuedItem(remoteSink.peekQueue()?.sequence ?? -1), true);
        assert.equal(remoteSink.getQueueLength(), 0);
        memorySink.clearBundles();
        fileSink.clearPayloads();
        remoteSink.clearQueue();
        assert.equal(memorySink.getBundleCount(), 0);
        assert.equal(fileSink.getPayloadCount(), 0);
        assert.equal(remoteSink.getQueueLength(), 0);

        profilerModule.clearDiagnosticBundleSinks();
        const defaultSinks = registerRuntimeProfilerDefaultDiagnosticBundleSinks(profilerModule, {
            file: false,
            memory: {
                id: "helper-memory",
                maxBundles: 1
            },
            remoteQueue: {
                endpoint: "app://feedback",
                id: "helper-remote",
                maxQueueSize: 1
            }
        });
        assert.deepEqual(profilerModule.getDiagnosticBundleSinkIds(), ["helper-memory", "helper-remote"]);
        assert.equal(defaultSinks.all.length, 2);

        const actionResult = profilerModule.executeInspectorAction({
            actionId: "controls.dispatchBundle",
            dispatchOptions: {
                bundleId: "helper-bundle",
                includeDiagnostics: false,
                sinkIds: ["helper-memory", "helper-remote"]
            }
        });
        assert.equal(actionResult.success, true);
        assert.equal(actionResult.dispatch?.successCount, 2);
        assert.equal(defaultSinks.memory?.getLatestBundle()?.bundleId, "helper-bundle");
        assert.equal(defaultSinks.remoteQueue?.peekQueue()?.endpoint, "app://feedback");
    } finally {
        FLFrameworkLaunch.shutdown();
        FLLogger.clearLogSinks();
        FLLogger.setLogger();
    }
}

async function testRuntimeProfilerMonitorPolicyAndSampling(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    FLLogger.clearLogSinks();

    try {
        const profilerModule = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
        let renderCaptureCount = 0;
        let memoryCaptureCount = 0;
        profilerModule.setHostAdapter({
            captureEnvironmentInfo: () => ({
                buildType: "development",
                engine: "policy-test"
            }),
            captureMemoryStats: () => {
                memoryCaptureCount++;
                return {
                    source: "policy-memory",
                    supported: true,
                    usedMemoryBytes: 2048
                };
            },
            captureRenderStats: () => {
                renderCaptureCount++;
                return {
                    drawCalls: 2,
                    source: "policy-render",
                    supported: true,
                    triangles: 12
                };
            }
        });

        profilerModule.configureMonitor({
            allowInRelease: false,
            buildType: "release",
            enabled: true,
            samplingIntervalMs: 1_000_000
        });
        profilerModule.recordFrame(1 / 60);
        FLLogger.warn("release-blocked token=should-not-capture");
        assert.equal(profilerModule.recordTimelineEvent({ category: "asset", name: "blocked" }), null);
        assert.equal(profilerModule.upsertResourceAttribution({
            id: "blocked-resource",
            key: "texture:blocked",
            kind: "texture"
        }), null);

        const blockedSnapshot = profilerModule.captureSnapshot({ includeDiagnostics: true });
        assert.equal(blockedSnapshot.frame.sampleCount, 0);
        assert.equal(blockedSnapshot.logSummary.totalCount, 0);
        assert.equal(blockedSnapshot.timelineSummary.totalCount, 0);
        assert.equal(blockedSnapshot.resourceSummary.totalCount, 0);
        assert.equal(blockedSnapshot.diagnostics, null);
        assert.equal(blockedSnapshot.render.source, "runtime-profiler-disabled");
        assert.equal(blockedSnapshot.memory.source, "runtime-profiler-disabled");
        assert.equal(renderCaptureCount, 0);
        assert.equal(memoryCaptureCount, 0);
        assert.equal(profilerModule.captureInspectorSnapshot({ includeDiagnostics: false }).ruleResults[0]?.id, "monitor.release_blocked");

        profilerModule.configureMonitor({
            buildType: "development",
            samplingIntervalMs: 1_000_000
        });
        profilerModule.update(1 / 60, 0);
        profilerModule.update(1 / 30, 0);
        const throttledSnapshot = profilerModule.captureSnapshot({ includeDiagnostics: false });
        assert.equal(throttledSnapshot.frame.sampleCount, 1);
        assert.equal(throttledSnapshot.render.source, "policy-render");
        assert.equal(throttledSnapshot.memory.source.includes("policy-memory"), true);

        profilerModule.configureMonitor({
            allowInRelease: true,
            buildType: "release",
            samplingIntervalMs: 1
        });
        profilerModule.recordFrame(1 / 45);
        FLLogger.error("release opt-in log");
        const releaseAllowedSnapshot = profilerModule.captureSnapshot({ includeDiagnostics: false });
        assert.equal(releaseAllowedSnapshot.frame.sampleCount, 2);
        assert.equal(releaseAllowedSnapshot.logSummary.errorCount, 1);
        assert.equal(releaseAllowedSnapshot.timelineSummary.errorCount, 1);
    } finally {
        FLFrameworkLaunch.shutdown();
        FLLogger.clearLogSinks();
        FLLogger.setLogger();
    }
}

async function testRuntimeProfilerDiagnosticBundleSafeExport(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    FLLogger.clearLogSinks();

    try {
        const profilerModule = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
        profilerModule.configureMonitor({
            buildType: "development",
            captureLogPayloads: true,
            remoteUploadEnabled: true
        });
        profilerModule.setHostAdapter({
            captureEnvironmentInfo: () => ({
                buildType: "development",
                engine: "safe-export-test",
                userAgent: "secret-browser token=env-secret"
            })
        });

        profilerModule.recordFrame(1 / 60);
        FLLogger.error(
            "safe export password=player-secret alice@example.com",
            { path: "C:\\Users\\Alice\\secret.png", token: "payload-secret" }
        );
        profilerModule.upsertResourceAttribution({
            data: {
                token: "resource-secret"
            },
            id: "private-texture",
            key: "texture:private/player-token.png",
            kind: "texture",
            ownerName: "alice@example.com",
            sizeBytes: 1024
        });

        const safeBundle = profilerModule.createDiagnosticBundle({
            bundleId: "safe-bundle",
            includeDiagnostics: false,
            metadata: {
                note: "keep",
                token: "metadata-secret"
            },
            title: "Safe Bundle"
        });
        const safeJson = JSON.stringify(safeBundle);
        assert.equal(safeBundle.exportMode, "safe");
        assert.equal(safeBundle.metadata.note, "keep");
        assert.equal(safeBundle.metadata.token, "[redacted]");
        assert.equal(safeJson.includes("metadata-secret"), false);
        assert.equal(safeJson.includes("payload-secret"), false);
        assert.equal(safeJson.includes("resource-secret"), false);
        assert.equal(safeJson.includes("texture:private/player-token.png"), false);
        assert.equal(safeJson.includes("alice@example.com"), false);
        assert.equal(safeJson.includes("C:\\Users\\Alice"), false);
        assert.equal(safeJson.includes("secret-browser"), false);

        const fullBundle = profilerModule.createDiagnosticBundle({
            bundleId: "full-bundle",
            exportMode: "full",
            includeDiagnostics: false,
            metadata: {
                token: "metadata-secret"
            },
            title: "Full Bundle"
        });
        const fullJson = JSON.stringify(fullBundle);
        assert.equal(fullBundle.exportMode, "full");
        assert.equal(fullJson.includes("metadata-secret"), true);
        assert.equal(fullJson.includes("texture:private/player-token.png"), true);
        assert.equal(fullJson.includes("alice@example.com"), true);
    } finally {
        FLFrameworkLaunch.shutdown();
        FLLogger.clearLogSinks();
        FLLogger.setLogger();
    }
}

async function testRuntimeProfilerIncidentLifecycleAndExportState(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    FLLogger.clearLogSinks();

    try {
        const profilerModule = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
        profilerModule.configure({ maxLogEntries: 20, maxTimelineEvents: 20 });
        profilerModule.configureMonitor({
            rules: {
                warnLogCount: 0
            }
        });

        FLLogger.warn("incident lifecycle warning");
        const firstInspector = profilerModule.captureInspectorSnapshot({ includeDiagnostics: false });
        const incident = firstInspector.incidents.find((item) => item.kind === "logs");
        assert.ok(incident);
        assert.equal(incident!.status, "new");
        assert.equal(incident!.firstSeenAt, incident!.lastSeenAt);

        const acknowledged = profilerModule.acknowledgeIncident(incident!.id, "qa accepted");
        assert.equal(acknowledged.status, "acknowledged");
        assert.equal(acknowledged.note, "qa accepted");

        const acknowledgedInspector = profilerModule.captureInspectorSnapshot({ includeDiagnostics: false });
        const acknowledgedIncident = acknowledgedInspector.incidents.find((item) => item.id === incident!.id);
        assert.ok(acknowledgedIncident);
        assert.equal(acknowledgedIncident!.status, "acknowledged");
        assert.equal(acknowledgedIncident!.note, "qa accepted");

        const bundle = profilerModule.createDiagnosticBundle({
            bundleId: "incident-export-test",
            includeDiagnostics: false
        });
        const exportedIncident = bundle.inspector.incidents.find((item) => item.id === incident!.id);
        assert.ok(exportedIncident);
        assert.equal(exportedIncident!.status, "exported");
        assert.deepEqual(exportedIncident!.exportedBundleIds, ["incident-export-test"]);

        const resolved = profilerModule.resolveIncident(incident!.id, "fixed");
        assert.equal(resolved.status, "resolved");
        assert.equal(profilerModule.getIncidentLifecycleStates()[0].status, "resolved");
    } finally {
        FLFrameworkLaunch.shutdown();
        FLLogger.clearLogSinks();
        FLLogger.setLogger();
    }
}

async function testRuntimeProfilerSelfMetrics(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    FLLogger.clearLogSinks();

    try {
        const profilerModule = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
        profilerModule.configureMonitor({
            buildType: "development",
            remoteUploadEnabled: true,
            samplingIntervalMs: 1_000_000
        });

        profilerModule.update(1 / 60, 0);
        profilerModule.update(1 / 30, 0);
        const snapshot = profilerModule.captureSnapshot({ includeDiagnostics: false });
        assert.equal(snapshot.self.snapshotCaptureCount, 1);
        assert.equal(snapshot.self.frameSamplesRecorded, 1);
        assert.equal(snapshot.self.frameSamplesThrottled, 1);
        assert.equal(snapshot.self.lastSnapshotCaptureMs >= 0, true);
        assert.equal(snapshot.self.averageSnapshotCaptureMs >= 0, true);
        assert.equal(snapshot.self.maxSnapshotCaptureMs >= snapshot.self.lastSnapshotCaptureMs, true);

        const inspector = profilerModule.captureInspectorSnapshot({ includeDiagnostics: false });
        assert.equal(inspector.panels.some((panel) => panel.id === "profiler" && panel.source === "profiler.self"), true);

        const bundle = profilerModule.createDiagnosticBundle({
            bundleId: "self-metrics-bundle",
            includeDiagnostics: false
        });
        assert.equal(bundle.self.bundleBuildCount >= 1, true);
        assert.equal(JSON.stringify(bundle).includes("\"self\""), true);

        let dispatchedSelfBuildCount = 0;
        profilerModule.addDiagnosticBundleSink({
            dispatchDiagnosticBundle: (nextBundle) => {
                dispatchedSelfBuildCount = nextBundle.self.bundleBuildCount;
                return {
                    handled: true,
                    sinkId: "self-metrics-sink",
                    success: true
                };
            },
            id: "self-metrics-sink"
        });
        const dispatchSummary = profilerModule.dispatchDiagnosticBundle({
            bundleId: "self-metrics-dispatch",
            includeDiagnostics: false,
            sinkIds: ["self-metrics-sink"]
        });
        assert.equal(dispatchSummary.successCount, 1);
        assert.equal(dispatchSummary.bundle.self.bundleDispatchCount, 1);
        assert.equal(dispatchSummary.bundle.self.lastBundleDispatchMs >= 0, true);
        assert.equal(dispatchedSelfBuildCount >= 1, true);

        profilerModule.configureMonitor({
            allowInRelease: false,
            buildType: "release"
        });
        profilerModule.recordFrame(1 / 60);
        FLLogger.warn("self-metrics-blocked");
        assert.equal(profilerModule.recordTimelineEvent({ category: "blocked", name: "timeline" }), null);
        assert.equal(profilerModule.upsertResourceAttribution({
            id: "self-blocked",
            key: "texture:self-blocked",
            kind: "texture"
        }), null);
        const blockedDispatch = profilerModule.dispatchDiagnosticBundle({
            bundleId: "self-metrics-blocked-dispatch",
            includeDiagnostics: false,
            sinkIds: ["self-metrics-sink"]
        });
        assert.equal(blockedDispatch.successCount, 0);
        assert.equal(blockedDispatch.bundle.self.frameSamplesSkipped >= 1, true);
        assert.equal(blockedDispatch.bundle.self.logEntriesSkipped >= 1, true);
        assert.equal(blockedDispatch.bundle.self.timelineEventsSkipped >= 1, true);
        assert.equal(blockedDispatch.bundle.self.resourceAttributionsSkipped >= 1, true);
        assert.equal(blockedDispatch.bundle.self.dispatchesBlocked >= 1, true);
        assert.equal((blockedDispatch.bundle.self.lastPolicyReason?.length ?? 0) > 0, true);
    } finally {
        FLFrameworkLaunch.shutdown();
        FLLogger.clearLogSinks();
        FLLogger.setLogger();
    }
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

async function testAsyncQueueClearsTimeoutTimerAfterFastSuccess(): Promise<void> {
    const originalSetTimeout = globalThis.setTimeout;
    const originalClearTimeout = globalThis.clearTimeout;
    const timeoutHandles: unknown[] = [];
    const clearedHandles: unknown[] = [];
    const queue = FLAsyncTaskQueue.create("clear-timeout");

    try {
        (globalThis as unknown as { setTimeout: typeof setTimeout }).setTimeout = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) => {
            const handle = { handler, timeout, args };
            timeoutHandles.push(handle);
            return handle as unknown as ReturnType<typeof setTimeout>;
        }) as typeof setTimeout;
        (globalThis as unknown as { clearTimeout: typeof clearTimeout }).clearTimeout = ((handle?: ReturnType<typeof setTimeout>) => {
            clearedHandles.push(handle);
        }) as typeof clearTimeout;

        queue.append("fast-task", async () => true);
        const task = (queue as unknown as { _taskList: FLAsyncTaskData[] })._taskList[0];
        task.timeout = 60;

        const success = await queue.run();

        assert.equal(success, true);
        assert.equal(timeoutHandles.length, 1);
        assert.equal(clearedHandles[0], timeoutHandles[0]);
    } finally {
        (globalThis as unknown as { setTimeout: typeof setTimeout }).setTimeout = originalSetTimeout;
        (globalThis as unknown as { clearTimeout: typeof clearTimeout }).clearTimeout = originalClearTimeout;
        ReferencePool.release(queue);
    }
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

async function testTaskManagerInitRequiresEmptyManager(): Promise<void> {
    const taskManager = new TaskManager();
    const task = taskManager.createTask(TaskManagerDummyTask);

    try {
        assert.throws(() => {
            taskManager.init();
        }, /must be empty before init/);

        assert.equal(taskManager.count, 1);
        assert.equal(task.status, TaskStatus.Waiting);
    } finally {
        taskManager.destroy();
    }
}

async function testFrameworkExportsTaskNamespace(): Promise<void> {
    assert.ok(frameworkExports.task);
    assert.equal(typeof frameworkExports.task.TaskManager, "function");
    assert.equal(typeof frameworkExports.task.TaskPool, "function");
    assert.equal(typeof frameworkExports.task.FLAsyncTaskQueue, "function");
    assert.equal(typeof frameworkExports.task.FLAsyncTaskChain, "function");
    assert.equal(typeof (frameworkExports as any).testAsyncTask, "undefined");
    assert.equal(typeof (frameworkExports.task as any).testAsyncTask, "undefined");
}

async function testFrameworkExportsTaskInfraNamespace(): Promise<void> {
    assert.ok((frameworkExports as { taskInfra?: Record<string, unknown> }).taskInfra);
    assert.equal(typeof (frameworkExports as { taskInfra?: Record<string, unknown> }).taskInfra?.TaskPool, "function");
    assert.equal(typeof (frameworkExports as { taskInfra?: Record<string, unknown> }).taskInfra?.FLAsyncTaskQueue, "function");
    assert.equal(typeof (frameworkExports as { taskInfra?: Record<string, unknown> }).taskInfra?.FLAsyncTaskChain, "function");
    assert.equal(typeof (frameworkExports as { taskInfra?: Record<string, unknown> }).taskInfra?.AgentTaskBase, "function");
    assert.equal(typeof (frameworkExports as any).taskInfra?.testAsyncTask, "undefined");
}

async function testFrameworkExportsStorageNamespace(): Promise<void> {
    assert.ok((frameworkExports as any).storage);
    assert.equal(typeof (frameworkExports as any).StorageModule, "function");
    assert.equal(typeof (frameworkExports as any).storage.StorageModule, "function");
    assert.equal(typeof (frameworkExports as any).storage.MemoryStorageBackend, "function");
    assert.equal(typeof (frameworkExports as any).storage.BrowserLocalStorageBackend, "function");
    assert.equal(typeof (frameworkExports as any).storage.HookStorageBackend, "function");
    assert.equal(typeof (frameworkExports as any).storage.StorageScopes, "object");
}

async function testFrameworkExportsRedDotNamespace(): Promise<void> {
    assert.ok((frameworkExports as any).redDot);
    assert.equal(typeof (frameworkExports as any).RedDotModule, "function");
    assert.equal(typeof (frameworkExports as any).redDot.RedDotModule, "function");
    assert.equal(typeof (frameworkExports as any).redDot.defineRedDotTree, "function");
    assert.equal(typeof (frameworkExports as any).redDot.defineRedDotKey, "function");
}

async function testFrameworkExportsGuideNamespace(): Promise<void> {
    assert.ok((frameworkExports as any).guide);
    assert.equal(typeof (frameworkExports as any).GuideModule, "function");
    assert.equal(typeof (frameworkExports as any).guide.GuideModule, "function");
    assert.equal(typeof (frameworkExports as any).guide.defineGuideTree, "function");
    assert.equal(typeof (frameworkExports as any).guide.defineGuideKey, "function");
}

async function testFrameworkExportsHotUpdateNamespace(): Promise<void> {
    assert.equal("hotUpdate" in (frameworkExports as Record<string, unknown>), false);
    assert.equal("FLHotUpdateService" in (frameworkExports as Record<string, unknown>), false);
    assert.ok((cocosHotUpdateSubpathExports as any).hotUpdate);
    assert.equal(typeof (cocosHotUpdateSubpathExports as any).FLHotUpdateService, "function");
    assert.equal(typeof (cocosHotUpdateSubpathExports as any).hotUpdate.FLHotUpdateService, "function");
}

async function testFrameworkExportsCocosAdapterNamespace(): Promise<void> {
    assert.ok((frameworkExports as any).cocosAdapter);
    assert.equal(typeof (frameworkExports as any).cocosAdapter.bootstrapCocosFramework, "function");
    assert.equal(typeof (frameworkExports as any).cocosAdapter.getCocosFrameworkUICamera, "function");
    assert.equal(typeof (frameworkExports as any).cocosAdapter.resolveCocosUIClosePolicy, "function");
    assert.equal(typeof (frameworkExports as any).cocosAdapter.findTopmostResponsiveCocosUI, "function");
    assert.equal(typeof (frameworkExports as any).cocosAdapter.closeTopmostResponsiveCocosUI, "function");
    assert.equal(typeof (frameworkExports as any).cocosAdapter.ensureMaskNode, "function");
    assert.equal(typeof (frameworkExports as any).cocosAdapter.applyMaskVisual, "function");
    assert.equal(typeof (frameworkExports as any).cocosAdapter.bindMaskClose, "function");
    assert.equal(typeof (frameworkExports as any).LogicalAssetAddressResolver, "function");
    assert.equal(typeof (frameworkExports as any).CocosFrameworkDriver, "function");
    assert.equal(typeof (frameworkExports as any).CocosAssetHelper, "function");
    assert.equal(typeof (frameworkExports as any).CocosAssetReleaseBackend, "function");
    assert.equal(typeof (frameworkExports as any).CocosUICtrl, "function");
    assert.equal(typeof (frameworkExports as any).CocosEntity, "function");
    assert.equal(typeof (frameworkExports as any).JsonNetworkCodec, "function");
    assert.equal(typeof (frameworkExports as any).bindCocosVirtualList, "function");
    assert.equal(typeof (frameworkExports as any).CocosLocalStorageBackend, "function");
    assert.equal("applyCocosHotUpdateSearchPaths" in (frameworkExports as Record<string, unknown>), false);
    assert.equal(typeof (cocosHotUpdateSubpathExports as any).applyCocosHotUpdateSearchPaths, "function");
    assert.equal(typeof (cocosHotUpdateSubpathExports as any).CocosJsHotUpdateBackend, "function");
    assert.equal(typeof (cocosHotUpdateSubpathExports as any).createCocosJsHotUpdateService, "function");
    assert.equal(typeof (cocosHotUpdateSubpathExports as any).createCocosNativeHotUpdateService, "function");
    assert.equal(typeof (cocosHotUpdateSubpathExports as any).cocosHotUpdateAdapter.applyCocosHotUpdateSearchPaths, "function");
    assert.equal(typeof (cocosHotUpdateSubpathExports as any).cocosHotUpdateAdapter.createCocosJsHotUpdateService, "function");
    assert.equal(typeof (cocosHotUpdateSubpathExports as any).cocosHotUpdateAdapter.createCocosNativeHotUpdateService, "function");
}

class MemoryHotUpdateVersionStore implements HotUpdateVersionStore {
    private _activeState: HotUpdateActiveState | null = null;
    private readonly _versions = new Map<string, HotUpdateVersionInfo>();

    async getActiveState(): Promise<HotUpdateActiveState | null> {
        return this._activeState ? { ...this._activeState, searchPaths: [...this._activeState.searchPaths] } : null;
    }

    async writeActiveState(state: HotUpdateActiveState): Promise<void> {
        this._activeState = { ...state, searchPaths: [...state.searchPaths] };
    }

    async clearActiveState(): Promise<void> {
        this._activeState = null;
    }

    async listVersions(): Promise<HotUpdateVersionInfo[]> {
        return Array.from(this._versions.values()).map((version) => ({ ...version, searchPaths: [...version.searchPaths] }));
    }

    async getVersion(versionId: string): Promise<HotUpdateVersionInfo | null> {
        const version = this._versions.get(versionId);
        return version ? { ...version, searchPaths: [...version.searchPaths] } : null;
    }

    async saveVersion(version: HotUpdateVersionInfo): Promise<void> {
        this._versions.set(version.versionId, { ...version, searchPaths: [...version.searchPaths] });
    }
}

class TestHotUpdateBackend implements HotUpdateBackend {
    public remoteVersion = "1.1.0";
    public appliedVersionIds: string[] = [];
    public downloadRequests: HotUpdateDownloadRequest[] = [];
    public rolledBackToEmbedded = false;

    async checkForUpdate(_request: HotUpdateCheckRequest): Promise<HotUpdateCheckResult> {
        return {
            forceUpdate: false,
            hasUpdate: true,
            localVersion: "1.0.0",
            manifest: {
                channel: "prod",
                preloadAllowed: true,
                rollbackAllowed: true,
                totalBytes: 100,
                totalFiles: 2,
                version: this.remoteVersion
            },
            preloadAllowed: true,
            remoteVersion: this.remoteVersion,
            remoteVersionId: null,
            supported: true,
            totalBytes: 100,
            totalFiles: 2
        };
    }

    async downloadUpdate(request: HotUpdateDownloadRequest, reportProgress: HotUpdateProgressReporter): Promise<HotUpdateDownloadResult> {
        this.downloadRequests.push(request);
        reportProgress({
            currentAssetId: "bundle/main",
            downloadedBytes: 100,
            downloadedFiles: 2,
            estimatedRemainingSeconds: null,
            isResuming: request.mode === "resume",
            percentByBytes: 1,
            percentByFile: 1,
            phase: "download_assets",
            retryCount: 0,
            speedBytesPerSecond: 100,
            totalBytes: 100,
            totalFiles: 2
        });
        return {
            downloadedBytes: 100,
            downloadedFiles: 2,
            failedAssets: [],
            manifest: {
                channel: "prod",
                totalBytes: 100,
                totalFiles: 2,
                version: this.remoteVersion,
                versionId: request.versionId
            },
            manifestHash: "",
            resumed: request.mode === "resume",
            searchPaths: [`/hot/${request.versionId}/`],
            totalBytes: 100,
            totalFiles: 2,
            version: this.remoteVersion,
            versionId: request.versionId
        };
    }

    async resumeUpdate(request: HotUpdateDownloadRequest, reportProgress: HotUpdateProgressReporter): Promise<HotUpdateDownloadResult> {
        return this.downloadUpdate(request, reportProgress);
    }

    applyVersion(version: HotUpdateVersionInfo): void {
        this.appliedVersionIds.push(version.versionId);
    }

    rollbackToEmbedded(): void {
        this.rolledBackToEmbedded = true;
    }
}

async function testHotUpdateServicePreDownloadActivateRollback(): Promise<void> {
    let now = 1000;
    let restartCount = 0;
    const backend = new TestHotUpdateBackend();
    const store = new MemoryHotUpdateVersionStore();
    const service = new FLHotUpdateService({
        appId: "game",
        backend,
        channel: "prod",
        now: () => ++now,
        restart: () => {
            restartCount++;
        },
        versionStore: store
    });
    const progressValues: number[] = [];
    service.onProgress((progress) => {
        progressValues.push(progress.percentByBytes);
    });

    const firstCheck = await service.checkForUpdate();
    assert.equal(firstCheck.hasUpdate, true);
    const firstDownload = await service.preDownload();
    assert.equal(progressValues.at(-1), 1);
    const resumeDownload = await service.resume();
    assert.equal(resumeDownload.versionId, firstDownload.versionId);
    assert.equal(backend.downloadRequests.at(-1)?.mode, "resume");
    const firstVersion = await store.getVersion(firstDownload.versionId);
    assert.equal(firstVersion?.status, "ready");

    const firstActivation = await service.activateLatestReady();
    assert.equal(firstActivation.previousVersionId, null);
    assert.equal(restartCount, 1);
    assert.equal((await store.getActiveState())?.activeVersionId, firstDownload.versionId);

    await service.markActiveVersionHealthy();
    assert.equal((await store.getVersion(firstDownload.versionId))?.health, "healthy");

    backend.remoteVersion = "1.2.0";
    await service.checkForUpdate();
    const secondDownload = await service.preDownload();
    await service.activate(secondDownload.versionId);
    assert.equal(restartCount, 2);
    assert.equal((await store.getActiveState())?.previousVersionId, firstDownload.versionId);

    const rollback = await service.rollback();
    assert.equal(rollback.activeVersionId, firstDownload.versionId);
    assert.equal(rollback.rolledBackFrom, secondDownload.versionId);
    assert.equal((await store.getVersion(secondDownload.versionId))?.status, "broken");
    assert.equal(restartCount, 3);
    assert.deepEqual(backend.appliedVersionIds, [
        firstDownload.versionId,
        secondDownload.versionId,
        firstDownload.versionId
    ]);
}

async function testHotUpdateServiceDeferredActivationDoesNotRestartOrApplyRuntime(): Promise<void> {
    let now = 3000;
    let restartCount = 0;
    const backend = new TestHotUpdateBackend();
    const store = new MemoryHotUpdateVersionStore();
    const service = new FLHotUpdateService({
        appId: "game",
        backend,
        channel: "prod",
        now: () => ++now,
        restart: () => {
            restartCount++;
        },
        versionStore: store
    });

    await service.checkForUpdate();
    const download = await service.preDownload();
    const activation = await service.activate(download.versionId, {
        applyRuntime: false,
        restart: false
    });

    assert.equal(activation.activeVersionId, download.versionId);
    assert.equal(activation.restartRequired, false);
    assert.equal(restartCount, 0);
    assert.deepEqual(backend.appliedVersionIds, []);
    assert.equal((await store.getActiveState())?.activeVersionId, download.versionId);
    assert.equal((await store.getVersion(download.versionId))?.status, "active");
    assert.equal((await store.getVersion(download.versionId))?.health, "pending");

    await service.markActiveVersionHealthy();
    assert.equal((await store.getVersion(download.versionId))?.health, "healthy");
}

async function testHotUpdateReleaseGatePreloadAndActivationPolicy(): Promise<void> {
    let now = 5000;
    let restartCount = 0;
    const backend = new TestHotUpdateBackend();
    const store = new MemoryHotUpdateVersionStore();
    const service = new FLHotUpdateService({
        appId: "game",
        backend,
        channel: "prod",
        now: () => ++now,
        restart: () => {
            restartCount++;
        },
        versionStore: store
    });

    const preloadGate = await service.executeReleaseGate({
        phase: "preload",
        targetVersion: "1.1.0"
    });
    assert.equal(preloadGate.action, "preloaded");
    assert.equal((await store.getActiveState())?.activeVersionId, undefined);
    const readyVersion = await service.getLatestReadyVersion();
    assert.equal(readyVersion?.version, "1.1.0");

    const activateGate = await service.executeReleaseGate({
        phase: "activate",
        targetVersion: "1.1.0"
    });
    assert.equal(activateGate.action, "activated");
    assert.equal((await store.getActiveState())?.activeVersionId, readyVersion?.versionId);
    assert.equal(restartCount, 1);

    backend.remoteVersion = "1.2.0";
    const waitingGate = await service.executeReleaseGate({
        allowDownloadOnActivate: false,
        phase: "activate",
        targetVersion: "1.2.0"
    });
    assert.equal(waitingGate.action, "waiting_for_download");
    assert.equal((await store.getActiveState())?.activeVersionId, readyVersion?.versionId);

    const forcedGate = await service.executeReleaseGate({
        phase: "force_activate",
        targetVersion: "1.2.0"
    });
    assert.equal(forcedGate.action, "activated");
    assert.equal(forcedGate.downloadResult?.version, "1.2.0");
    assert.equal((await store.getActiveState())?.activeVersionId, forcedGate.activationResult?.activeVersionId);
    assert.equal(restartCount, 2);
}

async function testHotUpdateReleaseGateScopeAndRollbackGuard(): Promise<void> {
    let now = 7000;
    let restartCount = 0;
    const backend = new TestHotUpdateBackend();
    const store = new MemoryHotUpdateVersionStore();
    const service = new FLHotUpdateService({
        appId: "game",
        backend,
        channel: "prod",
        localVersion: "1.0.0",
        now: () => ++now,
        restart: () => {
            restartCount++;
        },
        versionStore: store
    });

    const firstGate = await service.executeReleaseGate({
        phase: "force_activate",
        targetVersion: "1.1.0"
    });
    assert.equal(firstGate.action, "activated");

    backend.remoteVersion = "1.2.0";
    const secondGate = await service.executeReleaseGate({
        phase: "force_activate",
        targetVersion: "1.2.0"
    });
    assert.equal(secondGate.action, "activated");
    assert.equal((await service.getActiveVersion())?.version, "1.2.0");

    const skippedRollback = await service.executeReleaseGate({
        appliesToVersions: ["1.3.0"],
        phase: "rollback",
        targetVersion: "1.1.0"
    });
    assert.equal(skippedRollback.action, "skipped");
    assert.equal((await service.getActiveVersion())?.version, "1.2.0");

    const rollbackGate = await service.executeReleaseGate({
        appliesToVersions: ["1.2.0"],
        phase: "rollback",
        targetVersion: "1.1.0"
    });
    assert.equal(rollbackGate.action, "rolled_back");
    assert.equal(rollbackGate.rollbackResult?.activeVersionId, firstGate.activationResult?.activeVersionId);
    assert.equal((await service.getActiveVersion())?.version, "1.1.0");

    const repeatedScopedRollback = await service.executeReleaseGate({
        appliesToVersions: ["1.2.0"],
        phase: "rollback",
        targetVersion: "1.1.0"
    });
    assert.equal(repeatedScopedRollback.action, "skipped");

    const alreadyAtTarget = await service.executeReleaseGate({
        phase: "rollback",
        targetVersion: "1.1.0"
    });
    assert.equal(alreadyAtTarget.action, "up_to_date");
    assert.equal(restartCount, 3);
}

class FakeCocosHotUpdateFileUtils implements CocosHotUpdateFileUtils {
    private readonly _files = new Map<string, string | Uint8Array>();
    private readonly _directories = new Set<string>(["/writable"]);
    private _searchPaths: string[] = ["/base/"];
    public purgeCount = 0;

    getWritablePath(): string {
        return "/writable/";
    }

    isFileExist(filename: string): boolean {
        return this._files.has(this.normalize(filename));
    }

    isDirectoryExist(dirPath: string): boolean {
        return this._directories.has(this.normalize(dirPath));
    }

    createDirectory(dirPath: string): unknown {
        this._directories.add(this.normalize(dirPath));
        return true;
    }

    getStringFromFile(filename: string): string {
        const value = this._files.get(this.normalize(filename));
        if (value == null) {
            return "";
        }
        if (typeof value === "string") {
            return value;
        }

        return new TextDecoder().decode(value);
    }

    writeStringToFile(dataStr: string, fullPath: string): boolean {
        this._files.set(this.normalize(fullPath), dataStr);
        this.ensureParentDirectories(fullPath);
        return true;
    }

    writeDataToFile(data: Uint8Array | ArrayBuffer, fullPath: string): boolean {
        const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
        const copy = new Uint8Array(bytes.length);
        copy.set(bytes);
        this._files.set(this.normalize(fullPath), copy);
        this.ensureParentDirectories(fullPath);
        return true;
    }

    getDataFromFile(filename: string): Uint8Array | ArrayBuffer | string {
        const value = this._files.get(this.normalize(filename));
        if (value instanceof Uint8Array) {
            const copy = new Uint8Array(value.length);
            copy.set(value);
            return copy;
        }

        return value ?? "";
    }

    removeFile(filepath: string): boolean {
        return this._files.delete(this.normalize(filepath));
    }

    removeDirectory(dirPath: string): boolean {
        const normalized = this.normalize(dirPath);
        for (const filePath of Array.from(this._files.keys())) {
            if (filePath.startsWith(`${normalized}/`)) {
                this._files.delete(filePath);
            }
        }
        for (const directory of Array.from(this._directories.keys())) {
            if (directory === normalized || directory.startsWith(`${normalized}/`)) {
                this._directories.delete(directory);
            }
        }
        return true;
    }

    getSearchPaths(): string[] {
        return [...this._searchPaths];
    }

    setSearchPaths(searchPaths: string[]): void {
        this._searchPaths = [...searchPaths];
    }

    purgeCachedEntries(): void {
        this.purgeCount++;
    }

    listFiles(dirPath: string): string[] {
        const normalized = this.normalize(dirPath);
        const prefix = `${normalized}/`;
        const names = new Set<string>();
        for (const directory of this._directories) {
            if (directory.startsWith(prefix)) {
                const rest = directory.slice(prefix.length);
                const child = rest.split("/")[0];
                if (child) {
                    names.add(`${prefix}${child}`);
                }
            }
        }
        for (const filePath of this._files.keys()) {
            if (filePath.startsWith(prefix)) {
                const rest = filePath.slice(prefix.length);
                const child = rest.split("/")[0];
                if (child) {
                    names.add(`${prefix}${child}`);
                }
            }
        }
        return Array.from(names);
    }

    listFilesRecursively(dirPath: string, files: string[]): void {
        const normalized = this.normalize(dirPath);
        for (const directory of Array.from(this._directories).sort()) {
            if (directory !== normalized && directory.startsWith(`${normalized}/`)) {
                files.push(directory);
            }
        }
        for (const filePath of Array.from(this._files.keys()).sort()) {
            if (filePath.startsWith(`${normalized}/`)) {
                files.push(filePath);
            }
        }
    }

    fullPathForFilename(filename: string): string {
        const normalized = this.normalize(filename);
        if (this.isFileExist(normalized)) {
            return normalized;
        }
        for (const searchPath of this._searchPaths) {
            const candidate = this.normalize(`${searchPath}/${filename}`);
            if (this.isFileExist(candidate)) {
                return candidate;
            }
        }

        return filename;
    }

    renameFile(oldPath: string, newPath: string): boolean {
        const from = this.normalize(oldPath);
        const to = this.normalize(newPath);
        if (this._files.has(from)) {
            const value = this._files.get(from);
            if (value != null) {
                this._files.set(to, value);
            }
            this._files.delete(from);
            this.ensureParentDirectories(to);
            return true;
        }
        if (!this._directories.has(from)) {
            return false;
        }

        this._directories.add(to);
        for (const directory of Array.from(this._directories)) {
            if (directory.startsWith(`${from}/`)) {
                this._directories.add(`${to}${directory.slice(from.length)}`);
                this._directories.delete(directory);
            }
        }
        for (const [filePath, value] of Array.from(this._files.entries())) {
            if (filePath.startsWith(`${from}/`)) {
                this._files.set(`${to}${filePath.slice(from.length)}`, value);
                this._files.delete(filePath);
            }
        }
        this._directories.delete(from);
        return true;
    }

    private ensureParentDirectories(path: string): void {
        const parts = this.normalize(path).split("/").filter(Boolean);
        let current = "";
        for (let index = 0; index < parts.length - 1; index++) {
            current += `/${parts[index]}`;
            this._directories.add(current);
        }
    }

    private normalize(path: string): string {
        return path.replace(/\\/g, "/").replace(/\/+/g, "/").replace(/\/$/, "") || "/";
    }
}

class FakeCocosHotUpdateFileUtilsWithBrokenListFiles extends FakeCocosHotUpdateFileUtils {
    override listFiles(_dirPath: string): string[] {
        return undefined as unknown as string[];
    }
}

async function testCocosHotUpdateVersionStoreUsesHistoryWhenListFilesUnavailable(): Promise<void> {
    const fileUtils = new FakeCocosHotUpdateFileUtilsWithBrokenListFiles();
    const root = "/writable/fl-framework-hot-update/game/prod";
    const store = new CocosHotUpdateFileVersionStore({
        appId: "game",
        channel: "prod",
        fileUtils
    });
    const createVersion = (versionId: string, createdAt: number): HotUpdateVersionInfo => ({
        activatedAt: null,
        channel: "prod",
        createdAt,
        downloadedBytes: 10,
        downloadedFiles: 1,
        engineVersion: null,
        health: "unknown",
        lastUsedAt: null,
        manifestHash: "",
        nativeVersion: null,
        searchPaths: [`/hot/${versionId}/`],
        status: "ready",
        totalBytes: 10,
        totalFiles: 1,
        version: versionId,
        versionId
    });

    await store.saveVersion(createVersion("1.1.0", 1000));
    await store.saveVersion(createVersion("1.2.0", 2000));

    assert.equal(fileUtils.isFileExist(`${root}/history.json`), true);
    assert.deepEqual((await store.listVersions()).map((version) => version.versionId), ["1.1.0", "1.2.0"]);

    await store.deleteVersion("1.1.0");

    assert.deepEqual((await store.listVersions()).map((version) => version.versionId), ["1.2.0"]);
}

async function testCocosHotUpdateBootAutoRollback(): Promise<void> {
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    const root = "/writable/fl-framework-hot-update/game/prod";
    const now = 2000;
    const badVersion: HotUpdateVersionInfo = {
        activatedAt: now,
        channel: "prod",
        createdAt: now,
        downloadedBytes: 10,
        downloadedFiles: 1,
        engineVersion: null,
        health: "pending",
        lastUsedAt: now,
        manifestHash: "",
        nativeVersion: null,
        searchPaths: ["/hot/bad/"],
        status: "active",
        totalBytes: 10,
        totalFiles: 1,
        version: "bad",
        versionId: "bad"
    };
    const goodVersion: HotUpdateVersionInfo = {
        ...badVersion,
        health: "healthy",
        searchPaths: ["/hot/good/"],
        status: "previous",
        version: "good",
        versionId: "good"
    };
    const activeState: HotUpdateActiveState = {
        activeVersionId: "bad",
        activatedAt: now,
        pendingHealthBoots: 2,
        previousVersionId: "good",
        requiresHealthCheck: true,
        searchPaths: ["/hot/bad/"]
    };

    fileUtils.writeStringToFile(JSON.stringify(activeState), `${root}/active.json`);
    fileUtils.writeStringToFile(JSON.stringify(badVersion), `${root}/slots/bad/state.json`);
    fileUtils.writeStringToFile(JSON.stringify(goodVersion), `${root}/slots/good/state.json`);

    const result = applyCocosHotUpdateSearchPaths({
        appId: "game",
        channel: "prod",
        fileUtils,
        maxPendingHealthBoots: 2
    });

    assert.equal(result.rolledBack, true);
    assert.equal(result.activeVersionId, "good");
    assert.deepEqual(fileUtils.getSearchPaths().slice(0, 2), ["/hot/good/", "/base/"]);
    const nextActiveState = JSON.parse(fileUtils.getStringFromFile(`${root}/active.json`)) as HotUpdateActiveState;
    assert.equal(nextActiveState.activeVersionId, "good");
    const nextBadVersion = JSON.parse(fileUtils.getStringFromFile(`${root}/slots/bad/state.json`)) as HotUpdateVersionInfo;
    assert.equal(nextBadVersion.status, "broken");
}

async function testCocosHotUpdateBootFiltersTransientSearchPathsAndBuildsChain(): Promise<void> {
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    const root = "/writable/fl-framework-hot-update/game/prod";
    const createVersion = (versionId: string, createdAt: number): HotUpdateVersionInfo => ({
        activatedAt: createdAt,
        channel: "prod",
        createdAt,
        downloadedBytes: 10,
        downloadedFiles: 1,
        engineVersion: null,
        health: "healthy",
        lastUsedAt: createdAt,
        manifestHash: "",
        nativeVersion: null,
        searchPaths: [`/hot/${versionId}/`],
        status: versionId === "1.1.9" ? "active" : "previous",
        totalBytes: 10,
        totalFiles: 1,
        version: versionId,
        versionId
    });
    const activeState: HotUpdateActiveState = {
        activeVersionId: "1.1.9",
        activatedAt: 3000,
        pendingHealthBoots: 0,
        previousVersionId: "1.1.6",
        requiresHealthCheck: false,
        searchPaths: ["/hot/1.1.9/"]
    };

    fileUtils.writeStringToFile(JSON.stringify({ versionIds: ["1.1.5", "1.1.6", "1.1.9"] }), `${root}/history.json`);
    fileUtils.writeStringToFile(JSON.stringify(createVersion("1.1.5", 1000)), `${root}/slots/1.1.5/state.json`);
    fileUtils.writeStringToFile(JSON.stringify(createVersion("1.1.6", 2000)), `${root}/slots/1.1.6/state.json`);
    fileUtils.writeStringToFile(JSON.stringify(createVersion("1.1.9", 3000)), `${root}/slots/1.1.9/state.json`);
    fileUtils.writeStringToFile(JSON.stringify(activeState), `${root}/active.json`);
    fileUtils.setSearchPaths([
        "/hot/1.1.9/",
        `${root}/check-cache/`,
        "/hot/1.1.6/",
        `${root}/slots/1.1.10_temp/`,
        "/base/"
    ]);

    const result = applyCocosHotUpdateSearchPaths({
        appId: "game",
        channel: "prod",
        fileUtils
    });

    assert.equal(result.applied, true);
    assert.equal(result.activeVersionId, "1.1.9");
    assert.deepEqual(fileUtils.getSearchPaths(), [
        "/hot/1.1.9/",
        "/hot/1.1.6/",
        "/hot/1.1.5/",
        "/base/"
    ]);
}

async function testCocosNativeHotUpdateBackendRollbackGateSkipsNativeManifestCheck(): Promise<void> {
    const ccModule = require("cc") as { native?: unknown };
    const previousNative = ccModule.native;
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    let assetsManagerCreated = false;

    class CrashingAssetsManager {
        constructor() {
            assetsManagerCreated = true;
        }

        checkUpdate(): void {
            throw new Error("native checkUpdate should not run for rollback gate");
        }
    }

    try {
        ccModule.native = {
            AssetsManager: CrashingAssetsManager,
            fileUtils
        };
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        FakeXMLHttpRequest.behaviors = [{
            responseText: JSON.stringify({
                flReleaseGate: {
                    appliesToVersions: ["1.1.13"],
                    id: "rollback-1.1.13-to-1.1.11",
                    phase: "rollback",
                    targetVersion: "1.1.11"
                },
                version: "1.1.14"
            }),
            type: "success"
        }];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify({
            remoteVersionUrl: "http://127.0.0.1:8999/hotupdate/dev/version.manifest",
            version: "1.1.13"
        }), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const backend = new CocosNativeHotUpdateBackend({
            appId: "game",
            channel: "prod",
            localManifestUrl: "/manifest/project.manifest",
            now: () => 1234,
            versionStore: store
        });

        const result = await backend.checkForUpdate({
            appId: "game",
            channel: "prod",
            localVersion: "1.1.13"
        });

        assert.equal(assetsManagerCreated, false);
        assert.equal(result.hasUpdate, false);
        assert.equal(result.localVersion, "1.1.13");
        assert.equal(result.remoteVersion, "1.1.14");
        assert.equal(result.releaseGate?.phase, "rollback");
        assert.equal(result.releaseGate?.targetVersion, "1.1.11");
    } finally {
        ccModule.native = previousNative;
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosNativeHotUpdateBackendReusesBootVersionManifestSnapshot(): Promise<void> {
    const ccModule = require("cc") as { native?: unknown };
    const previousNative = ccModule.native;
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    let assetsManagerCreated = false;

    class CrashingAssetsManager {
        constructor() {
            assetsManagerCreated = true;
        }

        checkUpdate(): void {
            throw new Error("native checkUpdate should not run for rollback gate");
        }
    }

    try {
        ccModule.native = {
            AssetsManager: CrashingAssetsManager,
            fileUtils
        };
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify({
            remoteVersionUrl: "http://127.0.0.1:8999/hotupdate/dev/version.manifest",
            version: "1.1.13"
        }), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const versionManifest = {
            flReleaseGate: {
                appliesToVersions: ["1.1.13"],
                id: "rollback-boot-snapshot",
                phase: "rollback",
                targetVersion: "1.1.11"
            },
            version: "1.1.14"
        };
        const backend = new CocosNativeHotUpdateBackend({
            appId: "game",
            channel: "prod",
            localManifestUrl: "/manifest/project.manifest",
            now: () => 1234,
            versionManifestSnapshot: {
                raw: versionManifest,
                text: JSON.stringify(versionManifest),
                url: "http://127.0.0.1:8999/hotupdate/dev/version.manifest",
                version: "1.1.14"
            },
            versionStore: store
        });

        const result = await backend.checkForUpdate({
            appId: "game",
            channel: "prod",
            localVersion: "1.1.13"
        });

        assert.equal(FakeXMLHttpRequest.instances.length, 0);
        assert.equal(assetsManagerCreated, false);
        assert.equal(result.hasUpdate, false);
        assert.equal(result.remoteVersion, "1.1.14");
        assert.equal(result.releaseGate?.phase, "rollback");
        assert.equal(result.releaseGate?.targetVersion, "1.1.11");
    } finally {
        ccModule.native = previousNative;
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosNativeHotUpdateBackendPreloadGateUsesRemoteVersionManifest(): Promise<void> {
    const ccModule = require("cc") as { native?: unknown };
    const previousNative = ccModule.native;
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    let assetsManagerCreated = false;
    let checkUpdateCalled = false;

    const eventCodes = {
        ALREADY_UP_TO_DATE: 1,
        ERROR_DOWNLOAD_MANIFEST: 2,
        ERROR_NO_LOCAL_MANIFEST: 3,
        ERROR_PARSE_MANIFEST: 4,
        NEW_VERSION_FOUND: 5
    };

    class FakeManifest {
        constructor(private readonly _version: string) {}

        getSearchPaths(): string[] {
            return [];
        }

        getVersion(): string {
            return this._version;
        }
    }

    class FakeCheckEvent {
        getAssetId(): string {
            return "";
        }

        getCURLECode(): number {
            return 0;
        }

        getCURLMCode(): number {
            return 0;
        }

        getDownloadedBytes(): number {
            return 0;
        }

        getDownloadedFiles(): number {
            return 0;
        }

        getEventCode(): number {
            return eventCodes.NEW_VERSION_FOUND;
        }

        getMessage(): string {
            return "";
        }

        getPercent(): number {
            return 0;
        }

        getPercentByFile(): number {
            return 0;
        }

        getTotalBytes(): number {
            return 100;
        }

        getTotalFiles(): number {
            return 2;
        }

        isResuming(): boolean {
            return false;
        }
    }

    class CheckingAssetsManager {
        private _callback: ((event: FakeCheckEvent) => void) | null = null;

        constructor() {
            assetsManagerCreated = true;
        }

        checkUpdate(): void {
            checkUpdateCalled = true;
            this._callback?.(new FakeCheckEvent());
        }

        getDownloadedBytes(): number {
            return 0;
        }

        getDownloadedFiles(): number {
            return 0;
        }

        getLocalManifest(): FakeManifest {
            return new FakeManifest("1.1.19");
        }

        getRemoteManifest(): FakeManifest {
            return new FakeManifest("1.1.20");
        }

        getTotalBytes(): number {
            return 100;
        }

        getTotalFiles(): number {
            return 2;
        }

        setEventCallback(callback: ((event: FakeCheckEvent) => void) | (() => void)): void {
            this._callback = callback as (event: FakeCheckEvent) => void;
        }

        setVersionCompareHandle(): void {}
    }

    try {
        ccModule.native = {
            AssetsManager: CheckingAssetsManager,
            EventAssetsManager: eventCodes,
            fileUtils
        };
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        FakeXMLHttpRequest.behaviors = [{
            responseText: JSON.stringify({
                flReleaseGate: {
                    appliesToVersions: ["1.1.19"],
                    id: "preload-1.1.19-to-1.1.20",
                    phase: "preload",
                    resumeDownload: true,
                    targetVersion: "1.1.20"
                },
                version: "1.1.20"
            }),
            type: "success"
        }];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify({
            remoteVersionUrl: "http://127.0.0.1:8999/hotupdate/dev/version.manifest",
            version: "1.1.19"
        }), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const backend = new CocosNativeHotUpdateBackend({
            appId: "game",
            channel: "prod",
            localManifestUrl: "/manifest/project.manifest",
            now: () => 1234,
            versionStore: store
        });

        const result = await backend.checkForUpdate({
            appId: "game",
            channel: "prod",
            localVersion: "1.1.19"
        });

        assert.equal(assetsManagerCreated, true);
        assert.equal(checkUpdateCalled, true);
        assert.equal(result.hasUpdate, true);
        assert.equal(result.localVersion, "1.1.19");
        assert.equal(result.remoteVersion, "1.1.20");
        assert.equal(result.releaseGate?.phase, "preload");
        assert.equal(result.releaseGate?.targetVersion, "1.1.20");
        assert.deepEqual(result.releaseGate?.appliesToVersions, ["1.1.19"]);
    } finally {
        ccModule.native = previousNative;
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosNativeHotUpdateBackendRollbackAppliesRuntimeSearchPaths(): Promise<void> {
    const ccModule = require("cc") as { native?: unknown };
    const previousNative = ccModule.native;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    const root = "/writable/fl-framework-hot-update/game/prod";
    const createVersion = (
        versionId: string,
        createdAt: number,
        status: HotUpdateVersionInfo["status"],
        health: HotUpdateVersionInfo["health"] = "healthy"
    ): HotUpdateVersionInfo => ({
        activatedAt: createdAt,
        channel: "prod",
        createdAt,
        downloadedBytes: 10,
        downloadedFiles: 1,
        engineVersion: null,
        health,
        lastUsedAt: createdAt,
        manifestHash: "",
        nativeVersion: null,
        searchPaths: [`/hot/${versionId}/`],
        status,
        totalBytes: 10,
        totalFiles: 1,
        version: versionId,
        versionId
    });

    try {
        ccModule.native = {
            AssetsManager: function FakeAssetsManager() {},
            fileUtils
        };
        CocosSys.localStorage.clear();
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const version110 = createVersion("1.1.0", 1000, "previous");
        const version119 = createVersion("1.1.9", 2000, "previous");
        const version1111 = createVersion("1.1.11", 3000, "broken", "broken");
        await store.saveVersion(version110);
        await store.saveVersion(version119);
        await store.saveVersion(version1111);
        fileUtils.setSearchPaths([
            "/hot/1.1.11/",
            "/hot/1.1.9/",
            `${root}/check-cache/`,
            "/base/"
        ]);

        const backend = new CocosNativeHotUpdateBackend({
            appId: "game",
            channel: "prod",
            localManifestUrl: "project.manifest",
            versionStore: store
        });
        backend.applyVersion(version119, {
            reason: "rollback"
        });

        const expectedSearchPaths = [
            "/hot/1.1.9/",
            "/hot/1.1.0/",
            "/base/"
        ];
        assert.deepEqual(fileUtils.getSearchPaths(), expectedSearchPaths);
        assert.deepEqual(JSON.parse(CocosSys.localStorage.getItem("HotUpdateSearchPaths") || "[]"), expectedSearchPaths);
        assert.equal(fileUtils.purgeCount, 1);
    } finally {
        ccModule.native = previousNative;
        CocosSys.localStorage.clear();
    }
}

async function testCocosNativeHotUpdateBackendRollbackToEmbeddedAppliesRuntimeSearchPaths(): Promise<void> {
    const ccModule = require("cc") as { native?: unknown };
    const previousNative = ccModule.native;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    const createVersion = (versionId: string): HotUpdateVersionInfo => ({
        activatedAt: 1000,
        channel: "prod",
        createdAt: 1000,
        downloadedBytes: 10,
        downloadedFiles: 1,
        engineVersion: null,
        health: "healthy",
        lastUsedAt: 1000,
        manifestHash: "",
        nativeVersion: null,
        searchPaths: [`/hot/${versionId}/`],
        status: "active",
        totalBytes: 10,
        totalFiles: 1,
        version: versionId,
        versionId
    });

    try {
        ccModule.native = {
            AssetsManager: function FakeAssetsManager() {},
            fileUtils
        };
        CocosSys.localStorage.clear();
        CocosSys.localStorage.setItem("HotUpdateSearchPaths", JSON.stringify(["/hot/1.1.9/", "/base/"]));
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        await store.saveVersion(createVersion("1.1.9"));
        fileUtils.setSearchPaths([
            "/hot/1.1.9/",
            "/base/"
        ]);

        const backend = new CocosNativeHotUpdateBackend({
            appId: "game",
            channel: "prod",
            localManifestUrl: "project.manifest",
            versionStore: store
        });
        backend.rollbackToEmbedded({
            reason: "rollback_to_embedded"
        });

        assert.deepEqual(fileUtils.getSearchPaths(), ["/base/"]);
        assert.equal(CocosSys.localStorage.getItem("HotUpdateSearchPaths"), null);
        assert.equal(fileUtils.purgeCount, 1);
    } finally {
        ccModule.native = previousNative;
        CocosSys.localStorage.clear();
    }
}

async function testCocosHotUpdateBootDoesNotRollbackToBrokenPrevious(): Promise<void> {
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    const root = "/writable/fl-framework-hot-update/game/prod";
    const now = 3000;
    const activeVersion: HotUpdateVersionInfo = {
        activatedAt: now,
        channel: "prod",
        createdAt: now,
        downloadedBytes: 10,
        downloadedFiles: 1,
        engineVersion: null,
        health: "pending",
        lastUsedAt: now,
        manifestHash: "",
        nativeVersion: null,
        searchPaths: ["/hot/current/"],
        status: "active",
        totalBytes: 10,
        totalFiles: 1,
        version: "current",
        versionId: "current"
    };
    const brokenPrevious: HotUpdateVersionInfo = {
        ...activeVersion,
        health: "broken",
        searchPaths: ["/hot/broken/"],
        status: "broken",
        version: "broken",
        versionId: "broken"
    };
    const activeState: HotUpdateActiveState = {
        activeVersionId: "current",
        activatedAt: now,
        pendingHealthBoots: 2,
        previousVersionId: "broken",
        requiresHealthCheck: true,
        searchPaths: ["/hot/current/"]
    };

    fileUtils.writeStringToFile(JSON.stringify(activeState), `${root}/active.json`);
    fileUtils.writeStringToFile(JSON.stringify(activeVersion), `${root}/slots/current/state.json`);
    fileUtils.writeStringToFile(JSON.stringify(brokenPrevious), `${root}/slots/broken/state.json`);

    const result = applyCocosHotUpdateSearchPaths({
        appId: "game",
        channel: "prod",
        fileUtils,
        maxPendingHealthBoots: 2
    });

    assert.equal(result.rolledBack, true);
    assert.equal(result.applied, false);
    assert.equal(result.activeVersionId, null);
    assert.equal(result.reason, "rolled_back_to_embedded");
    assert.deepEqual(fileUtils.getSearchPaths(), ["/base/"]);
    assert.equal(fileUtils.isFileExist(`${root}/active.json`), false);
    const nextActiveVersion = JSON.parse(fileUtils.getStringFromFile(`${root}/slots/current/state.json`)) as HotUpdateVersionInfo;
    assert.equal(nextActiveVersion.status, "broken");
}

async function testCocosJsHotUpdateBackendRollbackGateReadsVersionManifestOnly(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    try {
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        FakeXMLHttpRequest.behaviors = [{
            responseText: JSON.stringify({
                flReleaseGate: {
                    phase: "rollback",
                    targetVersion: "1.1.11"
                },
                version: "1.1.14"
            }),
            type: "success"
        }];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify({
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            version: "1.1.13"
        }), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const backend = new CocosJsHotUpdateBackend({
            appId: "game",
            channel: "prod",
            fileUtils,
            localManifestUrl: "/manifest/project.manifest",
            requestCacheBust: false,
            versionStore: store
        });

        const result = await backend.checkForUpdate({
            appId: "game",
            channel: "prod",
            localVersion: "1.1.13"
        });

        assert.equal(result.hasUpdate, false);
        assert.equal(result.remoteVersion, "1.1.14");
        assert.equal(result.releaseGate?.phase, "rollback");
        assert.equal(FakeXMLHttpRequest.instances.length, 1);
        assert.equal(FakeXMLHttpRequest.instances[0].url, "http://127.0.0.1/hot/version.manifest");
    } finally {
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosJsHotUpdateBackendReusesBootVersionManifestSnapshot(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    try {
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        const localManifest = {
            assets: {},
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            searchPaths: [],
            version: "1.1.0"
        };
        const versionManifest = {
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            version: "1.1.1"
        };
        const remoteProjectManifest = {
            ...localManifest,
            assets: {},
            version: "1.1.1"
        };
        FakeXMLHttpRequest.behaviors = [{
            responseText: JSON.stringify(remoteProjectManifest),
            type: "success"
        }];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify(localManifest), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const backend = new CocosJsHotUpdateBackend({
            appId: "game",
            channel: "prod",
            fileUtils,
            localManifestUrl: "/manifest/project.manifest",
            requestCacheBust: false,
            versionManifestSnapshot: {
                raw: versionManifest,
                text: JSON.stringify(versionManifest),
                url: "http://127.0.0.1/hot/version.manifest",
                version: "1.1.1"
            },
            versionStore: store
        });

        const result = await backend.checkForUpdate({
            appId: "game",
            channel: "prod",
            localVersion: "1.1.0"
        });

        assert.equal(result.hasUpdate, true);
        assert.equal(result.remoteVersion, "1.1.1");
        assert.equal(FakeXMLHttpRequest.instances.length, 1);
        assert.equal(FakeXMLHttpRequest.instances[0].url, "http://127.0.0.1/hot/project.manifest");
    } finally {
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosJsHotUpdateBackendSkipsForceActivateProjectManifestAfterTargetActive(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    try {
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        const localManifest = {
            assets: {},
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            searchPaths: [],
            version: "1.1.1"
        };
        const versionManifest = {
            flReleaseGate: {
                appliesToVersions: ["1.1.0"],
                id: "force-activate-1.1.0-to-1.1.1",
                phase: "force_activate",
                targetVersion: "1.1.1"
            },
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            version: "1.1.1"
        };
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify(localManifest), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const backend = new CocosJsHotUpdateBackend({
            appId: "game",
            channel: "prod",
            fileUtils,
            localManifestUrl: "/manifest/project.manifest",
            requestCacheBust: false,
            versionManifestSnapshot: {
                raw: versionManifest,
                text: JSON.stringify(versionManifest),
                url: "http://127.0.0.1/hot/version.manifest",
                version: "1.1.1"
            },
            versionStore: store
        });

        const result = await backend.checkForUpdate({
            appId: "game",
            channel: "prod",
            localVersion: "1.1.1"
        });

        assert.equal(result.hasUpdate, false);
        assert.equal(result.remoteVersion, "1.1.1");
        assert.equal(result.releaseGate?.phase, "force_activate");
        assert.equal(FakeXMLHttpRequest.instances.length, 0);
    } finally {
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosJsHotUpdateBackendSkipsForceActivateProjectManifestWhenTargetSlotActive(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    const root = "/writable/fl-framework-hot-update/game/prod";
    try {
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        const localManifest = {
            assets: {},
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            searchPaths: [],
            version: "1.1.1"
        };
        const versionManifest = {
            flReleaseGate: {
                appliesToVersions: ["1.1.1"],
                id: "force-activate-1.1.1-to-1.1.2",
                phase: "force_activate",
                targetVersion: "1.1.2"
            },
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            version: "1.1.2"
        };
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify(localManifest), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        await store.saveVersion({
            activatedAt: 2000,
            channel: "prod",
            createdAt: 2000,
            downloadedBytes: 10,
            downloadedFiles: 1,
            engineVersion: null,
            health: "healthy",
            lastUsedAt: 2000,
            manifestHash: "",
            nativeVersion: null,
            searchPaths: [`${root}/slots/1.1.2/`],
            status: "active",
            totalBytes: 10,
            totalFiles: 1,
            version: "1.1.2",
            versionId: "1.1.2"
        });
        const backend = new CocosJsHotUpdateBackend({
            appId: "game",
            channel: "prod",
            fileUtils,
            localManifestUrl: "/manifest/project.manifest",
            requestCacheBust: false,
            versionManifestSnapshot: {
                raw: versionManifest,
                text: JSON.stringify(versionManifest),
                url: "http://127.0.0.1/hot/version.manifest",
                version: "1.1.2"
            },
            versionStore: store
        });

        const result = await backend.checkForUpdate({
            appId: "game",
            channel: "prod",
            localVersion: "1.1.1"
        });

        assert.equal(result.hasUpdate, false);
        assert.equal(result.remoteVersion, "1.1.2");
        assert.equal(result.releaseGate?.phase, "force_activate");
        assert.equal(FakeXMLHttpRequest.instances.length, 0);
    } finally {
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosJsHotUpdateBackendSkipsForceActivateProjectManifestWhenActiveStateMatchesTarget(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    try {
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        const localManifest = {
            assets: {},
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            searchPaths: [],
            version: "1.1.1"
        };
        const versionManifest = {
            flReleaseGate: {
                appliesToVersions: ["1.1.1"],
                id: "force-activate-1.1.1-to-1.1.2",
                phase: "force_activate",
                targetVersion: "1.1.2"
            },
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            version: "1.1.2"
        };
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify(localManifest), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        await store.writeActiveState({
            activeVersionId: "1.1.2",
            activatedAt: 2000,
            pendingHealthBoots: 0,
            previousVersionId: "1.1.1",
            requiresHealthCheck: false,
            searchPaths: ["/writable/fl-framework-hot-update/game/prod/slots/1.1.2/"]
        });
        const backend = new CocosJsHotUpdateBackend({
            appId: "game",
            channel: "prod",
            fileUtils,
            localManifestUrl: "/manifest/project.manifest",
            requestCacheBust: false,
            versionManifestSnapshot: {
                raw: versionManifest,
                text: JSON.stringify(versionManifest),
                url: "http://127.0.0.1/hot/version.manifest",
                version: "1.1.2"
            },
            versionStore: store
        });

        const result = await backend.checkForUpdate({
            appId: "game",
            channel: "prod",
            localVersion: "1.1.1"
        });

        assert.equal(result.hasUpdate, false);
        assert.equal(result.remoteVersion, "1.1.2");
        assert.equal(result.releaseGate?.phase, "force_activate");
        assert.equal(FakeXMLHttpRequest.instances.length, 0);
    } finally {
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosJsHotUpdateBackendSkipsPreloadProjectManifestWhenTargetReady(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    const root = "/writable/fl-framework-hot-update/game/prod";
    try {
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        const localManifest = {
            assets: {},
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            searchPaths: [],
            version: "1.1.0"
        };
        const versionManifest = {
            flReleaseGate: {
                appliesToVersions: ["1.1.0"],
                id: "preload-1.1.0-to-1.1.1",
                phase: "preload",
                targetVersion: "1.1.1"
            },
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            version: "1.1.1"
        };
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify(localManifest), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        await store.saveVersion({
            activatedAt: null,
            channel: "prod",
            createdAt: 2000,
            downloadedBytes: 10,
            downloadedFiles: 1,
            engineVersion: null,
            health: "healthy",
            lastUsedAt: null,
            manifestHash: "",
            nativeVersion: null,
            searchPaths: [`${root}/slots/1.1.1/`],
            status: "ready",
            totalBytes: 10,
            totalFiles: 1,
            version: "1.1.1",
            versionId: "1.1.1"
        });
        const backend = new CocosJsHotUpdateBackend({
            appId: "game",
            channel: "prod",
            fileUtils,
            localManifestUrl: "/manifest/project.manifest",
            requestCacheBust: false,
            versionManifestSnapshot: {
                raw: versionManifest,
                text: JSON.stringify(versionManifest),
                url: "http://127.0.0.1/hot/version.manifest",
                version: "1.1.1"
            },
            versionStore: store
        });

        const result = await backend.checkForUpdate({
            appId: "game",
            channel: "prod",
            localVersion: "1.1.0"
        });

        assert.equal(result.hasUpdate, false);
        assert.equal(result.releaseGate?.phase, "preload");
        assert.equal(FakeXMLHttpRequest.instances.length, 0);
    } finally {
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosJsHotUpdateBackendDownloadsAndActivatesChangedAssets(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    const root = "/writable/fl-framework-hot-update/game/prod";
    const newMain = "console.log('1.1.1');";
    try {
        CocosSys.localStorage.clear();
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        const localManifest = {
            assets: {
                "main.js": {
                    md5: md5Text("console.log('1.1.0');"),
                    size: "console.log('1.1.0');".length
                }
            },
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            searchPaths: [],
            version: "1.1.0"
        };
        const remoteProjectManifest = {
            ...localManifest,
            assets: {
                "main.js": {
                    md5: md5Text(newMain),
                    size: new TextEncoder().encode(newMain).length
                }
            },
            version: "1.1.1"
        };
        FakeXMLHttpRequest.behaviors = [
            {
                responseText: JSON.stringify({
                    packageUrl: "http://127.0.0.1/hot/",
                    remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
                    remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
                    version: "1.1.1"
                }),
                type: "success"
            },
            {
                responseText: JSON.stringify(remoteProjectManifest),
                type: "success"
            },
            {
                response: textToArrayBuffer(newMain),
                responseText: newMain,
                type: "success"
            }
        ];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify(localManifest), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const backend = new CocosJsHotUpdateBackend({
            appId: "game",
            channel: "prod",
            fileUtils,
            localManifestUrl: "/manifest/project.manifest",
            now: () => 1000,
            requestCacheBust: false,
            versionStore: store
        });
        const service = new FLHotUpdateService({
            appId: "game",
            backend,
            channel: "prod",
            localVersion: "1.1.0",
            now: () => 2000,
            versionStore: store
        });

        const checkResult = await service.checkForUpdate();
        assert.equal(checkResult.hasUpdate, true);
        assert.equal(checkResult.totalFiles, 1);
        assert.equal(FakeXMLHttpRequest.instances.length, 2);

        const downloadResult = await service.preDownload();
        assert.equal(downloadResult.versionId, "1.1.1");
        assert.equal(fileUtils.getStringFromFile(`${root}/slots/1.1.1/main.js`), newMain);
        assert.equal(fileUtils.isDirectoryExist(`${root}/slots/1.1.1_temp`), false);
        assert.equal((await store.getVersion("1.1.1"))?.status, "ready");

        await service.activate("1.1.1", {
            restart: false
        });
        assert.deepEqual(fileUtils.getSearchPaths(), [`${root}/slots/1.1.1/`, "/base/"]);
        assert.deepEqual(JSON.parse(CocosSys.localStorage.getItem("HotUpdateSearchPaths") || "[]"), [`${root}/slots/1.1.1/`, "/base/"]);
    } finally {
        CocosSys.localStorage.clear();
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosJsHotUpdateBackendUsesNativeDownloaderForAssetFiles(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    const previousIsNative = (CocosSys as unknown as { isNative?: boolean }).isNative;
    const previousDownloader = (CocosNative as unknown as { Downloader?: unknown }).Downloader;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    const root = "/writable/fl-framework-hot-update/game/prod";
    const newMain = "console.log('native downloader');";
    const nativeDownloads: Array<{ url: string; storagePath: string; identifier?: string }> = [];
    const nativeHints: unknown[] = [];

    try {
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        (CocosSys as unknown as { isNative?: boolean }).isNative = true;
        (CocosNative as unknown as { Downloader?: unknown }).Downloader = class FakeNativeDownloader {
            public onError?: (
                task: { requestURL: string; storagePath: string; identifier?: string },
                errorCode: number,
                errorCodeInternal: number,
                errorStr: string
            ) => void;
            public onProgress?: (
                task: { requestURL: string; storagePath: string; identifier?: string },
                bytesReceived: number,
                totalBytesReceived: number,
                totalBytesExpected: number
            ) => void;
            public onSuccess?: (task: { requestURL: string; storagePath: string; identifier?: string }) => void;

            constructor(hints?: unknown) {
                nativeHints.push(hints);
            }

            createDownloadTask(url: string, storagePath: string, identifier?: string): { requestURL: string; storagePath: string; identifier?: string } {
                const task = { identifier, requestURL: url, storagePath };
                nativeDownloads.push({ identifier, storagePath, url });
                const bytes = new TextEncoder().encode(newMain);
                fileUtils.writeDataToFile(bytes, storagePath);
                this.onProgress?.(task, bytes.length, bytes.length, bytes.length);
                this.onSuccess?.(task);
                return task;
            }
        };

        const localManifest = {
            assets: {},
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            searchPaths: [],
            version: "1.1.0"
        };
        const remoteProjectManifest = {
            ...localManifest,
            assets: {
                "main.js": {
                    md5: md5Text(newMain),
                    size: new TextEncoder().encode(newMain).length
                }
            },
            version: "1.1.1"
        };
        FakeXMLHttpRequest.behaviors = [
            {
                responseText: JSON.stringify({
                    packageUrl: "http://127.0.0.1/hot/",
                    remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
                    remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
                    version: "1.1.1"
                }),
                type: "success"
            },
            {
                responseText: JSON.stringify(remoteProjectManifest),
                type: "success"
            }
        ];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify(localManifest), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const backend = new CocosJsHotUpdateBackend({
            appId: "game",
            channel: "prod",
            fileUtils,
            localManifestUrl: "/manifest/project.manifest",
            requestCacheBust: false,
            timeoutMs: 12000,
            versionStore: store
        });
        const service = new FLHotUpdateService({
            appId: "game",
            backend,
            channel: "prod",
            localVersion: "1.1.0",
            versionStore: store
        });

        await service.checkForUpdate();
        const result = await service.preDownload();

        assert.equal(result.versionId, "1.1.1");
        assert.equal(FakeXMLHttpRequest.instances.length, 2);
        assert.equal(nativeDownloads.length, 1);
        assert.equal(nativeDownloads[0].url, "http://127.0.0.1/hot/main.js");
        assert.equal(nativeDownloads[0].storagePath, `${root}/slots/1.1.1_temp/main.js`);
        assert.deepEqual(nativeHints[0], {
            tempFileNameSuffix: ".fl-download",
            timeoutInSeconds: 12
        });
        assert.equal(fileUtils.getStringFromFile(`${root}/slots/1.1.1/main.js`), newMain);
    } finally {
        globalThis.XMLHttpRequest = previousXhr;
        (CocosSys as unknown as { isNative?: boolean }).isNative = previousIsNative;
        (CocosNative as unknown as { Downloader?: unknown }).Downloader = previousDownloader;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosJsHotUpdateBackendResumeSkipsValidTempAsset(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    const root = "/writable/fl-framework-hot-update/game/prod";
    const newMain = "console.log('resume');";
    try {
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        const localManifest = {
            assets: {},
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            searchPaths: [],
            version: "1.1.0"
        };
        const remoteProjectManifest = {
            ...localManifest,
            assets: {
                "main.js": {
                    md5: md5Text(newMain),
                    size: new TextEncoder().encode(newMain).length
                }
            },
            version: "1.1.1"
        };
        FakeXMLHttpRequest.behaviors = [
            {
                responseText: JSON.stringify({
                    packageUrl: "http://127.0.0.1/hot/",
                    remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
                    remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
                    version: "1.1.1"
                }),
                type: "success"
            },
            {
                responseText: JSON.stringify(remoteProjectManifest),
                type: "success"
            }
        ];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify(localManifest), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const backend = new CocosJsHotUpdateBackend({
            appId: "game",
            channel: "prod",
            fileUtils,
            localManifestUrl: "/manifest/project.manifest",
            requestCacheBust: false,
            versionStore: store
        });
        const service = new FLHotUpdateService({
            appId: "game",
            backend,
            channel: "prod",
            localVersion: "1.1.0",
            versionStore: store
        });
        const checkResult = await service.checkForUpdate();
        const raw = checkResult.raw as { manifestHash: string; plan: { assets: unknown[] } };
        const tempRoot = `${root}/slots/1.1.1_temp`;
        fileUtils.writeDataToFile(new TextEncoder().encode(newMain), `${tempRoot}/main.js`);
        fileUtils.writeStringToFile(JSON.stringify({
            completedAssets: ["main.js"],
            complete: false,
            manifestHash: raw.manifestHash,
            plan: raw.plan.assets,
            updatedAt: 1000,
            version: "1.1.1",
            versionId: "1.1.1"
        }), `${tempRoot}/download-state.json`);

        const result = await service.resume();
        assert.equal(result.resumed, true);
        assert.equal(FakeXMLHttpRequest.instances.length, 2);
        assert.equal(fileUtils.getStringFromFile(`${root}/slots/1.1.1/main.js`), newMain);
    } finally {
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosJsHotUpdateBackendRejectsTraversalAssetPath(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    try {
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        FakeXMLHttpRequest.behaviors = [
            {
                responseText: JSON.stringify({
                    packageUrl: "http://127.0.0.1/hot/",
                    remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
                    remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
                    version: "1.1.1"
                }),
                type: "success"
            },
            {
                responseText: JSON.stringify({
                    assets: {
                        "../evil.js": {
                            md5: md5Text("evil"),
                            size: 4
                        }
                    },
                    packageUrl: "http://127.0.0.1/hot/",
                    remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
                    remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
                    version: "1.1.1"
                }),
                type: "success"
            }
        ];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify({
            assets: {},
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            version: "1.1.0"
        }), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const backend = new CocosJsHotUpdateBackend({
            appId: "game",
            channel: "prod",
            fileUtils,
            localManifestUrl: "/manifest/project.manifest",
            requestCacheBust: false,
            versionStore: store
        });

        await assert.rejects(() => backend.checkForUpdate({
            appId: "game",
            channel: "prod",
            localVersion: "1.1.0"
        }), /Invalid hot update asset path/);
    } finally {
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosJsHotUpdateBackendRepairsCommittedSlotState(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    const root = "/writable/fl-framework-hot-update/game/prod";
    try {
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
        const localManifest = {
            assets: {},
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            searchPaths: [],
            version: "1.1.0"
        };
        const committedManifest = {
            ...localManifest,
            assets: {
                "main.js": {
                    md5: md5Text("console.log('committed');"),
                    size: "console.log('committed');".length
                }
            },
            version: "1.1.1"
        };
        fileUtils.writeStringToFile(JSON.stringify(localManifest), "/manifest/project.manifest");
        fileUtils.writeStringToFile(JSON.stringify(committedManifest), `${root}/slots/1.1.1/project.manifest`);
        fileUtils.writeDataToFile(new TextEncoder().encode("console.log('committed');"), `${root}/slots/1.1.1/main.js`);
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const backend = new CocosJsHotUpdateBackend({
            appId: "game",
            channel: "prod",
            fileUtils,
            localManifestUrl: "/manifest/project.manifest",
            requestCacheBust: false,
            versionManifestSnapshot: {
                raw: {
                    packageUrl: "http://127.0.0.1/hot/",
                    remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
                    remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
                    version: "1.1.0"
                },
                text: JSON.stringify({
                    packageUrl: "http://127.0.0.1/hot/",
                    remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
                    remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
                    version: "1.1.0"
                }),
                url: "http://127.0.0.1/hot/version.manifest",
                version: "1.1.0"
            },
            versionStore: store
        });

        await backend.checkForUpdate({
            appId: "game",
            channel: "prod",
            localVersion: "1.1.0"
        });

        const repairedVersion = await store.getVersion("1.1.1");
        assert.equal(repairedVersion?.status, "ready");
        assert.equal(repairedVersion?.version, "1.1.1");
        assert.deepEqual(repairedVersion?.searchPaths, [`${root}/slots/1.1.1/`]);
        assert.equal(FakeXMLHttpRequest.instances.length, 0);
    } finally {
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosJsHotUpdateBackendRetriesAssetWithCacheBusterAfterMismatch(): Promise<void> {
    const previousXhr = globalThis.XMLHttpRequest;
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    const freshMain = "console.log('fresh');";
    const staleMain = "console.log('stale');";
    try {
        globalThis.XMLHttpRequest = FakeXMLHttpRequest as unknown as typeof XMLHttpRequest;
        const localManifest = {
            assets: {},
            packageUrl: "http://127.0.0.1/hot/",
            remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
            remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
            searchPaths: [],
            version: "1.1.0"
        };
        const remoteProjectManifest = {
            ...localManifest,
            assets: {
                "main.js": {
                    md5: md5Text(freshMain),
                    size: new TextEncoder().encode(freshMain).length
                }
            },
            version: "1.1.1"
        };
        FakeXMLHttpRequest.behaviors = [
            {
                responseText: JSON.stringify({
                    packageUrl: "http://127.0.0.1/hot/",
                    remoteManifestUrl: "http://127.0.0.1/hot/project.manifest",
                    remoteVersionUrl: "http://127.0.0.1/hot/version.manifest",
                    version: "1.1.1"
                }),
                type: "success"
            },
            {
                responseText: JSON.stringify(remoteProjectManifest),
                type: "success"
            },
            {
                response: textToArrayBuffer(staleMain),
                responseText: staleMain,
                type: "success"
            },
            {
                response: textToArrayBuffer(freshMain),
                responseText: freshMain,
                type: "success"
            }
        ];
        FakeXMLHttpRequest.instances = [];
        fileUtils.writeStringToFile(JSON.stringify(localManifest), "/manifest/project.manifest");
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const backend = new CocosJsHotUpdateBackend({
            appId: "game",
            channel: "prod",
            fileUtils,
            localManifestUrl: "/manifest/project.manifest",
            now: () => 1234,
            versionStore: store
        });
        const service = new FLHotUpdateService({
            appId: "game",
            backend,
            channel: "prod",
            localVersion: "1.1.0",
            versionStore: store
        });

        await service.checkForUpdate();
        const result = await service.preDownload();

        assert.equal(result.versionId, "1.1.1");
        assert.equal(FakeXMLHttpRequest.instances[2].url, "http://127.0.0.1/hot/main.js");
        assert.equal(FakeXMLHttpRequest.instances[3].url, "http://127.0.0.1/hot/main.js?_t=1234");
    } finally {
        globalThis.XMLHttpRequest = previousXhr;
        FakeXMLHttpRequest.behaviors = [];
        FakeXMLHttpRequest.instances = [];
    }
}

async function testCocosJsHotUpdateBackendRollbackAppliesRuntimeSearchPaths(): Promise<void> {
    const fileUtils = new FakeCocosHotUpdateFileUtils();
    const root = "/writable/fl-framework-hot-update/game/prod";
    const createVersion = (
        versionId: string,
        createdAt: number,
        status: HotUpdateVersionInfo["status"],
        health: HotUpdateVersionInfo["health"] = "healthy"
    ): HotUpdateVersionInfo => ({
        activatedAt: createdAt,
        channel: "prod",
        createdAt,
        downloadedBytes: 10,
        downloadedFiles: 1,
        engineVersion: null,
        health,
        lastUsedAt: createdAt,
        manifestHash: "",
        nativeVersion: null,
        searchPaths: [`/hot/${versionId}/`],
        status,
        totalBytes: 10,
        totalFiles: 1,
        version: versionId,
        versionId
    });

    CocosSys.localStorage.clear();
    try {
        const store = new CocosHotUpdateFileVersionStore({
            appId: "game",
            channel: "prod",
            fileUtils
        });
        const version110 = createVersion("1.1.0", 1000, "previous");
        const version119 = createVersion("1.1.9", 2000, "previous");
        const version1111 = createVersion("1.1.11", 3000, "broken", "broken");
        await store.saveVersion(version110);
        await store.saveVersion(version119);
        await store.saveVersion(version1111);
        fileUtils.setSearchPaths([
            "/hot/1.1.11/",
            "/hot/1.1.9/",
            `${root}/slots/1.1.12_temp/`,
            "/base/"
        ]);

        const backend = new CocosJsHotUpdateBackend({
            appId: "game",
            channel: "prod",
            fileUtils,
            localManifestUrl: "project.manifest",
            versionStore: store
        });
        backend.applyVersion(version119, {
            reason: "rollback"
        });

        const expectedSearchPaths = [
            "/hot/1.1.9/",
            "/hot/1.1.0/",
            "/base/"
        ];
        assert.deepEqual(fileUtils.getSearchPaths(), expectedSearchPaths);
        assert.deepEqual(JSON.parse(CocosSys.localStorage.getItem("HotUpdateSearchPaths") || "[]"), expectedSearchPaths);
        assert.equal(fileUtils.purgeCount, 1);
    } finally {
        CocosSys.localStorage.clear();
    }
}

async function testFrameworkExportsUnityAdapterNamespace(): Promise<void> {
    assert.ok((unityFrameworkExports as any).unityAdapter);
    assert.equal(typeof (unityFrameworkExports as any).unityAdapter.bindUnityFrameworkAdapters, "function");
    assert.equal(typeof (unityFrameworkExports as any).unityAdapter.bootstrapUnityFramework, "function");
    assert.equal(typeof (unityFrameworkExports as any).unityAdapter.createUnityNetworkChannel, "function");
    assert.equal(typeof (unityFrameworkExports as any).LogicalAssetAddressResolver, "function");
    assert.equal(typeof (unityFrameworkExports as any).UnityFrameworkDriver, "function");
    assert.equal(typeof (unityFrameworkExports as any).DefaultUnityAssetAddressResolver, "function");
    assert.equal(typeof (unityFrameworkExports as any).ConfigurableUnityAssetBridge, "function");
    assert.equal(typeof (unityFrameworkExports as any).UnityAssetHelper, "function");
    assert.equal(typeof (unityFrameworkExports as any).UnityAssetReleaseBackend, "function");
    assert.equal(typeof (unityFrameworkExports as any).UnityUICtrl, "function");
    assert.equal(typeof (unityFrameworkExports as any).UnityEntity, "function");
    assert.equal(typeof (unityFrameworkExports as any).UnityNetworkChannelHelper, "function");
    assert.equal(typeof (unityFrameworkExports as any).UnityJsonNetworkCodec, "function");
    assert.equal(typeof (unityFrameworkExports as any).UnityStorageBackend, "function");
}

async function testFrameworkExportsGodotAdapterNamespace(): Promise<void> {
    assert.ok((godotFrameworkExports as any).godotAdapter);
    assert.equal(typeof (godotFrameworkExports as any).godotAdapter.bindGodotFrameworkAdapters, "function");
    assert.equal(typeof (godotFrameworkExports as any).godotAdapter.bootstrapGodotFramework, "function");
    assert.equal(typeof (godotFrameworkExports as any).godotAdapter.createGodotNetworkChannel, "function");
    assert.equal(typeof (godotFrameworkExports as any).LogicalAssetAddressResolver, "function");
    assert.equal(typeof (godotFrameworkExports as any).GodotFrameworkDriver, "function");
    assert.equal(typeof (godotFrameworkExports as any).DefaultGodotAssetAddressResolver, "function");
    assert.equal(typeof (godotFrameworkExports as any).ConfigurableGodotAssetBridge, "function");
    assert.equal(typeof (godotFrameworkExports as any).GodotAssetHelper, "function");
    assert.equal(typeof (godotFrameworkExports as any).GodotAssetReleaseBackend, "function");
    assert.equal(typeof (godotFrameworkExports as any).GodotUICtrl, "function");
    assert.equal(typeof (godotFrameworkExports as any).GodotEntity, "function");
    assert.equal(typeof (godotFrameworkExports as any).GodotNetworkChannelHelper, "function");
    assert.equal(typeof (godotFrameworkExports as any).GodotJsonNetworkCodec, "function");
    assert.equal(typeof (godotFrameworkExports as any).bindGodotVirtualList, "function");
    assert.equal(typeof (godotFrameworkExports as any).GodotResourceLoaderAssetBridge, "function");
    assert.equal(typeof (godotFrameworkExports as any).GodotNativeNodeHandle, "function");
    assert.equal(typeof (godotFrameworkExports as any).ensureGodotMaskNode, "function");
    assert.equal(typeof (godotFrameworkExports as any).GodotStorageBackend, "function");
}

async function testStorageModuleSeparatesGlobalAccountAndCharacterScopes(): Promise<void> {
    const module = new StorageModule();
    module.setNamespace("godmud2");

    module.setString("volume", "80");
    module.setString("server", "na", { scope: StorageScopeType.Account, accountId: "alice" });
    module.setString("server", "eu", { scope: StorageScopeType.Account, accountId: "bob" });
    module.setJson("position", { x: 3, y: 5 }, { scope: StorageScopeType.Character, accountId: "alice", roleId: "knight" });
    module.setJson("position", { x: 8, y: 13 }, { scope: StorageScopeType.Character, accountId: "bob", characterId: "knight" });

    assert.equal(module.getString("volume"), "80");
    assert.equal(module.getString("server", { scope: StorageScopeType.Account, accountId: "alice" }), "na");
    assert.equal(module.getString("server", { scope: StorageScopeType.Account, accountId: "bob" }), "eu");
    assert.deepEqual(module.getJson("position", { scope: StorageScopeType.Character, accountId: "alice", roleId: "knight" }), { x: 3, y: 5 });
    assert.deepEqual(module.getJson("position", { scope: StorageScopeType.Character, accountId: "bob", characterId: "knight" }), { x: 8, y: 13 });
    assert.notEqual(
        module.resolveKey("position", { scope: StorageScopeType.Character, accountId: "alice", roleId: "knight" }).fullKey,
        module.resolveKey("position", { scope: StorageScopeType.Character, accountId: "bob", roleId: "knight" }).fullKey
    );
}

async function testStorageModuleClearsScopeWithoutTouchingOtherScopes(): Promise<void> {
    const module = new StorageModule();
    module.setNamespace("godmud2");

    module.setString("music", "on");
    module.setString("token", "account-token", { scope: StorageScopeType.Account, accountId: "alice" });
    module.setString("save", "role-save", { scope: StorageScopeType.Character, accountId: "alice", roleId: "knight" });

    const removed = module.clearScope({ scope: StorageScopeType.Account, accountId: "alice" });

    assert.equal(removed, 1);
    assert.equal(module.getString("music"), "on");
    assert.equal(module.getString("token", { scope: StorageScopeType.Account, accountId: "alice" }), null);
    assert.equal(module.getString("save", { scope: StorageScopeType.Character, accountId: "alice", roleId: "knight" }), "role-save");
}

async function testStorageModuleDefaultScopeAndCustomSegments(): Promise<void> {
    const module = new StorageModule();
    module.setDefaultScope({ scope: StorageScopeType.Account, accountId: "alice", segments: ["settings"] });
    module.setString("camera", "follow");

    assert.equal(module.getString("camera"), "follow");
    assert.equal(module.getString("camera", { scope: StorageScopeType.Account, accountId: "alice" }), null);
    assert.match(module.resolveKey("camera").fullKey, /account:alice:data:settings:camera$/);
}

async function testStorageModuleAcceptsScopeTypeAndScopeFactories(): Promise<void> {
    const module = new StorageModule();
    module.setNamespace("godmud2");

    module.setDefaultScope(StorageScopes.account("alice"));
    module.setString("token", "account-token", StorageScopeType.Account);
    module.setString("volume", "60", StorageScopeType.Global);
    module.setJson("save", { stage: 2 }, StorageScopes.role("alice", "knight"));
    module.setString("session-cache", "temp", StorageScopes.session("login-1", { segments: ["cache"] }));

    assert.equal(module.getString("token", StorageScopes.account("alice")), "account-token");
    assert.equal(module.getString("volume", StorageScopeType.Global), "60");
    assert.deepEqual(module.getJson("save", StorageScopes.role("alice", "knight")), { stage: 2 });
    assert.equal(module.getString("session-cache", { scope: StorageScopeType.Session, sessionId: "login-1", segments: ["cache"] }), "temp");
    assert.match(module.resolveKey("save", StorageScopes.role("alice", "knight")).fullKey, /account:alice:character:knight:save$/);
}

async function testStorageModuleRejectsInvalidScopedKeys(): Promise<void> {
    const module = new StorageModule();

    assert.throws(() => module.setString("", "bad"), FlFrameworkException);
    assert.throws(() => module.setString("token", "bad", { scope: StorageScopeType.Account }), FlFrameworkException);
    assert.throws(() => module.setString("save", "bad", { scope: StorageScopeType.Character, accountId: "alice" }), FlFrameworkException);
    assert.throws(() => module.setString("session", "bad", { scope: StorageScopeType.Session }), FlFrameworkException);
}

async function testStorageBackendsBridgeHostStorage(): Promise<void> {
    const browserStorage = new MemoryStorageBackend();
    const browserBackend = new BrowserLocalStorageBackend({ storage: browserStorage as any });
    browserBackend.setItem("browser:key", "value");
    assert.equal(browserStorage.getItem("browser:key"), "value");

    (CocosSys.localStorage as unknown as { clear(): void }).clear();
    const cocosBackend = new CocosLocalStorageBackend();
    cocosBackend.setItem("cocos:key", "value");
    assert.equal(cocosBackend.getItem("cocos:key"), "value");
    assert.deepEqual(cocosBackend.getAllKeys(), ["cocos:key"]);
}

async function testStorageHookBackendsUseProjectHooks(): Promise<void> {
    const items = new Map<string, string>();
    const hooks = {
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => {
            items.set(key, value);
        },
        removeItem: (key: string) => {
            items.delete(key);
        },
        getAllKeys: () => Array.from(items.keys())
    };

    const godotModule = new StorageModule();
    godotModule.setBackend(new GodotStorageBackend(hooks));
    godotModule.setString("save", "godot", { scope: StorageScopeType.Character, accountId: "a", roleId: "r" });

    const unityModule = new StorageModule();
    unityModule.setBackend(new UnityStorageBackend(hooks));
    unityModule.setString("save", "unity", { scope: StorageScopeType.Character, accountId: "a", roleId: "r2" });

    assert.equal(godotModule.getString("save", { scope: StorageScopeType.Character, accountId: "a", roleId: "r" }), "godot");
    assert.equal(unityModule.getString("save", { scope: StorageScopeType.Character, accountId: "a", roleId: "r2" }), "unity");
    assert.equal(items.size, 2);
}

async function testRedDotModuleUsesObjectKeysAndRejectsDuplicateTrees(): Promise<void> {
    const module = new RedDotModule();
    const redDotsA = defineRedDotTree("godmud2", {
        Main: {
            Mail: null
        }
    });
    const redDotsB = defineRedDotTree("godmud2", {
        Main: {
            Mail: null
        }
    });

    module.registerTree(redDotsA);

    assert.equal(redDotsA.Main.Mail.id, "godmud2:Main.Mail");
    assert.equal(module.resolveKey("godmud2:Main.Mail"), redDotsA.Main.Mail);
    assert.throws(() => module.registerTree(redDotsB), FlFrameworkException);
}

async function testRedDotModuleRefreshesDirtyRulesAndAggregatesParents(): Promise<void> {
    const module = new RedDotModule();
    const redDots = defineRedDotTree("godmud2", {
        Main: {
            Task: {
                Daily: null,
                Achievement: null
            }
        }
    });
    let dailyRewardCount = 0;
    const parentStates: number[] = [];

    module.registerTree(redDots);
    module.bind(redDots.Main.Task, (state) => {
        parentStates.push(state.count);
    });
    module.registerRule(redDots.Main.Task.Daily, {
        id: "daily-reward",
        tags: ["task-data"],
        evaluate: () => dailyRewardCount
    });
    module.flush();

    dailyRewardCount = 3;
    module.markDirtyByTag("task-data");
    module.flush();

    assert.equal(module.getState(redDots.Main.Task.Daily).count, 3);
    assert.equal(module.getState(redDots.Main.Task).count, 3);
    assert.deepEqual(parentStates, [0, 3]);

    module.markDirtyByTag("task-data");
    module.flush();
    assert.deepEqual(parentStates, [0, 3]);
}

async function testRedDotModuleSupportsLoginAndScheduleTriggers(): Promise<void> {
    const module = new RedDotModule();
    const redDots = defineRedDotTree("godmud2", {
        Main: {
            LoginGift: null,
            DailyReset: null
        }
    });
    let loginGift = false;
    let dailyReset = false;

    module.registerTree(redDots);
    module.registerRule(redDots.Main.LoginGift, {
        id: "login-gift",
        refreshOnLogin: true,
        evaluate: () => loginGift
    });
    module.registerRule(redDots.Main.DailyReset, {
        id: "daily-reset",
        evaluate: () => dailyReset
    });
    module.registerSchedule({
        id: "daily-reset-check",
        keys: [redDots.Main.DailyReset],
        intervalSeconds: 1
    });
    module.flush();

    loginGift = true;
    module.notifyLogin();
    module.flush();
    assert.equal(module.getState(redDots.Main.LoginGift).active, true);

    dailyReset = true;
    module.update(0.5, 0.5);
    assert.equal(module.getState(redDots.Main.DailyReset).active, false);
    module.update(0.5, 0.5);
    assert.equal(module.getState(redDots.Main.DailyReset).active, true);
}

async function testRedDotModuleSupportsFirstSeenAndServerState(): Promise<void> {
    const module = new RedDotModule();
    const redDots = defineRedDotTree("godmud2", {
        Main: {
            NewFeature: null,
            Mail: null
        }
    });
    let seen = false;

    module.registerTree(redDots);
    const firstSeen = module.registerFirstSeen(redDots.Main.NewFeature, {
        readSeen: () => seen,
        writeSeen: (value) => {
            seen = value;
        }
    });
    module.flush();

    assert.equal(module.getState(redDots.Main.NewFeature).active, true);
    firstSeen.markSeen();
    module.flush();
    assert.equal(module.getState(redDots.Main.NewFeature).active, false);

    module.applyServerState(redDots.Main.Mail, 5);
    module.flush();
    assert.equal(module.getState(redDots.Main.Mail).count, 5);
    assert.equal(module.getState(redDots.Main).count, 5);
}

async function testRedDotModuleKeepsRuleErrorVisible(): Promise<void> {
    const module = new RedDotModule();
    const redDots = defineRedDotTree("godmud2", {
        Main: {
            BrokenRule: null
        }
    });
    module.registerTree(redDots);

    const dispose = module.registerRule(redDots.Main.BrokenRule, {
        id: "broken",
        evaluate: () => {
            throw new Error("rule exploded");
        }
    });
    module.flush();

    const failedState = module.getState(redDots.Main.BrokenRule);
    assert.equal(failedState.source, "rule-error");
    assert.match(failedState.error?.message ?? "", /rule exploded/);

    dispose();
    module.flush();
    const recoveredState = module.getState(redDots.Main.BrokenRule);
    assert.equal(recoveredState.source, "empty");
    assert.equal(recoveredState.error, null);
}

async function testRedDotModuleUpdatesDiagnosticSourceWithoutCountChange(): Promise<void> {
    const module = new RedDotModule();
    const redDots = defineRedDotTree("godmud2", {
        Main: {
            Mail: null
        }
    });
    let hasMailRule = true;
    const sources: string[] = [];

    module.registerTree(redDots);
    module.bind(redDots.Main.Mail, (state) => {
        sources.push(state.source);
    });
    module.registerRule(redDots.Main.Mail, {
        id: "mail-rule",
        evaluate: () => hasMailRule
    });
    module.flush();

    assert.equal(module.getState(redDots.Main.Mail).source, "rule");

    module.setValue(redDots.Main.Mail, true);
    module.flush();
    assert.equal(module.getState(redDots.Main.Mail).source, "manual");

    module.clearValue(redDots.Main.Mail);
    hasMailRule = true;
    module.markDirty(redDots.Main.Mail);
    module.flush();
    assert.equal(module.getState(redDots.Main.Mail).source, "rule");
    assert.deepEqual(sources, ["init", "rule", "manual", "rule"]);
}

async function testGuideModuleUsesObjectKeysAndRejectsDuplicateTrees(): Promise<void> {
    const module = new GuideModule();
    const guidesA = defineGuideTree("godmud2", {
        Main: {
            FirstBattle: null
        }
    });
    const guidesB = defineGuideTree("godmud2", {
        Main: {
            FirstBattle: null
        }
    });

    module.registerTree(guidesA);

    assert.equal(guidesA.Main.FirstBattle.id, "godmud2:Main.FirstBattle");
    assert.equal(module.resolveKey("godmud2:Main.FirstBattle"), guidesA.Main.FirstBattle);
    assert.throws(() => module.registerTree(guidesB), FlFrameworkException);
}

async function testGuideModuleRegistersConfigFlow(): Promise<void> {
    const module = new GuideModule();
    const actions: string[] = [];
    module.setConfigConditionResolver((condition, context) => {
        if (condition === "feature-open") {
            return true;
        }
        if (typeof condition === "object" && condition.id === "event-ok") {
            return (context.event?.payload as { ok?: boolean } | undefined)?.ok === true;
        }
        return false;
    });
    module.setHostAdapter({
        executeAction: (action) => {
            actions.push(action.type);
        }
    });

    const flowKey = module.registerFlowConfig("godmud2", {
        key: "Main.ConfigGuide",
        when: "feature-open",
        steps: [
            {
                key: "Main.ConfigGuide.Dialog",
                actions: [{ type: "dialog" }]
            },
            {
                key: ["Main", "ConfigGuide", "Click"],
                waitEvent: "guide.click",
                completeWhen: { id: "event-ok" },
                actions: [{ type: "spotlight" }]
            }
        ]
    });

    assert.equal(flowKey.id, "godmud2:Main.ConfigGuide");
    assert.equal(module.resolveKey("godmud2:Main.ConfigGuide.Dialog")?.id, "godmud2:Main.ConfigGuide.Dialog");

    const running = module.start(flowKey);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    assert.equal(module.getState().status, "waiting");
    assert.deepEqual(actions, ["dialog", "spotlight"]);
    assert.equal(await module.notifyEvent("guide.click", { ok: false }), null);
    const notified = await module.notifyEvent("guide.click", { ok: true });
    const result = await running;

    assert.equal(notified?.reason, "completed");
    assert.equal(result.reason, "completed");
}

async function testGuideModuleRunsActionsLocksAndProgress(): Promise<void> {
    const module = new GuideModule();
    const guides = defineGuideTree("godmud2", {
        Main: {
            FirstBattle: {
                Dialog: null,
                ClickAttack: null
            }
        }
    });
    const completed = new Set<string>();
    const actions: string[] = [];
    const releases: string[] = [];
    const states: string[] = [];

    module.registerTree(guides);
    module.setProgressAdapter({
        isFlowCompleted: (key) => completed.has(key.id),
        setFlowCompleted: (key, value) => {
            if (value) {
                completed.add(key.id);
            } else {
                completed.delete(key.id);
            }
        }
    });
    module.setHostAdapter({
        acquireLock: (lock) => ({
            release: () => {
                releases.push(String(lock.id ?? lock.type));
            }
        }),
        executeAction: (action) => {
            actions.push(action.type);
        }
    });
    module.bind((state) => {
        states.push(state.status);
    }, false);
    module.registerFlow({
        key: guides.Main.FirstBattle,
        steps: [
            {
                key: guides.Main.FirstBattle.Dialog,
                locks: [{ type: "input", id: "input-lock" }],
                actions: [{ type: "dialog" }]
            },
            {
                key: guides.Main.FirstBattle.ClickAttack,
                locks: [{ type: "battle", id: "battle-lock" }],
                actions: [{ type: "spotlight" }]
            }
        ]
    });

    const result = await module.start(guides.Main.FirstBattle);

    assert.equal(result.reason, "completed");
    assert.deepEqual(actions, ["dialog", "spotlight"]);
    assert.deepEqual(releases, ["input-lock", "battle-lock"]);
    assert.equal(completed.has(guides.Main.FirstBattle.id), true);
    assert.ok(states.includes("running"));
    assert.ok(states.includes("completed"));

    const skipped = await module.start(guides.Main.FirstBattle);
    assert.equal(skipped.reason, "skipped");
    assert.deepEqual(actions, ["dialog", "spotlight"]);
}

async function testGuideModuleIgnoresDuplicateStepCompletion(): Promise<void> {
    const module = new GuideModule();
    const guides = defineGuideTree("godmud2", {
        Battle: {
            Reentry: {
                First: null,
                Second: null
            }
        }
    });
    let releaseFirstFinish: (() => void) | null = null;
    let finishCalls = 0;

    module.registerTree(guides);
    module.setHostAdapter({
        onStepFinish: () => {
            finishCalls++;
            if (finishCalls === 1) {
                return new Promise<void>((resolve) => {
                    releaseFirstFinish = resolve;
                });
            }
            return undefined;
        }
    });
    module.registerFlow({
        key: guides.Battle.Reentry,
        steps: [
            {
                key: guides.Battle.Reentry.First,
                waitEvent: "guide.next"
            },
            {
                key: guides.Battle.Reentry.Second,
                waitEvent: "guide.done"
            }
        ]
    });

    const running = module.start(guides.Battle.Reentry);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    const firstCompletion = module.notifyEvent("guide.next");
    const duplicateCompletion = module.notifyEvent("guide.next");
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    assert.equal(finishCalls, 1);
    assert.equal(await duplicateCompletion, null);
    (releaseFirstFinish as (() => void) | null)?.();
    assert.equal(await firstCompletion, null);
    assert.equal(module.getState().stepKey, guides.Battle.Reentry.Second);
    assert.equal(module.getState().status, "waiting");

    const completed = await module.notifyEvent("guide.done");
    const result = await running;
    assert.equal(completed?.reason, "completed");
    assert.equal(result.reason, "completed");
    assert.equal(finishCalls, 2);
}

async function testGuideModuleIgnoresDuplicateFlowFinish(): Promise<void> {
    const module = new GuideModule();
    const guides = defineGuideTree("godmud2", {
        Battle: {
            FinishReentry: {
                Step: null
            }
        }
    });
    let releaseFinish: (() => void) | null = null;
    let finishCalls = 0;
    let reentrantCancel: Promise<GuideFlowResult | null> | null = null;

    module.registerTree(guides);
    module.setHostAdapter({
        onFlowFinish: () => {
            finishCalls++;
            reentrantCancel = module.cancel();
            return new Promise<void>((resolve) => {
                releaseFinish = resolve;
            });
        }
    });
    module.registerFlow({
        key: guides.Battle.FinishReentry,
        steps: [{
            key: guides.Battle.FinishReentry.Step,
            waitEvent: "guide.skip"
        }]
    });

    const running = module.start(guides.Battle.FinishReentry);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    const firstSkip = module.skip();
    const duplicateCancel = module.cancel();
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    assert.equal(finishCalls, 1);
    (releaseFinish as (() => void) | null)?.();

    const firstResult = await firstSkip;
    const duplicateResult = await duplicateCancel;
    const reentrantResult = await (reentrantCancel as Promise<GuideFlowResult | null> | null);
    const runningResult = await running;

    assert.equal(firstResult?.reason, "skipped");
    assert.equal(duplicateResult?.reason, "skipped");
    assert.equal(reentrantResult?.reason, "skipped");
    assert.equal(runningResult.reason, "skipped");
    assert.equal(finishCalls, 1);
}

async function testGuideModuleIgnoresEventsDuringFlowFinish(): Promise<void> {
    const module = new GuideModule();
    const guides = defineGuideTree("godmud2", {
        Battle: {
            Finishing: {
                Step: null
            }
        }
    });
    let releaseFinish: (() => void) | null = null;
    let finishCalls = 0;
    let stepFinishCalls = 0;

    module.registerTree(guides);
    module.setHostAdapter({
        onStepFinish: () => {
            stepFinishCalls++;
        },
        onFlowFinish: () => {
            finishCalls++;
            return new Promise<void>((resolve) => {
                releaseFinish = resolve;
            });
        }
    });
    module.registerFlow({
        key: guides.Battle.Finishing,
        steps: [{
            key: guides.Battle.Finishing.Step,
            waitEvent: "battle.ready"
        }]
    });

    const running = module.start(guides.Battle.Finishing);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    const skipResultPromise = module.skip();
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const ignoredResult = await module.notifyEvent("battle.ready");

    assert.equal(ignoredResult, null);
    assert.equal(stepFinishCalls, 0);
    assert.equal(finishCalls, 1);

    (releaseFinish as (() => void) | null)?.();
    const skipResult = await skipResultPromise;
    const runningResult = await running;

    assert.equal(skipResult?.reason, "skipped");
    assert.equal(runningResult.reason, "skipped");
    assert.equal(stepFinishCalls, 0);
    assert.equal(finishCalls, 1);
}

async function testGuideModuleFinishPromiseSurvivesImmediateDestroy(): Promise<void> {
    const module = new GuideModule();
    const guides = defineGuideTree("godmud2", {
        Battle: {
            DestroyDuringFinish: {
                Step: null
            }
        }
    });

    module.registerTree(guides);
    module.registerFlow({
        key: guides.Battle.DestroyDuringFinish,
        steps: [{
            key: guides.Battle.DestroyDuringFinish.Step,
            waitEvent: "battle.done"
        }]
    });

    const running = module.start(guides.Battle.DestroyDuringFinish);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    const skipResultPromise = module.skip();
    module.destroy();

    const skipResult = await skipResultPromise;
    const runningResult = await running;

    assert.equal(skipResult?.reason, "skipped");
    assert.equal(runningResult.reason, "skipped");
}

async function testGuideModuleIgnoresStaleAsyncStepAfterCancel(): Promise<void> {
    const module = new GuideModule();
    const guides = defineGuideTree("godmud2", {
        Story: {
            Cutscene: {
                MoveCamera: null
            }
        }
    });
    const states: string[] = [];
    let releaseAction: (() => void) | null = null;

    module.registerTree(guides);
    module.bind((state) => {
        states.push(state.status);
    }, false);
    module.setHostAdapter({
        executeAction: () => new Promise<void>((resolve) => {
            releaseAction = resolve;
        })
    });
    module.registerFlow({
        key: guides.Story.Cutscene,
        steps: [{
            key: guides.Story.Cutscene.MoveCamera,
            actions: [{ type: "camera.move" }],
            waitEvent: "story.cameraComplete"
        }]
    });

    const running = module.start(guides.Story.Cutscene);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const cancelResult = await module.cancel();
    const runningResult = await running;
    const stateCountAfterCancel = states.length;

    (releaseAction as (() => void) | null)?.();
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    assert.equal(cancelResult?.reason, "cancelled");
    assert.equal(runningResult.reason, "cancelled");
    assert.equal(module.getState().status, "idle");
    assert.deepEqual(states.slice(stateCountAfterCancel), []);
}

async function testGuideModuleInvalidatesSortedFlowCache(): Promise<void> {
    const module = new GuideModule();
    const guides = defineGuideTree("godmud2", {
        Main: {
            Low: {
                Step: null
            },
            High: {
                Step: null
            }
        }
    });

    module.registerTree(guides);
    module.registerFlow({
        key: guides.Main.Low,
        priority: 1,
        repeatable: true,
        steps: [{ key: guides.Main.Low.Step }]
    });
    module.registerFlow({
        key: guides.Main.High,
        priority: 10,
        repeatable: true,
        steps: [{ key: guides.Main.High.Step }]
    });

    const firstResult = await module.tryStart();
    module.unregisterFlow(guides.Main.High);
    const secondResult = await module.tryStart();

    assert.equal(firstResult?.flowKey, guides.Main.High);
    assert.equal(secondResult?.flowKey, guides.Main.Low);
}

async function testGuideModuleUsesTriggerEventsForIdleStartCandidates(): Promise<void> {
    const module = new GuideModule();
    const guides = defineGuideTree("godmud2", {
        Main: {
            BattleOnly: {
                Step: null
            },
            UiOnly: {
                Step: null
            }
        }
    });
    let battleConditionCalls = 0;
    let uiConditionCalls = 0;

    module.registerTree(guides);
    module.registerFlow({
        key: guides.Main.BattleOnly,
        priority: 10,
        repeatable: true,
        triggerEvents: ["battle.win"],
        when: () => {
            battleConditionCalls++;
            return true;
        },
        steps: [{ key: guides.Main.BattleOnly.Step }]
    });
    module.registerFlow({
        key: guides.Main.UiOnly,
        priority: 1,
        repeatable: true,
        triggerEvents: ["ui.open"],
        when: () => {
            uiConditionCalls++;
            return true;
        },
        steps: [{ key: guides.Main.UiOnly.Step }]
    });

    const uiResult = await module.notifyEvent("ui.open");

    assert.equal(uiResult?.flowKey, guides.Main.UiOnly);
    assert.equal(battleConditionCalls, 0);
    assert.equal(uiConditionCalls, 1);
}

async function testGuideModuleWaitsForEventsAndCompletes(): Promise<void> {
    const module = new GuideModule();
    const guides = defineGuideTree("godmud2", {
        Battle: {
            AttackGuide: {
                WaitAttack: null
            }
        }
    });
    module.registerTree(guides);
    module.registerFlow({
        key: guides.Battle.AttackGuide,
        steps: [{
            key: guides.Battle.AttackGuide.WaitAttack,
            waitEvent: "battle.attackClicked",
            completeWhen: (context) => (context.event?.payload as { ok?: boolean } | undefined)?.ok === true
        }]
    });

    const running = module.start(guides.Battle.AttackGuide);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    assert.equal(module.getState().status, "waiting");
    assert.deepEqual(module.getState().waitingFor, ["battle.attackClicked"]);
    assert.equal(await module.notifyEvent("battle.attackClicked", { ok: false }), null);
    assert.equal(module.getState().status, "waiting");

    const notified = await module.notifyEvent("battle.attackClicked", { ok: true });
    const result = await running;

    assert.equal(notified?.reason, "completed");
    assert.equal(result.reason, "completed");
    assert.equal(result.flowKey, guides.Battle.AttackGuide);
}

async function testGuideModuleReleasesLocksOnFailureSkipAndDestroy(): Promise<void> {
    const failingModule = new GuideModule();
    const guides = defineGuideTree("godmud2", {
        Main: {
            Broken: {
                Step: null
            },
            Skippable: {
                Step: null
            },
            Destroyed: {
                Step: null
            }
        }
    });
    const releases: string[] = [];

    failingModule.registerTree(guides);
    failingModule.setHostAdapter({
        acquireLock: (lock) => ({
            release: () => {
                releases.push(String(lock.id ?? lock.type));
            }
        }),
        executeAction: () => {
            throw new Error("guide action failed");
        }
    });
    failingModule.registerFlow({
        key: guides.Main.Broken,
        repeatable: true,
        steps: [{
            key: guides.Main.Broken.Step,
            locks: [{ type: "ui", id: "failure-lock" }],
            actions: [{ type: "broken" }]
        }]
    });

    const failed = await failingModule.start(guides.Main.Broken);
    assert.equal(failed.reason, "failed");
    assert.deepEqual(releases, ["failure-lock"]);

    const skipModule = new GuideModule();
    skipModule.registerTree(guides);
    skipModule.setHostAdapter({
        acquireLock: (lock) => ({
            release: () => {
                releases.push(String(lock.id ?? lock.type));
            }
        })
    });
    skipModule.registerFlow({
        key: guides.Main.Skippable,
        repeatable: true,
        steps: [{
            key: guides.Main.Skippable.Step,
            locks: [{ type: "input", id: "skip-lock" }],
            waitEvent: "never"
        }]
    });
    const skipping = skipModule.start(guides.Main.Skippable);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const skipped = await skipModule.skip();
    const skippedResult = await skipping;
    assert.equal(skipped?.reason, "skipped");
    assert.equal(skippedResult.reason, "skipped");
    assert.ok(releases.includes("skip-lock"));

    const destroyModule = new GuideModule();
    destroyModule.registerTree(guides);
    destroyModule.setHostAdapter({
        acquireLock: (lock) => ({
            release: () => {
                releases.push(String(lock.id ?? lock.type));
            }
        })
    });
    destroyModule.registerFlow({
        key: guides.Main.Destroyed,
        repeatable: true,
        steps: [{
            key: guides.Main.Destroyed.Step,
            locks: [{ type: "camera", id: "destroy-lock" }],
            waitEvent: "never"
        }]
    });
    const destroyed = destroyModule.start(guides.Main.Destroyed);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    destroyModule.destroy();
    const destroyedResult = await destroyed;
    assert.equal(destroyedResult.reason, "cancelled");
    assert.ok(releases.includes("destroy-lock"));
}

async function testGuideModuleQueuesEventsDuringActiveFlow(): Promise<void> {
    const module = new GuideModule();
    const guides = defineGuideTree("godmud2", {
        Main: {
            First: {
                Wait: null
            },
            Second: {
                Step: null
            }
        }
    });
    const actions: string[] = [];

    module.registerTree(guides);
    module.setHostAdapter({
        executeAction: (action) => {
            actions.push(action.type);
        }
    });
    module.registerFlow({
        key: guides.Main.First,
        priority: 10,
        repeatable: true,
        steps: [{
            key: guides.Main.First.Wait,
            waitEvent: "first.done"
        }]
    });
    module.registerFlow({
        key: guides.Main.Second,
        priority: 1,
        repeatable: true,
        triggerEvents: ["feature.open"],
        steps: [{
            actions: [{ type: "second.action" }],
            key: guides.Main.Second.Step
        }]
    });

    const running = module.start(guides.Main.First);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    assert.equal(await module.notifyEvent("feature.open"), null);
    assert.equal(module.getPendingEventCount(), 1);

    const completed = await module.notifyEvent("first.done");
    const runningResult = await running;
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    assert.equal(completed?.reason, "completed");
    assert.equal(runningResult.reason, "completed");
    assert.deepEqual(actions, ["second.action"]);
    assert.equal(module.getPendingEventCount(), 0);
}

async function testGuideModuleLimitsAndClearsQueuedEvents(): Promise<void> {
    const module = new GuideModule();
    const guides = defineGuideTree("godmud2", {
        Main: {
            Blocking: {
                Step: null
            }
        }
    });

    module.registerTree(guides);
    module.setPendingEventLimit(1);
    module.registerFlow({
        key: guides.Main.Blocking,
        repeatable: true,
        steps: [{
            key: guides.Main.Blocking.Step,
            waitEvent: "done"
        }]
    });

    const running = module.start(guides.Main.Blocking);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    await module.notifyEvent("ignored.one");
    await module.notifyEvent("ignored.two");

    assert.equal(module.getPendingEventCount(), 1);
    module.clearPendingEvents();
    assert.equal(module.getPendingEventCount(), 0);
    assert.throws(() => module.setPendingEventLimit(-1), FlFrameworkException);

    await module.notifyEvent("done");
    await running;
}

async function testGuideModuleValidatesConfigAndRegisteredFlows(): Promise<void> {
    const module = new GuideModule();
    const invalidConfig = module.validateFlowConfig("godmud2", {
        key: "Main.BadGuide",
        steps: [
            {
                actions: [{ type: "unknown.action" }],
                completeWhen: { id: "unknown-condition" },
                key: "Main.BadGuide.Step",
                waitEvent: "unknown.event"
            }
        ],
        triggerEvents: []
    }, {
        knownEventTypes: ["feature.open"],
        requireTriggerEvents: true,
        supportedActionTypes: ["dialog"],
        supportedConditionIds: ["featureOpen"]
    });

    assert.equal(invalidConfig.valid, false);
    assert.deepEqual(invalidConfig.issues.map((issue) => issue.code), [
        "guide-flow-missing-trigger",
        "guide-step-condition-unsupported",
        "guide-event-unknown",
        "guide-action-unsupported"
    ]);

    const guides = defineGuideTree("godmud2", {
        Main: {
            RuntimeBad: {
                Step: null
            }
        }
    });
    module.registerTree(guides);
    module.registerFlow({
        key: guides.Main.RuntimeBad,
        steps: [{
            actions: [{ type: "unknown.action" }],
            key: guides.Main.RuntimeBad.Step,
            waitEvent: "unknown.event"
        }]
    });

    const registered = module.validateRegisteredFlows({
        knownEventTypes: ["feature.open"],
        requireTriggerEvents: true,
        supportedActionTypes: ["dialog"]
    });
    assert.equal(registered.valid, false);
    assert.deepEqual(registered.issues.map((issue) => issue.code), [
        "guide-flow-missing-trigger",
        "guide-event-unknown",
        "guide-action-unsupported"
    ]);
}

async function testVirtualListControllerComputesVisibleRange(): Promise<void> {
    const range = calculateVirtualListRange({
        itemCount: 100,
        itemSize: 20,
        overscan: 1,
        scrollOffset: 45,
        viewportSize: 60
    });

    assert.deepEqual(range, {
        startIndex: 1,
        endIndex: 6,
        visibleCount: 6,
        totalSize: 2000,
        offsetBefore: 20
    });

    const controller = new VirtualListController<string>();
    controller.setDataSource({
        items: Array.from({ length: 10 }, (_, index) => `row-${index}`),
        getKey: (item) => item
    });
    const frame = controller.render({
        itemSize: 10,
        overscan: 0,
        scrollOffset: 15,
        viewportSize: 25
    });

    assert.equal(frame.range.startIndex, 1);
    assert.equal(frame.range.endIndex, 4);
    assert.deepEqual(frame.items.map((item) => item.key), ["row-1", "row-2", "row-3", "row-4"]);
    assert.deepEqual(frame.items.map((item) => item.offset), [10, 20, 30, 40]);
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
        assert.equal(assetModule.getAsset("hero"), null);
    } finally {
        handleA?.clear();
        handleB?.clear();
    }
}

async function testSingletonStoresInstancesPerType(): Promise<void> {
    const singletonA = FLSingleton.Instance(SingletonA, "a");
    const singletonB = FLSingleton.Instance(SingletonB, "b");

    assert.ok(singletonA instanceof SingletonA);
    assert.ok(singletonB instanceof SingletonB);
    assert.notEqual(singletonA, singletonB);
    assert.equal(FLSingleton.getInstance(SingletonA), singletonA);
    assert.equal(FLSingleton.getInstance(SingletonB), singletonB);
}

async function testAssetModuleFailedLoadDoesNotDeleteOtherScopedCache(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const prefabAsset = { id: "prefab-a" };
    const sameScopedAsset = { id: "prefab-same-scope" };

    assetHelper.setPrefabResult("bundle-a", "ui/main", FLAssetHandle.create(prefabAsset, 0, null));
    assetHelper.setPrefabResult("bundle-b", "ui/main", FLAssetHandle.create(null, 0, new Error("missing")));
    assetHelper.setPrefabResult("bundle-c", "ui/main", FLAssetHandle.create(sameScopedAsset, 0, null));
    assetModule.addLoadAssetAgentHelper(assetHelper as any);

    const successHandle = await assetModule.loadPrefabAsync("bundle-a", "ui/main");
    const failedHandle = await assetModule.loadPrefabAsync("bundle-b", "ui/main");
    assert.equal(assetModule.getAsset("ui/main"), prefabAsset);
    const sameScopedSuccessHandle = await assetModule.loadPrefabAsync("bundle-c", "ui/main");
    assetHelper.setPrefabResult("bundle-c", "ui/main", FLAssetHandle.create(null, 0, new Error("same scoped missing")));
    const sameScopedFailedHandle = await assetModule.loadPrefabAsync("bundle-c", "ui/main");

    try {
        assert.equal(assetModule.getAsset("bundle-a", "ui/main"), prefabAsset);
        assert.equal(assetModule.getAsset("bundle-b", "ui/main"), null);
        assert.equal(assetModule.getAsset("bundle-c", "ui/main"), sameScopedAsset);
    } finally {
        successHandle?.clear();
        failedHandle?.clear();
        sameScopedSuccessHandle?.clear();
        sameScopedFailedHandle?.clear();
    }
}

async function testAssetModuleDestroyClearsCacheAndHelper(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const cachedAsset = { id: "asset-before-destroy" };

    assert.equal(assetModule.hasLoadAssetAgentHelper(), false);
    assetHelper.setAssetResult("bundle-a", "hero", FLAssetHandle.create(cachedAsset, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);
    assert.equal(assetModule.hasLoadAssetAgentHelper(), true);

    const handle = await assetModule.loadAssetAsync("bundle-a", "hero", Object);
    try {
        assert.equal(assetModule.getAsset("bundle-a", "hero", Object), cachedAsset);
    } finally {
        handle?.clear();
    }

    assetModule.destroy();

    assert.equal(assetModule.hasLoadAssetAgentHelper(), false);
    assert.equal(assetModule.getAsset("bundle-a", "hero", Object), null);
    assert.throws(() => {
        assetModule.loadBundle("bundle-a", () => {});
    }, /Asset helper is invalid/);
}

async function testAssetModuleIdleReleaseScansInBatches(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const assets = Array.from({ length: 5 }, (_, index) => ({ id: `idle-${index}` }));

    assets.forEach((asset, index) => {
        assetHelper.setAssetResult("idle-bundle", `asset-${index}`, FLAssetHandle.create(asset, 0, null), Object);
    });
    assetModule.addLoadAssetAgentHelper(assetHelper as any);
    assetModule.setAssetIdleReleaseSeconds(0.001);
    (assetModule as unknown as { _assetIdleSweepBatchSize: number })._assetIdleSweepBatchSize = 2;

    const handles: Array<FLAssetHandle<any> | null> = [];
    for (let index = 0; index < assets.length; index++) {
        handles.push(await assetModule.loadAssetAsync("idle-bundle", `asset-${index}`, Object));
    }

    try {
        await new Promise<void>((resolve) => setTimeout(resolve, 2));
        assetModule.update(0, 0);

        assert.equal(assetModule.getAsset("idle-bundle", "asset-0", Object), null);
        assert.equal(assetModule.getAsset("idle-bundle", "asset-1", Object), null);
        assert.equal(assetModule.getAsset("idle-bundle", "asset-2", Object), assets[2]);

        for (let index = 0; index < 3; index++) {
            await new Promise<void>((resolve) => setTimeout(resolve, 2));
            assetModule.update(0, 0);
        }

        for (let index = 0; index < assets.length; index++) {
            assert.equal(assetModule.getAsset("idle-bundle", `asset-${index}`, Object), null);
        }
    } finally {
        for (const handle of handles) {
            handle?.clear();
        }
    }
}

async function testAssetModuleDestroyFlushesAssetAndBundleBackendRelease(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const bundleAsset = { id: "destroy-bundle" };
    const heroAsset = { id: "destroy-hero" };

    assetHelper.setBundleResult("destroy-bundle", FLAssetHandle.create(bundleAsset, 0, null));
    assetHelper.setAssetResult("destroy-bundle", "hero", FLAssetHandle.create(heroAsset, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);
    assetModule.setReleaseBackend(releaseBackend);

    await assetModule.loadBundleAsync("destroy-bundle");
    const handle = await assetModule.loadAssetAsync("destroy-bundle", "hero", Object);
    const scope = assetModule.createAssetScope("destroy-scope");

    try {
        const lease = assetModule.retainLoadedAsset(handle.asset as Object, scope);
        assert.ok(lease);
        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:destroy-hero",
            "retainBundle:destroy-bundle:destroy-bundle"
        ]);

        assetModule.destroy();

        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:destroy-hero",
            "retainBundle:destroy-bundle:destroy-bundle",
            "releaseAsset:destroy-hero",
            "releaseBundle:destroy-bundle:destroy-bundle"
        ]);
        assert.equal(lease!.isReleased, true);
        assert.equal(assetModule.getAsset("destroy-bundle", "hero", Object), null);
    } finally {
        handle?.clear();
    }
}

async function testAssetModuleOwnershipRetainAndReleaseUpdatesRecordInfo(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const bundleAsset = { id: "bundle-main" };
    const heroAsset = { id: "hero-asset" };

    assetHelper.setBundleResult("bundle-main", FLAssetHandle.create(bundleAsset, 0, null));
    assetHelper.setAssetResult("bundle-main", "hero", FLAssetHandle.create(heroAsset, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);
    assetModule.setReleaseBackend(releaseBackend);

    await assetModule.loadBundleAsync("bundle-main");
    const handle = await assetModule.loadAssetAsync("bundle-main", "hero", Object);
    const scope = assetModule.createAssetScope("ui-session");
    const assetKey = "asset:bundle-main:hero:Object";

    try {
        const lease = assetModule.retainLoadedAsset(handle.asset as Object, scope);
        assert.ok(lease);
        assert.equal(lease!.isReleased, false);

        const assetInfo = assetModule.getAssetRecordInfo(assetKey);
        assert.ok(assetInfo);
        assert.equal(assetInfo!.state, FLAssetRecordState.Retained);
        assert.equal(assetInfo!.refCount, 1);
        assert.equal(assetInfo!.isBackendRetained, true);
        assert.deepEqual(assetInfo!.ownerScopeIds, [scope.id]);

        const bundleInfo = assetModule.getBundleRecordInfo("bundle-main");
        assert.ok(bundleInfo);
        assert.equal(bundleInfo!.refCount, 1);
        assert.equal(bundleInfo!.bundle, bundleAsset);
        assert.deepEqual(bundleInfo!.activeAssetKeys, [
            "asset:bundle-main:hero:Object",
            "bundle::bundle-main:"
        ]);
        assert.deepEqual(bundleInfo!.retainedAssetKeys, ["asset:bundle-main:hero:Object"]);

        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:hero-asset",
            "retainBundle:bundle-main:bundle-main"
        ]);

        assert.equal(lease!.release(), true);
        assert.equal(lease!.isReleased, true);

        const idleInfo = assetModule.getAssetRecordInfo(assetKey);
        assert.ok(idleInfo);
        assert.equal(idleInfo!.state, FLAssetRecordState.Idle);
        assert.equal(idleInfo!.refCount, 0);
        assert.equal(idleInfo!.isBackendRetained, false);
        assert.deepEqual(idleInfo!.ownerScopeIds, []);

        const idleBundleInfo = assetModule.getBundleRecordInfo("bundle-main");
        assert.ok(idleBundleInfo);
        assert.equal(idleBundleInfo!.refCount, 0);
        assert.deepEqual(idleBundleInfo!.activeAssetKeys, [
            "asset:bundle-main:hero:Object",
            "bundle::bundle-main:"
        ]);
        assert.deepEqual(idleBundleInfo!.retainedAssetKeys, []);

        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:hero-asset",
            "retainBundle:bundle-main:bundle-main",
            "releaseAsset:hero-asset"
        ]);
    } finally {
        handle?.clear();
        scope.dispose();
    }
}

async function testAssetModuleScopeDisposeReleasesTrackedLeases(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const bundleAsset = { id: "bundle-ui" };
    const prefabAsset = { id: "prefab-main" };

    assetHelper.setBundleResult("bundle-ui", FLAssetHandle.create(bundleAsset, 0, null));
    assetHelper.setPrefabResult("bundle-ui", "ui/main", FLAssetHandle.create(prefabAsset, 0, null));
    assetModule.addLoadAssetAgentHelper(assetHelper as any);
    assetModule.setReleaseBackend(releaseBackend);

    await assetModule.loadBundleAsync("bundle-ui");
    const handle = await assetModule.loadPrefabAsync("bundle-ui", "ui/main");
    const scope = assetModule.createAssetScope("ui-instance");

    try {
        const leaseA = assetModule.retainLoadedAsset(handle.asset as Object, scope);
        const leaseB = assetModule.retainLoadedAsset(handle.asset as Object, scope);

        assert.ok(leaseA);
        assert.ok(leaseB);
        assert.equal(leaseA!.isReleased, false);
        assert.equal(leaseB!.isReleased, false);

        const assetInfo = assetModule.getAssetRecordInfo("prefab:bundle-ui:ui/main:");
        assert.ok(assetInfo);
        assert.equal(assetInfo!.refCount, 2);
        assert.equal(assetInfo!.state, FLAssetRecordState.Retained);
        assert.equal(assetInfo!.isBackendRetained, true);

        assert.equal(assetModule.disposeAssetScope(scope.id), true);
        assert.equal(scope.isDisposed, true);
        assert.equal(leaseA!.isReleased, true);
        assert.equal(leaseB!.isReleased, true);
        assert.equal(assetModule.disposeAssetScope(scope.id), false);
        assert.equal(leaseA!.release(), false);

        const idleInfo = assetModule.getAssetRecordInfo("prefab:bundle-ui:ui/main:");
        assert.ok(idleInfo);
        assert.equal(idleInfo!.refCount, 0);
        assert.equal(idleInfo!.state, FLAssetRecordState.Idle);
        assert.equal(idleInfo!.isBackendRetained, false);

        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:prefab-main",
            "retainBundle:bundle-ui:bundle-ui",
            "releaseAsset:prefab-main"
        ]);
    } finally {
        handle?.clear();
    }
}

async function testAssetModuleMultipleScopesShareReferenceBoundary(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const bundleAsset = { id: "bundle-shared" };
    const sharedAsset = { id: "shared-texture" };

    assetHelper.setBundleResult("bundle-shared", FLAssetHandle.create(bundleAsset, 0, null));
    assetHelper.setAssetResult("bundle-shared", "texture", FLAssetHandle.create(sharedAsset, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);
    assetModule.setReleaseBackend(releaseBackend);

    await assetModule.loadBundleAsync("bundle-shared");
    const handle = await assetModule.loadAssetAsync("bundle-shared", "texture", Object);
    const scopeA = assetModule.createAssetScope("scope-a");
    const scopeB = assetModule.createAssetScope("scope-b");

    try {
        const leaseA = assetModule.retainLoadedAsset(handle.asset as Object, scopeA);
        const leaseB = assetModule.retainLoadedAsset(handle.asset as Object, scopeB);
        assert.ok(leaseA);
        assert.ok(leaseB);

        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:shared-texture",
            "retainBundle:bundle-shared:bundle-shared"
        ]);

        assert.equal(assetModule.releaseAsset(handle.asset as Object, scopeA), true);
        assert.equal(leaseA!.isReleased, true);
        assert.equal(leaseB!.isReleased, false);
        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:shared-texture",
            "retainBundle:bundle-shared:bundle-shared"
        ]);

        const retainedInfo = assetModule.getAssetRecordInfo("asset:bundle-shared:texture:Object");
        assert.ok(retainedInfo);
        assert.equal(retainedInfo!.refCount, 1);
        assert.equal(retainedInfo!.isBackendRetained, true);
        assert.deepEqual(retainedInfo!.ownerScopeIds, [scopeB.id]);

        assert.equal(assetModule.releaseAsset(handle.asset as Object, scopeB), true);
        assert.equal(leaseB!.isReleased, true);
        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:shared-texture",
            "retainBundle:bundle-shared:bundle-shared",
            "releaseAsset:shared-texture"
        ]);
    } finally {
        handle?.clear();
        scopeA.dispose();
        scopeB.dispose();
    }
}

async function testAssetModuleIdleSweepClearsUnusedAssetCache(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const heroAsset = { id: "idle-hero-asset" };
    const originalDateNow = Date.now;
    let now = 10_000;

    Date.now = (): number => now;
    try {
        assetHelper.setAssetResult("bundle-idle", "hero", FLAssetHandle.create(heroAsset, 0, null), Object);
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setAssetIdleReleaseSeconds(5);

        const handle = await assetModule.loadAssetAsync("bundle-idle", "hero", Object);
        try {
            assert.equal(assetModule.getAsset("bundle-idle", "hero", Object), heroAsset);

            now += 4_000;
            assetModule.update(0, 0);
            assert.equal(assetModule.getAsset("bundle-idle", "hero", Object), heroAsset);

            now += 2_000;
            assetModule.update(0, 0);

            assert.equal(assetModule.getAsset("bundle-idle", "hero", Object), null);
            const recordInfo = assetModule.getAssetRecordInfo("asset:bundle-idle:hero:Object");
            assert.ok(recordInfo);
            assert.equal(recordInfo!.asset, null);
            assert.equal(recordInfo!.state, FLAssetRecordState.Released);
        } finally {
            handle?.clear();
        }
    } finally {
        Date.now = originalDateNow;
    }
}

async function testAssetModuleIdleSweepUsesTimedScanWindow(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const heroAsset = { id: "timed-idle-hero-asset" };
    const originalDateNow = Date.now;
    let now = 10_000;

    Date.now = (): number => now;
    try {
        assetHelper.setAssetResult("bundle-idle-window", "hero", FLAssetHandle.create(heroAsset, 0, null), Object);
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setAssetIdleReleaseSeconds(1);

        const handle = await assetModule.loadAssetAsync("bundle-idle-window", "hero", Object);
        try {
            now += 500;
            assetModule.update(0, 0);
            assert.equal(assetModule.getAsset("bundle-idle-window", "hero", Object), heroAsset);

            now += 700;
            assetModule.update(0, 0);
            assert.equal(assetModule.getAsset("bundle-idle-window", "hero", Object), heroAsset);

            now += 400;
            assetModule.update(0, 0);
            assert.equal(assetModule.getAsset("bundle-idle-window", "hero", Object), null);
        } finally {
            handle?.clear();
        }
    } finally {
        Date.now = originalDateNow;
    }
}

async function testAssetModuleIdleSweepClearsUnusedBundleCache(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const bundleAsset = { id: "idle-bundle" };
    const originalDateNow = Date.now;
    let now = 20_000;

    Date.now = (): number => now;
    try {
        assetHelper.setBundleResult("bundle-idle", FLAssetHandle.create(bundleAsset, 0, null));
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setReleaseBackend(releaseBackend);
        assetModule.setAssetIdleReleaseSeconds(5);
        assetModule.setBundleIdleReleaseSeconds(5);

        await assetModule.loadBundleAsync("bundle-idle");
        assert.equal(assetModule.getAsset("bundle-idle"), bundleAsset);

        now += 4_000;
        assetModule.update(0, 0);
        assert.equal(assetModule.getAsset("bundle-idle"), bundleAsset);
        assert.deepEqual(releaseBackend.operations, []);

        now += 2_000;
        assetModule.update(0, 0);

        assert.equal(assetModule.getAsset("bundle-idle"), null);
        const bundleInfo = assetModule.getBundleRecordInfo("bundle-idle");
        assert.ok(bundleInfo);
        assert.equal(bundleInfo!.bundle, null);

        const recordInfo = assetModule.getAssetRecordInfo("bundle::bundle-idle:");
        assert.ok(recordInfo);
        assert.equal(recordInfo!.asset, null);
        assert.equal(recordInfo!.state, FLAssetRecordState.Released);
        assert.deepEqual(releaseBackend.operations, [
            "releaseBundle:bundle-idle:idle-bundle"
        ]);
    } finally {
        Date.now = originalDateNow;
    }
}

async function testAssetModuleBundleReleaseWaitsForIdleWindow(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const bundleAsset = { id: "bundle-delay" };
    const heroAsset = { id: "hero-delay" };
    const originalDateNow = Date.now;
    let now = 60_000;

    Date.now = (): number => now;
    try {
        assetHelper.setBundleResult("bundle-delay", FLAssetHandle.create(bundleAsset, 0, null));
        assetHelper.setAssetResult("bundle-delay", "hero", FLAssetHandle.create(heroAsset, 0, null), Object);
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setReleaseBackend(releaseBackend);
        assetModule.setAssetIdleReleaseSeconds(5);
        assetModule.setBundleIdleReleaseSeconds(5);

        await assetModule.loadBundleAsync("bundle-delay");
        const handle = await assetModule.loadAssetAsync("bundle-delay", "hero", Object);
        const scope = assetModule.createAssetScope("bundle-delay-scope");

        try {
            const lease = assetModule.retainLoadedAsset(handle.asset as Object, scope);
            assert.ok(lease);

            assert.equal(lease!.release(), true);
            assert.deepEqual(releaseBackend.operations, [
                "retainAsset:hero-delay",
                "retainBundle:bundle-delay:bundle-delay"
            ]);

            now += 4_000;
            assetModule.update(0, 0);
            assert.deepEqual(releaseBackend.operations, [
                "retainAsset:hero-delay",
                "retainBundle:bundle-delay:bundle-delay"
            ]);

            now += 2_000;
            assetModule.update(0, 0);
            assert.deepEqual(releaseBackend.operations, [
                "retainAsset:hero-delay",
                "retainBundle:bundle-delay:bundle-delay",
                "releaseAsset:hero-delay",
                "releaseBundle:bundle-delay:bundle-delay"
            ]);
        } finally {
            handle?.clear();
            scope.dispose();
        }
    } finally {
        Date.now = originalDateNow;
    }
}

async function testAssetModuleBundleDefaultPolicyUsesIdleUnloadByDefault(): Promise<void> {
    const assetModule = new FLAssetModule();

    assert.equal(assetModule.getBundleReleasePolicy("ui-common"), FLBundleReleasePolicy.IdleUnload);

    assetModule.setDefaultBundleReleasePolicy(FLBundleReleasePolicy.ManualOnly);
    assert.equal(assetModule.getBundleReleasePolicy("ui-common"), FLBundleReleasePolicy.ManualOnly);

    assetModule.setBundleReleasePolicy("ui-common", FLBundleReleasePolicy.Persistent);
    assetModule.setDefaultBundleReleasePolicy(FLBundleReleasePolicy.IdleUnload);

    assert.equal(assetModule.getBundleReleasePolicy("ui-common"), FLBundleReleasePolicy.Persistent);
}

async function testAssetModuleResourcesBundlePolicyAlwaysPersistent(): Promise<void> {
    const assetModule = new FLAssetModule();

    assetModule.setDefaultBundleReleasePolicy(FLBundleReleasePolicy.ManualOnly);

    assert.equal(assetModule.getBundleReleasePolicy("resources"), FLBundleReleasePolicy.Persistent);
    assetModule.setBundleReleasePolicy("resources", FLBundleReleasePolicy.Persistent);
    assert.equal(assetModule.getBundleReleasePolicy("resources"), FLBundleReleasePolicy.Persistent);

    assert.throws(() => {
        assetModule.setBundleReleasePolicy("resources", FLBundleReleasePolicy.ManualOnly);
    }, /must remain Persistent/);
}

async function testAssetModulePersistentBundleDoesNotAutoUnload(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const bundleAsset = { id: "persistent-bundle-asset" };
    const originalDateNow = Date.now;
    let now = 100_000;

    Date.now = (): number => now;
    try {
        assetHelper.setBundleResult("persistent-bundle", FLAssetHandle.create(bundleAsset, 0, null));
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setReleaseBackend(releaseBackend);
        assetModule.setBundleIdleReleaseSeconds(5);
        assetModule.setBundleReleasePolicy("persistent-bundle", FLBundleReleasePolicy.Persistent);

        await assetModule.loadBundleAsync("persistent-bundle");

        now += 6_000;
        assetModule.update(0, 0);

        assert.equal(assetModule.getAsset("persistent-bundle"), bundleAsset);
        assert.equal(assetModule.releaseBundle("persistent-bundle"), false);

        const bundleInfo = assetModule.getBundleRecordInfo("persistent-bundle");
        assert.ok(bundleInfo);
        assert.equal(bundleInfo!.policy, FLBundleReleasePolicy.Persistent);
        assert.equal(bundleInfo!.isUnloadable, false);
        assert.deepEqual(releaseBackend.operations, []);

        assert.equal(assetModule.releaseBundle("persistent-bundle", true), true);
        assert.equal(assetModule.getAsset("persistent-bundle"), null);
        assert.deepEqual(releaseBackend.operations, [
            "releaseBundle:persistent-bundle:persistent-bundle-asset"
        ]);
    } finally {
        Date.now = originalDateNow;
    }
}

async function testAssetModuleManualOnlyBundleCanReleaseManuallyButNotAutomatically(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const bundleAsset = { id: "manual-bundle-asset" };
    const originalDateNow = Date.now;
    let now = 120_000;

    Date.now = (): number => now;
    try {
        assetHelper.setBundleResult("manual-bundle", FLAssetHandle.create(bundleAsset, 0, null));
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setReleaseBackend(releaseBackend);
        assetModule.setBundleIdleReleaseSeconds(5);
        assetModule.setBundleReleasePolicy("manual-bundle", FLBundleReleasePolicy.ManualOnly);

        await assetModule.loadBundleAsync("manual-bundle");

        now += 6_000;
        assetModule.update(0, 0);

        assert.equal(assetModule.getAsset("manual-bundle"), bundleAsset);

        const bundleInfo = assetModule.getBundleRecordInfo("manual-bundle");
        assert.ok(bundleInfo);
        assert.equal(bundleInfo!.policy, FLBundleReleasePolicy.ManualOnly);
        assert.equal(bundleInfo!.isUnloadable, true);
        assert.deepEqual(releaseBackend.operations, []);

        assert.deepEqual(assetModule.releaseUnusedBundles(), ["manual-bundle"]);
        assert.equal(assetModule.getAsset("manual-bundle"), null);
        assert.deepEqual(releaseBackend.operations, [
            "releaseBundle:manual-bundle:manual-bundle-asset"
        ]);
    } finally {
        Date.now = originalDateNow;
    }
}

async function testAssetModuleReleaseBundleBlocksActiveReferences(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const bundleAsset = { id: "busy-bundle-asset" };
    const heroAsset = { id: "busy-hero-asset" };
    const originalDateNow = Date.now;
    let now = 300_000;

    Date.now = (): number => now;
    try {
        assetHelper.setBundleResult("busy-bundle", FLAssetHandle.create(bundleAsset, 0, null));
        assetHelper.setAssetResult("busy-bundle", "hero", FLAssetHandle.create(heroAsset, 0, null), Object);
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setReleaseBackend(releaseBackend);
        assetModule.setAssetIdleReleaseSeconds(1);

        await assetModule.loadBundleAsync("busy-bundle");
        const handle = await assetModule.loadAssetAsync("busy-bundle", "hero", Object);
        const scope = assetModule.createAssetScope("busy-bundle-scope");

        try {
            const lease = assetModule.retainLoadedAsset(handle.asset as Object, scope);
            assert.ok(lease);

            assert.equal(assetModule.releaseBundle("busy-bundle"), false);
            assert.equal(assetModule.releaseBundle("busy-bundle", true), false);
            assert.deepEqual(assetModule.releaseUnusedBundles(true), []);
            assert.equal(assetModule.getAsset("busy-bundle"), bundleAsset);
            assert.deepEqual(releaseBackend.operations, [
                "retainAsset:busy-hero-asset",
                "retainBundle:busy-bundle:busy-bundle-asset"
            ]);

            assert.equal(lease!.release(), true);
            assert.equal(assetModule.releaseBundle("busy-bundle", true), false);

            now += 2_000;
            assetModule.update(0, 0);

            assert.equal(assetModule.releaseBundle("busy-bundle", true), true);
            assert.equal(assetModule.getAsset("busy-bundle"), null);
            assert.deepEqual(releaseBackend.operations, [
                "retainAsset:busy-hero-asset",
                "retainBundle:busy-bundle:busy-bundle-asset",
                "releaseAsset:busy-hero-asset",
                "releaseBundle:busy-bundle:busy-bundle-asset"
            ]);
        } finally {
            scope.dispose();
            handle?.clear();
        }
    } finally {
        Date.now = originalDateNow;
    }
}

async function testAssetModuleIdleWindowKeepsBackendRetainUntilSweep(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const heroAsset = { id: "idle-backend-hero-asset" };
    const originalDateNow = Date.now;
    let now = 15_000;

    Date.now = (): number => now;
    try {
        assetHelper.setAssetResult("bundle-idle-backend", "hero", FLAssetHandle.create(heroAsset, 0, null), Object);
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setReleaseBackend(releaseBackend);
        assetModule.setAssetIdleReleaseSeconds(5);

        const handle = await assetModule.loadAssetAsync("bundle-idle-backend", "hero", Object);
        const scope = assetModule.createAssetScope("idle-backend-scope");
        try {
            const lease = assetModule.retainLoadedAsset(handle.asset as Object, scope);
            assert.ok(lease);
            assert.deepEqual(releaseBackend.operations, ["retainAsset:idle-backend-hero-asset"]);

            assert.equal(lease!.release(), true);

            const idleInfo = assetModule.getAssetRecordInfo("asset:bundle-idle-backend:hero:Object");
            assert.ok(idleInfo);
            assert.equal(idleInfo!.refCount, 0);
            assert.equal(idleInfo!.state, FLAssetRecordState.Idle);
            assert.equal(idleInfo!.isBackendRetained, true);
            assert.deepEqual(releaseBackend.operations, ["retainAsset:idle-backend-hero-asset"]);

            now += 6_000;
            assetModule.update(0, 0);

            const releasedInfo = assetModule.getAssetRecordInfo("asset:bundle-idle-backend:hero:Object");
            assert.ok(releasedInfo);
            assert.equal(releasedInfo!.asset, null);
            assert.equal(releasedInfo!.state, FLAssetRecordState.Released);
            assert.equal(releasedInfo!.isHistoryRecord, true);
            assert.equal(typeof releasedInfo!.releasedAt, "number");
            assert.equal(releasedInfo!.isBackendRetained, false);
            assert.deepEqual(releaseBackend.operations, [
                "retainAsset:idle-backend-hero-asset",
                "releaseAsset:idle-backend-hero-asset"
            ]);
        } finally {
            handle?.clear();
            scope.dispose();
        }
    } finally {
        Date.now = originalDateNow;
    }
}

async function testAssetModuleReleaseBundleBlocksActiveCachedAssets(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const bundleAsset = { id: "cached-bundle-asset" };
    const heroAsset = { id: "cached-hero-asset" };
    const originalDateNow = Date.now;
    let now = 200_000;

    Date.now = (): number => now;
    try {
        assetHelper.setBundleResult("cached-bundle", FLAssetHandle.create(bundleAsset, 0, null));
        assetHelper.setAssetResult("cached-bundle", "hero", FLAssetHandle.create(heroAsset, 0, null), Object);
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setReleaseBackend(releaseBackend);
        assetModule.setAssetIdleReleaseSeconds(10);
        assetModule.setBundleIdleReleaseSeconds(5);

        await assetModule.loadBundleAsync("cached-bundle");
        const handle = await assetModule.loadAssetAsync("cached-bundle", "hero", Object);

        try {
            const bundleInfo = assetModule.getBundleRecordInfo("cached-bundle");
            assert.ok(bundleInfo);
            assert.equal(bundleInfo!.isUnloadable, false);
            assert.deepEqual(bundleInfo!.activeAssetKeys, [
                "asset:cached-bundle:hero:Object",
                "bundle::cached-bundle:"
            ]);

            assert.equal(assetModule.releaseBundle("cached-bundle"), false);
            assert.equal(assetModule.releaseBundle("cached-bundle", true), false);

            now += 6_000;
            assetModule.update(0, 0);

            assert.equal(assetModule.getAsset("cached-bundle"), bundleAsset);
            assert.deepEqual(releaseBackend.operations, []);

            now += 5_000;
            assetModule.update(0, 0);

            assert.equal(assetModule.getAsset("cached-bundle", "hero", Object), null);
            assert.equal(assetModule.getAsset("cached-bundle"), null);
            assert.deepEqual(releaseBackend.operations, [
                "releaseBundle:cached-bundle:cached-bundle-asset"
            ]);
        } finally {
            handle?.clear();
        }
    } finally {
        Date.now = originalDateNow;
    }
}

async function testAssetModuleReleaseUnusedBundlesRespectsPolicyAndDumpGraphFields(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();

    const idleBundle = { id: "idle-bundle-policy-asset" };
    const manualBundle = { id: "manual-bundle-policy-asset" };
    const persistentBundle = { id: "persistent-bundle-policy-asset" };
    const resourcesBundle = { id: "resources-bundle-policy-asset" };
    const busyBundle = { id: "busy-bundle-policy-asset" };
    const busyHero = { id: "busy-bundle-policy-hero" };

    assetHelper.setBundleResult("idle-bundle-policy", FLAssetHandle.create(idleBundle, 0, null));
    assetHelper.setBundleResult("manual-bundle-policy", FLAssetHandle.create(manualBundle, 0, null));
    assetHelper.setBundleResult("persistent-bundle-policy", FLAssetHandle.create(persistentBundle, 0, null));
    assetHelper.setBundleResult("resources", FLAssetHandle.create(resourcesBundle, 0, null));
    assetHelper.setBundleResult("busy-bundle-policy", FLAssetHandle.create(busyBundle, 0, null));
    assetHelper.setAssetResult("busy-bundle-policy", "hero", FLAssetHandle.create(busyHero, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);
    assetModule.setReleaseBackend(releaseBackend);
    assetModule.setBundleReleasePolicy("manual-bundle-policy", FLBundleReleasePolicy.ManualOnly);
    assetModule.setBundleReleasePolicy("persistent-bundle-policy", FLBundleReleasePolicy.Persistent);

    await assetModule.loadBundleAsync("idle-bundle-policy");
    await assetModule.loadBundleAsync("manual-bundle-policy");
    await assetModule.loadBundleAsync("persistent-bundle-policy");
    await assetModule.loadBundleAsync("resources");
    await assetModule.loadBundleAsync("busy-bundle-policy");
    const busyHandle = await assetModule.loadAssetAsync("busy-bundle-policy", "hero", Object);
    const busyScope = assetModule.createAssetScope("busy-policy-scope");

    try {
        const busyLease = assetModule.retainLoadedAsset(busyHandle.asset as Object, busyScope);
        assert.ok(busyLease);

        const bundleGraph = assetModule.dumpBundleGraph();
        const idleInfo = bundleGraph.find((item) => item.bundleName === "idle-bundle-policy");
        const manualInfo = bundleGraph.find((item) => item.bundleName === "manual-bundle-policy");
        const persistentInfo = bundleGraph.find((item) => item.bundleName === "persistent-bundle-policy");
        const resourcesInfo = bundleGraph.find((item) => item.bundleName === "resources");
        const busyInfo = bundleGraph.find((item) => item.bundleName === "busy-bundle-policy");

        assert.ok(idleInfo);
        assert.ok(manualInfo);
        assert.ok(persistentInfo);
        assert.ok(resourcesInfo);
        assert.ok(busyInfo);

        assert.equal(idleInfo!.policy, FLBundleReleasePolicy.IdleUnload);
        assert.equal(idleInfo!.isUnloadable, true);
        assert.deepEqual(idleInfo!.activeAssetKeys, ["bundle::idle-bundle-policy:"]);
        assert.deepEqual(idleInfo!.retainedAssetKeys, []);
        assert.equal(manualInfo!.policy, FLBundleReleasePolicy.ManualOnly);
        assert.equal(manualInfo!.isUnloadable, true);
        assert.deepEqual(manualInfo!.activeAssetKeys, ["bundle::manual-bundle-policy:"]);
        assert.deepEqual(manualInfo!.retainedAssetKeys, []);
        assert.equal(persistentInfo!.policy, FLBundleReleasePolicy.Persistent);
        assert.equal(persistentInfo!.isUnloadable, false);
        assert.deepEqual(persistentInfo!.activeAssetKeys, ["bundle::persistent-bundle-policy:"]);
        assert.deepEqual(persistentInfo!.retainedAssetKeys, []);
        assert.equal(resourcesInfo!.policy, FLBundleReleasePolicy.Persistent);
        assert.equal(resourcesInfo!.isUnloadable, false);
        assert.deepEqual(resourcesInfo!.activeAssetKeys, ["bundle::resources:"]);
        assert.deepEqual(resourcesInfo!.retainedAssetKeys, []);
        assert.equal(busyInfo!.policy, FLBundleReleasePolicy.IdleUnload);
        assert.equal(busyInfo!.isUnloadable, false);
        assert.deepEqual(busyInfo!.activeAssetKeys, [
            "asset:busy-bundle-policy:hero:Object",
            "bundle::busy-bundle-policy:"
        ]);
        assert.deepEqual(busyInfo!.retainedAssetKeys, ["asset:busy-bundle-policy:hero:Object"]);

        assert.deepEqual(assetModule.releaseUnusedBundles(), [
            "idle-bundle-policy",
            "manual-bundle-policy"
        ]);

        assert.equal(assetModule.getAsset("idle-bundle-policy"), null);
        assert.equal(assetModule.getAsset("manual-bundle-policy"), null);
        assert.equal(assetModule.getAsset("persistent-bundle-policy"), persistentBundle);
        assert.equal(assetModule.getAsset("resources"), resourcesBundle);
        assert.equal(assetModule.getAsset("busy-bundle-policy"), busyBundle);
    } finally {
        busyScope.dispose();
        busyHandle?.clear();
    }
}

async function testAssetModuleReleaseUnusedBundlesSkipsBundlesWithActiveCachedAssets(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();

    const bundleAsset = { id: "cached-policy-bundle-asset" };
    const heroAsset = { id: "cached-policy-hero-asset" };

    assetHelper.setBundleResult("cached-policy-bundle", FLAssetHandle.create(bundleAsset, 0, null));
    assetHelper.setAssetResult("cached-policy-bundle", "hero", FLAssetHandle.create(heroAsset, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);
    assetModule.setReleaseBackend(releaseBackend);

    await assetModule.loadBundleAsync("cached-policy-bundle");
    const handle = await assetModule.loadAssetAsync("cached-policy-bundle", "hero", Object);

    try {
        const bundleInfo = assetModule.getBundleRecordInfo("cached-policy-bundle");
        assert.ok(bundleInfo);
        assert.equal(bundleInfo!.policy, FLBundleReleasePolicy.IdleUnload);
        assert.equal(bundleInfo!.isUnloadable, false);
        assert.deepEqual(bundleInfo!.activeAssetKeys, [
            "asset:cached-policy-bundle:hero:Object",
            "bundle::cached-policy-bundle:"
        ]);
        assert.deepEqual(bundleInfo!.retainedAssetKeys, []);

        assert.deepEqual(assetModule.releaseUnusedBundles(), []);
        assert.deepEqual(assetModule.releaseUnusedBundles(true), []);
        assert.equal(assetModule.getAsset("cached-policy-bundle"), bundleAsset);
        assert.deepEqual(releaseBackend.operations, []);
    } finally {
        handle?.clear();
    }
}

async function testAssetModuleDestroyFailureStillClearsInternalState(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const runtimeAsset = { id: "runtime-destroy-failure" };
    let callbackCount = 0;

    assetModule.addLoadAssetAgentHelper(assetHelper as any);
    assetModule.registerRuntimeAsset("runtime/destroy-failure", runtimeAsset, {
        onReleased: (): void => {
            callbackCount++;
            throw new Error("runtime release callback failure");
        }
    });

    assert.equal(assetModule.hasLoadAssetAgentHelper(), true);
    assert.equal(assetModule.getAsset("runtime/destroy-failure"), runtimeAsset);

    assert.throws(() => {
        assetModule.destroy();
    }, /runtime release callback failure/);

    assert.equal(callbackCount, 1);
    assert.equal(assetModule.hasLoadAssetAgentHelper(), false);
    assert.equal(assetModule.getAsset("runtime/destroy-failure"), null);
    assert.deepEqual(assetModule.dumpAssetGraph(), []);
    assert.deepEqual(assetModule.dumpBundleGraph(), []);
}

async function testAssetModuleRuntimeAssetReleaseCallbackRunsOnceAfterIdleSweep(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const bundleAsset = { id: "runtime-parent-bundle" };
    const parentAsset = { id: "runtime-parent-asset" };
    const runtimeAsset = { id: "runtime-child-asset" };
    const originalDateNow = Date.now;
    let now = 80_000;
    let releasedCount = 0;

    Date.now = (): number => now;
    try {
        assetHelper.setBundleResult("runtime-parent", FLAssetHandle.create(bundleAsset, 0, null));
        assetHelper.setAssetResult("runtime-parent", "hero", FLAssetHandle.create(parentAsset, 0, null), Object);
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setReleaseBackend(releaseBackend);
        assetModule.setAssetIdleReleaseSeconds(1);

        await assetModule.loadBundleAsync("runtime-parent");
        const parentHandle = await assetModule.loadAssetAsync("runtime-parent", "hero", Object);
        const runtimeScope = assetModule.createAssetScope("runtime-child-scope");

        try {
            const runtimeKey = assetModule.registerRuntimeAsset("runtime-child", runtimeAsset, {
                assetType: Object,
                onReleased: () => {
                    releasedCount++;
                },
                parentAssetOrKey: parentHandle.asset as Object
            });

            const runtimeLease = assetModule.retainLoadedAsset(runtimeKey, runtimeScope);
            assert.ok(runtimeLease);

            const parentInfo = assetModule.getAssetRecordInfo("asset:runtime-parent:hero:Object");
            assert.ok(parentInfo);
            assert.equal(parentInfo!.refCount, 1);

            assert.equal(runtimeLease!.release(), true);
            assert.equal(releasedCount, 0);
            assert.deepEqual(releaseBackend.operations, [
                "retainAsset:runtime-parent-asset",
                "retainBundle:runtime-parent:runtime-parent-bundle",
                "retainAsset:runtime-child-asset"
            ]);

            now += 2_000;
            assetModule.update(0, 0);

            const runtimeInfo = assetModule.getAssetRecordInfo("runtime::runtime-child:Object");
            assert.ok(runtimeInfo);
            assert.equal(runtimeInfo!.asset, null);
            assert.equal(runtimeInfo!.state, FLAssetRecordState.Released);

            const releasedParentInfo = assetModule.getAssetRecordInfo("asset:runtime-parent:hero:Object");
            assert.ok(releasedParentInfo);
            assert.equal(releasedParentInfo!.refCount, 0);
            assert.equal(releasedCount, 1);
            assert.deepEqual(releaseBackend.operations, [
                "retainAsset:runtime-parent-asset",
                "retainBundle:runtime-parent:runtime-parent-bundle",
                "retainAsset:runtime-child-asset",
                "releaseAsset:runtime-child-asset"
            ]);

            now += 2_000;
            assetModule.update(0, 0);
            assert.equal(releasedCount, 1);
            assert.deepEqual(releaseBackend.operations, [
                "retainAsset:runtime-parent-asset",
                "retainBundle:runtime-parent:runtime-parent-bundle",
                "retainAsset:runtime-child-asset",
                "releaseAsset:runtime-child-asset",
                "releaseAsset:runtime-parent-asset"
            ]);
        } finally {
            parentHandle?.clear();
            runtimeScope.dispose();
        }
    } finally {
        Date.now = originalDateNow;
    }
}

async function testAssetModuleGetScopeInfoReturnsOwnedAssetKeys(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const prefabAsset = { id: "scope-ui-main" };
    const textureAsset = { id: "scope-icon" };

    assetHelper.setPrefabResult("bundle-ui", "ui/main", FLAssetHandle.create(prefabAsset, 0, null));
    assetHelper.setAssetResult("bundle-ui", "icon", FLAssetHandle.create(textureAsset, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);

    const prefabHandle = await assetModule.loadPrefabAsync("bundle-ui", "ui/main");
    const textureHandle = await assetModule.loadAssetAsync("bundle-ui", "icon", Object);
    const scope = assetModule.createAssetScope("debug-scope");

    try {
        const prefabLease = assetModule.retainLoadedAsset(prefabHandle.asset as Object, scope);
        const textureLease = assetModule.retainLoadedAsset(textureHandle.asset as Object, scope);
        assert.ok(prefabLease);
        assert.ok(textureLease);

        const scopeInfo = assetModule.getScopeInfo(scope.id);
        assert.ok(scopeInfo);
        assert.equal(scopeInfo!.id, scope.id);
        assert.equal(scopeInfo!.name, "debug-scope");
        assert.equal(scopeInfo!.isDisposed, false);
        assert.deepEqual(scopeInfo!.assetKeys, [
            "asset:bundle-ui:icon:Object",
            "prefab:bundle-ui:ui/main:"
        ]);
    } finally {
        scope.dispose();
        prefabHandle?.clear();
        textureHandle?.clear();
    }
}

async function testAssetModuleDumpAssetGraphIncludesParentLinks(): Promise<void> {
    const assetModule = new FLAssetModule();
    const releaseBackend = new TestAssetReleaseBackend();
    const helper = new CocosAssetHelper({ assetModule });
    const originalLoadRemote = assetManager.loadRemote;
    const remoteImageAsset = new ImageAsset() as ImageAsset & { id?: string };
    remoteImageAsset.id = "remote-dump-image";

    assetModule.setReleaseBackend(releaseBackend);
    (assetManager as typeof assetManager & {
        loadRemote: (url: string, options: unknown, onComplete?: (error: Error | null, asset: ImageAsset) => void) => void;
    }).loadRemote = (_url: string, options: unknown, onComplete?: (error: Error | null, asset: ImageAsset) => void): void => {
        const callback = typeof options === "function" ? options : onComplete;
        callback?.(null, remoteImageAsset);
    };

    try {
        assetModule.addLoadAssetAgentHelper(helper as any);
        await helper.loadRemoteSpriteFrameAsync("https://cdn.example.com/dump-avatar.png");

        const assetGraph = assetModule.dumpAssetGraph();
        const derived = assetGraph.find((item) => item.assetKey === "runtime::remote-sprite-frame:https://cdn.example.com/dump-avatar.png:SpriteFrame");
        const parent = assetGraph.find((item) => item.assetKey === "remote::https://cdn.example.com/dump-avatar.png:");

        assert.ok(derived);
        assert.ok(parent);
        assert.deepEqual(derived!.parentAssetKeys, ["remote::https://cdn.example.com/dump-avatar.png:"]);
        assert.equal(parent!.asset, remoteImageAsset);
    } finally {
        (assetManager as typeof assetManager & {
            loadRemote: typeof assetManager.loadRemote;
        }).loadRemote = originalLoadRemote;
    }
}

async function testAssetModuleDumpBundleGraphReturnsSortedBundleInfo(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const bundleA = { id: "bundle-a-asset" };
    const bundleB = { id: "bundle-b-asset" };

    assetHelper.setBundleResult("z-bundle", FLAssetHandle.create(bundleA, 0, null));
    assetHelper.setBundleResult("a-bundle", FLAssetHandle.create(bundleB, 0, null));
    assetModule.addLoadAssetAgentHelper(assetHelper as any);

    await assetModule.loadBundleAsync("z-bundle");
    await assetModule.loadBundleAsync("a-bundle");

    const bundleGraph = assetModule.dumpBundleGraph();
    assert.deepEqual(bundleGraph.map((item) => item.bundleName), ["a-bundle", "z-bundle"]);

    const aBundle = bundleGraph.find((item) => item.bundleName === "a-bundle");
    const zBundle = bundleGraph.find((item) => item.bundleName === "z-bundle");
    assert.ok(aBundle);
    assert.ok(zBundle);
    assert.deepEqual(aBundle!.assetKeys, ["bundle::a-bundle:"]);
    assert.deepEqual(aBundle!.activeAssetKeys, ["bundle::a-bundle:"]);
    assert.deepEqual(aBundle!.retainedAssetKeys, []);
    assert.deepEqual(zBundle!.assetKeys, ["bundle::z-bundle:"]);
    assert.deepEqual(zBundle!.activeAssetKeys, ["bundle::z-bundle:"]);
    assert.deepEqual(zBundle!.retainedAssetKeys, []);
}

async function testAssetModuleDumpDiagnosticsSnapshotAggregatesState(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const bundleAsset = { id: "bundle-diagnostics" };
    const heroAsset = { id: "hero-diagnostics" };

    assetHelper.setBundleResult("bundle-diagnostics", FLAssetHandle.create(bundleAsset, 0, null));
    assetHelper.setAssetResult("bundle-diagnostics", "hero", FLAssetHandle.create(heroAsset, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);
    assetModule.setReleaseBackend(releaseBackend);
    assetModule.setAssetIdleReleaseSeconds(5);

    await assetModule.loadBundleAsync("bundle-diagnostics");
    const handle = await assetModule.loadAssetAsync("bundle-diagnostics", "hero", Object);
    const scope = assetModule.createAssetScope("diagnostics-scope");

    try {
        const lease = assetModule.retainLoadedAsset(handle.asset as Object, scope);
        assert.ok(lease);
        assert.equal(lease!.release(), true);

        const snapshot = assetModule.dumpDiagnosticsSnapshot();

        assert.equal(snapshot.assetGraph.length, 2);
        assert.equal(snapshot.bundleGraph.length, 1);
        assert.equal(snapshot.scopeInfos.length, 1);
        assert.deepEqual(snapshot.scopeInfos.map((item) => item.id), [scope.id]);
        assert.deepEqual(snapshot.backendRetainedIdleAssetKeys, ["asset:bundle-diagnostics:hero:Object"]);
        assert.deepEqual(snapshot.unloadBlockedBundleNames, ["bundle-diagnostics"]);
        assert.equal(snapshot.retentionConfig.defaultIncludeReleasedHistory, true);
        assert.equal(snapshot.retentionConfig.releasedHistoryRetentionSeconds, null);
        assert.equal(snapshot.retentionConfig.maxReleasedHistoryCount, null);
        assert.equal(snapshot.summary.assetCount, 2);
        assert.equal(snapshot.summary.currentRecordCount, 2);
        assert.equal(snapshot.summary.historyRecordCount, 0);
        assert.equal(snapshot.summary.activeAssetCount, 2);
        assert.equal(snapshot.summary.retainedAssetCount, 0);
        assert.equal(snapshot.summary.idleAssetCount, 2);
        assert.equal(snapshot.summary.backendRetainedAssetCount, 1);
        assert.equal(snapshot.summary.backendRetainedIdleAssetCount, 1);
        assert.equal(snapshot.summary.bundleCount, 1);
        assert.equal(snapshot.summary.loadedBundleCount, 1);
        assert.equal(snapshot.summary.unloadableBundleCount, 0);
        assert.equal(snapshot.summary.scopeCount, 1);
        assert.equal(snapshot.summary.budgetSeverity, "ok");
        assert.equal(snapshot.budgetStatus.severity, "ok");
        const heroInfo = snapshot.assetGraph.find((item) => item.assetKey === "asset:bundle-diagnostics:hero:Object");
        assert.ok(heroInfo);
        assert.equal(heroInfo!.isHistoryRecord, false);
        assert.equal(heroInfo!.releasedAt, null);
    } finally {
        scope.dispose();
        handle?.clear();
    }
}

async function testAssetModuleBudgetStatusAndLowMemoryCleanup(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const heroAsset = { id: "hero-budget" };

    assetHelper.setAssetResult("bundle-budget", "hero", FLAssetHandle.create(heroAsset, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);

    const handle = await assetModule.loadAssetAsync("bundle-budget", "hero", Object);
    try {
        assetModule.setAssetBudgetProfile({
            maxActiveAssetCount: 0,
            maxIdleAssetCount: 0,
            name: "mobile-low"
        });

        const status = assetModule.getAssetBudgetStatus();
        assert.equal(status.profile?.name, "mobile-low");
        assert.equal(status.severity, "warning");
        assert.deepEqual(status.exceeded.map((item) => item.metric).sort(), ["activeAssetCount", "idleAssetCount"]);
        assert.equal(assetModule.dumpDiagnosticsSnapshot().summary.budgetSeverity, "warning");

        const cleanup = assetModule.runLowMemoryCleanup("critical");
        assert.deepEqual(cleanup.releasedAssetKeys, ["asset:bundle-budget:hero:Object"]);
        assert.equal(cleanup.before.severity, "warning");
        assert.equal(cleanup.after.severity, "ok");
        assert.equal(assetModule.getAssetRecordInfo("asset:bundle-budget:hero:Object")?.isHistoryRecord, true);
    } finally {
        handle?.clear();
    }
}

async function testAssetModuleReleasedHistoryRetentionWindowPrunesExpiredRecords(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const originalDateNow = Date.now;
    let now = 100_000;

    Date.now = (): number => now;
    try {
        assetHelper.setAssetResult("bundle-history-window", "hero", FLAssetHandle.create({ id: "hero-history-window" }, 0, null), Object);
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setAssetIdleReleaseSeconds(1);
        assetModule.setDiagnosticsReleasedHistoryRetentionSeconds(3);

        const handle = await assetModule.loadAssetAsync("bundle-history-window", "hero", Object);
        try {
            now += 2_000;
            assetModule.update(0, 0);

            const releasedInfo = assetModule.getAssetRecordInfo("asset:bundle-history-window:hero:Object");
            assert.ok(releasedInfo);
            assert.equal(releasedInfo!.isHistoryRecord, true);

            now += 4_000;
            assetModule.update(0, 0);

            const prunedInfo = assetModule.getAssetRecordInfo("asset:bundle-history-window:hero:Object");
            assert.equal(prunedInfo, null);
        } finally {
            handle?.clear();
        }
    } finally {
        Date.now = originalDateNow;
    }
}

async function testAssetModuleReleasedHistoryMaxCountPrunesOldestRecords(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const originalDateNow = Date.now;
    let now = 200_000;

    Date.now = (): number => now;
    try {
        assetHelper.setAssetResult("bundle-history-count", "hero-a", FLAssetHandle.create({ id: "hero-history-a" }, 0, null), Object);
        assetHelper.setAssetResult("bundle-history-count", "hero-b", FLAssetHandle.create({ id: "hero-history-b" }, 0, null), Object);
        assetHelper.setAssetResult("bundle-history-count", "hero-c", FLAssetHandle.create({ id: "hero-history-c" }, 0, null), Object);
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setAssetIdleReleaseSeconds(1);
        assetModule.setDiagnosticsMaxReleasedHistoryCount(2);

        const handleA = await assetModule.loadAssetAsync("bundle-history-count", "hero-a", Object);
        now += 2_000;
        assetModule.update(0, 0);

        const handleB = await assetModule.loadAssetAsync("bundle-history-count", "hero-b", Object);
        now += 2_000;
        assetModule.update(0, 0);

        const handleC = await assetModule.loadAssetAsync("bundle-history-count", "hero-c", Object);
        now += 2_000;
        assetModule.update(0, 0);

        try {
            assert.equal(assetModule.getAssetRecordInfo("asset:bundle-history-count:hero-a:Object"), null);
            assert.ok(assetModule.getAssetRecordInfo("asset:bundle-history-count:hero-b:Object"));
            assert.ok(assetModule.getAssetRecordInfo("asset:bundle-history-count:hero-c:Object"));

            const snapshot = assetModule.dumpDiagnosticsSnapshot();
            assert.equal(snapshot.summary.historyRecordCount, 2);
            assert.equal(snapshot.assetGraph.some((item) => item.assetKey === "asset:bundle-history-count:hero-a:Object"), false);
            assert.equal(snapshot.assetGraph.some((item) => item.assetKey === "asset:bundle-history-count:hero-b:Object"), true);
            assert.equal(snapshot.assetGraph.some((item) => item.assetKey === "asset:bundle-history-count:hero-c:Object"), true);
        } finally {
            handleA?.clear();
            handleB?.clear();
            handleC?.clear();
        }
    } finally {
        Date.now = originalDateNow;
    }
}

async function testAssetModuleDefaultSnapshotRespectsDefaultIncludeReleasedHistoryConfig(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const originalDateNow = Date.now;
    let now = 400_000;

    Date.now = (): number => now;
    try {
        assetHelper.setAssetResult("bundle-default-filter", "hero", FLAssetHandle.create({ id: "hero-default-filter" }, 0, null), Object);
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setAssetIdleReleaseSeconds(1);

        const handle = await assetModule.loadAssetAsync("bundle-default-filter", "hero", Object);
        try {
            now += 2_000;
            assetModule.update(0, 0);

            const defaultSnapshot = assetModule.dumpDiagnosticsSnapshot();
            assert.equal(defaultSnapshot.assetGraph.some((item) => item.assetKey === "asset:bundle-default-filter:hero:Object"), true);
            assert.ok(defaultSnapshot.historySummary);
            assert.equal(defaultSnapshot.historySummary!.recordCount, 1);

            assetModule.setDiagnosticsDefaultIncludeReleasedHistory(false);
            const hiddenHistorySnapshot = assetModule.dumpDiagnosticsSnapshot();
            assert.equal(hiddenHistorySnapshot.assetGraph.some((item) => item.assetKey === "asset:bundle-default-filter:hero:Object"), false);
            assert.ok(hiddenHistorySnapshot.historySummary);
            assert.equal(hiddenHistorySnapshot.historySummary!.recordCount, 1);

            assetModule.setDiagnosticsDefaultIncludeReleasedHistory(true);
            const restoredSnapshot = assetModule.dumpDiagnosticsSnapshot();
            assert.equal(restoredSnapshot.assetGraph.some((item) => item.assetKey === "asset:bundle-default-filter:hero:Object"), true);
        } finally {
            handle?.clear();
        }
    } finally {
        Date.now = originalDateNow;
    }
}

async function testAssetModuleDumpDiagnosticsSnapshotSupportsFilteredViews(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const originalDateNow = Date.now;
    let now = 300_000;

    Date.now = (): number => now;
    try {
        assetHelper.setAssetResult("bundle-filter", "hero", FLAssetHandle.create({ id: "hero-filter" }, 0, null), Object);
        assetHelper.setAssetResult("bundle-filter", "villain", FLAssetHandle.create({ id: "villain-filter" }, 0, null), Object);
        assetModule.addLoadAssetAgentHelper(assetHelper as any);
        assetModule.setAssetIdleReleaseSeconds(1);

        const heroHandle = await assetModule.loadAssetAsync("bundle-filter", "hero", Object);
        const villainHandle = await assetModule.loadAssetAsync("bundle-filter", "villain", Object);
        const scope = assetModule.createAssetScope("filter-scope");

        try {
            const villainLease = assetModule.retainLoadedAsset(villainHandle.asset as Object, scope);
            assert.ok(villainLease);

            now += 2_000;
            assetModule.update(0, 0);

            const defaultSnapshot = assetModule.dumpDiagnosticsSnapshot();
            assert.equal(defaultSnapshot.assetGraph.some((item) => item.assetKey === "asset:bundle-filter:hero:Object"), true);
            assert.ok(defaultSnapshot.historySummary);
            assert.equal(defaultSnapshot.historySummary!.recordCount, 1);

            const activeOnlySnapshot = assetModule.dumpDiagnosticsSnapshot({ activeOnly: true });
            assert.equal(activeOnlySnapshot.assetGraph.some((item) => item.assetKey === "asset:bundle-filter:hero:Object"), false);
            assert.equal(activeOnlySnapshot.assetGraph.some((item) => item.assetKey === "asset:bundle-filter:villain:Object"), true);
            assert.equal(activeOnlySnapshot.summary.historyRecordCount, 0);
            assert.equal(activeOnlySnapshot.bundleGraph[0].assetKeys.includes("asset:bundle-filter:hero:Object"), false);

            const noHistorySnapshot = assetModule.dumpDiagnosticsSnapshot({
                includeHistorySummary: false,
                includeReleasedHistory: false
            });
            assert.equal(noHistorySnapshot.assetGraph.some((item) => item.assetKey === "asset:bundle-filter:hero:Object"), false);
            assert.equal(noHistorySnapshot.historySummary, null);
            assert.equal(noHistorySnapshot.summary.currentRecordCount, 1);
        } finally {
            scope.dispose();
            heroHandle?.clear();
            villainHandle?.clear();
        }
    } finally {
        Date.now = originalDateNow;
    }
}

function testAssetModuleDiagnosticsRetentionPublicApisUpdateConfig(): void {
    const assetModule = new FLAssetModule();

    const defaultConfig = assetModule.getDiagnosticsRetentionConfig();
    assert.equal(defaultConfig.defaultIncludeReleasedHistory, true);
    assert.equal(defaultConfig.releasedHistoryRetentionSeconds, null);
    assert.equal(defaultConfig.maxReleasedHistoryCount, null);

    assetModule.setDiagnosticsReleasedHistoryRetentionSeconds(15);
    assetModule.setDiagnosticsMaxReleasedHistoryCount(8);
    assetModule.setDiagnosticsDefaultIncludeReleasedHistory(false);

    const updatedConfig = assetModule.getDiagnosticsRetentionConfig();
    assert.equal(updatedConfig.defaultIncludeReleasedHistory, false);
    assert.equal(updatedConfig.releasedHistoryRetentionSeconds, 15);
    assert.equal(updatedConfig.maxReleasedHistoryCount, 8);

    assetModule.setDiagnosticsReleasedHistoryRetentionSeconds(null);
    assetModule.setDiagnosticsMaxReleasedHistoryCount(null);
    assetModule.setDiagnosticsDefaultIncludeReleasedHistory(true);

    const restoredConfig = assetModule.getDiagnosticsRetentionConfig();
    assert.equal(restoredConfig.defaultIncludeReleasedHistory, true);
    assert.equal(restoredConfig.releasedHistoryRetentionSeconds, null);
    assert.equal(restoredConfig.maxReleasedHistoryCount, null);
}

async function testAssetModuleReplacedRuntimeAssetDoesNotResolveStaleObjectReference(): Promise<void> {
    const assetModule = new FLAssetModule();
    const releaseBackend = new TestAssetReleaseBackend();
    const oldRuntimeAsset = { id: "runtime-old-asset" };
    const newRuntimeAsset = { id: "runtime-new-asset" };
    const runtimeScope = assetModule.createAssetScope("runtime-replace-scope");

    assetModule.setReleaseBackend(releaseBackend);

    try {
        const runtimeKey = assetModule.registerRuntimeAsset("runtime-replace", oldRuntimeAsset, {
            assetType: Object
        });
        const runtimeLease = assetModule.retainLoadedAsset(runtimeKey, runtimeScope);
        assert.ok(runtimeLease);

        assetModule.registerRuntimeAsset("runtime-replace", newRuntimeAsset, {
            assetType: Object
        });

        const runtimeInfo = assetModule.getAssetRecordInfo("runtime::runtime-replace:Object");
        assert.ok(runtimeInfo);
        assert.equal(runtimeInfo!.asset, newRuntimeAsset);
        assert.equal(runtimeInfo!.refCount, 1);

        assert.equal(assetModule.releaseAsset(oldRuntimeAsset, runtimeScope), false);

        const afterOldReleaseInfo = assetModule.getAssetRecordInfo("runtime::runtime-replace:Object");
        assert.ok(afterOldReleaseInfo);
        assert.equal(afterOldReleaseInfo!.asset, newRuntimeAsset);
        assert.equal(afterOldReleaseInfo!.refCount, 1);

        assert.equal(assetModule.releaseAsset(newRuntimeAsset, runtimeScope), true);
        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:runtime-old-asset",
            "releaseAsset:runtime-old-asset",
            "retainAsset:runtime-new-asset",
            "releaseAsset:runtime-new-asset"
        ]);
    } finally {
        runtimeScope.dispose();
    }
}

async function testCocosAssetHelperDebugApisProxyAssetModule(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const helper = new CocosAssetHelper({ assetModule });
    const loadedAsset = { id: "helper-debug-asset" };

    assetHelper.setAssetResult("ui", "portrait", FLAssetHandle.create(loadedAsset, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);

    const handle = await assetModule.loadAssetAsync("ui", "portrait", Object);
    const scope = assetModule.createAssetScope("helper-debug-scope");
    try {
        const lease = helper.assignAssetToNode(handle.asset as Object, new FakeCocosNode("helper-debug-node") as any, {
            scope
        });
        assert.ok(lease);

        const assetInfo = helper.getAssetRecordInfo("asset:ui:portrait:Object");
        const scopeInfo = helper.getScopeInfo(scope.id);
        const assetGraph = helper.dumpAssetGraph();
        const bundleGraph = helper.dumpBundleGraph();
        const diagnosticsSnapshot = helper.dumpDiagnosticsSnapshot();
        const retentionConfig = helper.getDiagnosticsRetentionConfig();

        assert.ok(assetInfo);
        assert.ok(scopeInfo);
        assert.equal(assetInfo!.refCount, 1);
        assert.deepEqual(scopeInfo!.assetKeys, ["asset:ui:portrait:Object"]);
        assert.equal(retentionConfig.defaultIncludeReleasedHistory, true);
        assert.equal(assetGraph.some((item) => item.assetKey === "asset:ui:portrait:Object"), true);
        assert.equal(bundleGraph.some((item) => item.bundleName === "ui"), true);
        assert.equal(diagnosticsSnapshot.assetGraph.some((item) => item.assetKey === "asset:ui:portrait:Object"), true);
        assert.equal(diagnosticsSnapshot.bundleGraph.some((item) => item.bundleName === "ui"), true);
        assert.equal(diagnosticsSnapshot.scopeInfos.some((item) => item.id === scope.id), true);
        assert.equal(diagnosticsSnapshot.summary.retainedAssetCount, 1);
    } finally {
        scope.dispose();
        handle?.clear();
    }
}

function testCocosAssetHelperDiagnosticsRetentionApisProxyAssetModule(): void {
    const assetModule = new FLAssetModule();
    const helper = new CocosAssetHelper({ assetModule });

    helper.setDiagnosticsReleasedHistoryRetentionSeconds(12);
    helper.setDiagnosticsMaxReleasedHistoryCount(5);
    helper.setDiagnosticsDefaultIncludeReleasedHistory(false);

    const retentionConfig = helper.getDiagnosticsRetentionConfig();
    assert.equal(retentionConfig.releasedHistoryRetentionSeconds, 12);
    assert.equal(retentionConfig.maxReleasedHistoryCount, 5);
    assert.equal(retentionConfig.defaultIncludeReleasedHistory, false);
}

async function testCocosAssetReleaseBackendUsesAssetRefCount(): Promise<void> {
    const backend = new CocosAssetReleaseBackend();
    let addRefCount = 0;
    let decRefCount = 0;
    const fakeAsset = {
        isValid: true,
        addRef(): void {
            addRefCount++;
        },
        decRef(): void {
            decRefCount++;
        }
    };

    backend.retainAsset(fakeAsset);
    backend.releaseAsset(fakeAsset);
    backend.releaseAsset({ isValid: false, decRef(): void { decRefCount++; } });

    assert.equal(addRefCount, 1);
    assert.equal(decRefCount, 1);
}

async function testCocosAssetReleaseBackendSupportsBundleStrategies(): Promise<void> {
    const originalRemoveBundle = (assetManager as { removeBundle?: (bundle: Object) => void }).removeBundle;
    let removeBundleCount = 0;
    (assetManager as { removeBundle?: (bundle: Object) => void }).removeBundle = (): void => {
        removeBundleCount++;
    };

    try {
        let releaseUnusedCount = 0;
        let releaseAllCount = 0;

        const unusedBackend = new CocosAssetReleaseBackend({ releaseBundleMode: "release-unused" });
        unusedBackend.releaseBundle("battle", {
            releaseUnusedAssets(): void {
                releaseUnusedCount++;
            }
        });

        const removeBackend = new CocosAssetReleaseBackend({ releaseBundleMode: "remove-bundle" });
        removeBackend.releaseBundle("battle", {
            releaseAll(): void {
                releaseAllCount++;
            }
        });

        const preservedResourcesBackend = new CocosAssetReleaseBackend({ releaseBundleMode: "release-all" });
        preservedResourcesBackend.releaseBundle("resources", {
            releaseAll(): void {
                releaseAllCount += 100;
            }
        });

        assert.equal(releaseUnusedCount, 1);
        assert.equal(releaseAllCount, 1);
        assert.equal(removeBundleCount, 1);
    } finally {
        if (originalRemoveBundle) {
            (assetManager as { removeBundle?: (bundle: Object) => void }).removeBundle = originalRemoveBundle;
        } else {
            delete (assetManager as { removeBundle?: (bundle: Object) => void }).removeBundle;
        }
    }
}

async function testBootstrapCocosFrameworkInstallsDefaultAssetReleaseBackend(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    CocosAssetScopeComponent.setDefaultAssetHelper(null);

    try {
        const context = bootstrapCocosFramework({
            uiRoot: { setSiblingIndex(): void {} } as any,
            entityRoot: {} as any,
            uiConfigs: {},
            entityPrefabs: {}
        });

        const backend = (context.assetModule as any)._releaseBackend;
        assert.ok(backend instanceof CocosAssetReleaseBackend);
        assert.ok(context.assetHelper instanceof CocosAssetHelper);
        assert.equal(CocosAssetScopeComponent.defaultAssetHelper, context.assetHelper);
    } finally {
        FLFrameworkLaunch.shutdown();
        CocosAssetScopeComponent.setDefaultAssetHelper(null);
    }
}

async function testCocosAssetHelperBindNodeScopeDisposesOnNodeDestroyed(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const loadedAsset = { id: "node-scope-asset" };
    const helper = new CocosAssetHelper({ assetModule });
    const node = new FakeCocosNode("avatar-node");

    assetHelper.setAssetResult("ui", "avatar", FLAssetHandle.create(loadedAsset, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);
    assetModule.setReleaseBackend(releaseBackend);

    const handle = await assetModule.loadAssetAsync("ui", "avatar", Object);
    try {
        const scope = helper.bindNodeAssetScope(node as any);
        assert.ok(scope);
        assert.equal(helper.bindNodeAssetScope(node as any, false), scope);

        const lease = helper.assignAssetToNode(handle.asset as Object, node as any);
        assert.ok(lease);
        assert.equal(lease!.isReleased, false);
        assert.deepEqual(releaseBackend.operations, ["retainAsset:node-scope-asset"]);

        node.destroy();

        assert.equal(scope!.isDisposed, true);
        assert.equal(lease!.isReleased, true);
        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:node-scope-asset",
            "releaseAsset:node-scope-asset"
        ]);
    } finally {
        handle?.clear();
    }
}

async function testCocosAssetHelperAssignRenderAssetReleasesPreviousLease(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const assetA = { id: "sprite-frame-a" };
    const assetB = { id: "sprite-frame-b" };
    const helper = new CocosAssetHelper({ assetModule });
    const node = new FakeCocosNode("portrait-node");
    const sprite = { spriteFrame: null as Object | null };
    node.setComponent(sprite as unknown as Record<string, unknown>);

    assetHelper.setAssetResult("ui", "portrait-a", FLAssetHandle.create(assetA, 0, null), Object);
    assetHelper.setAssetResult("ui", "portrait-b", FLAssetHandle.create(assetB, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(assetHelper as any);
    assetModule.setReleaseBackend(releaseBackend);

    const handleA = await assetModule.loadAssetAsync("ui", "portrait-a", Object);
    const handleB = await assetModule.loadAssetAsync("ui", "portrait-b", Object);
    try {
        const leaseA = helper.assignRenderAsset(handleA.asset as Object, node as any);
        assert.ok(leaseA);
        assert.equal(sprite.spriteFrame, assetA);
        assert.deepEqual(releaseBackend.operations, ["retainAsset:sprite-frame-a"]);

        const leaseB = helper.assignRenderAsset(handleB.asset as Object, node as any);
        assert.ok(leaseB);
        assert.equal(leaseA!.isReleased, true);
        assert.equal(sprite.spriteFrame, assetB);
        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:sprite-frame-a",
            "releaseAsset:sprite-frame-a",
            "retainAsset:sprite-frame-b"
        ]);

        helper.assignRenderAsset(null, node as any);
        assert.equal(leaseB!.isReleased, true);
        assert.equal(sprite.spriteFrame, null);
        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:sprite-frame-a",
            "releaseAsset:sprite-frame-a",
            "retainAsset:sprite-frame-b",
            "releaseAsset:sprite-frame-b"
        ]);
    } finally {
        handleA?.clear();
        handleB?.clear();
    }
}

async function testCocosAssetHelperLoadRemoteSpriteFrameRegistersDerivedOwnership(): Promise<void> {
    const assetModule = new FLAssetModule();
    const releaseBackend = new TestAssetReleaseBackend();
    const helper = new CocosAssetHelper({ assetModule });
    const originalLoadRemote = assetManager.loadRemote;
    const originalDateNow = Date.now;
    let now = 50_000;
    const remoteImageAsset = new ImageAsset() as ImageAsset & { id?: string };
    remoteImageAsset.id = "remote-image-asset";

    Date.now = (): number => now;
    assetModule.setReleaseBackend(releaseBackend);

    (assetManager as typeof assetManager & {
        loadRemote: (url: string, options: unknown, onComplete?: (error: Error | null, asset: ImageAsset) => void) => void;
    }).loadRemote = (_url: string, options: unknown, onComplete?: (error: Error | null, asset: ImageAsset) => void): void => {
        const callback = typeof options === "function" ? options : onComplete;
        callback?.(null, remoteImageAsset);
    };

    try {
        assetModule.addLoadAssetAgentHelper(helper as any);
        assetModule.setAssetIdleReleaseSeconds(1);

        const spriteFrame = await helper.loadRemoteSpriteFrameAsync("https://cdn.example.com/avatar.png");
        assert.ok(spriteFrame instanceof SpriteFrame);

        const spriteFrameAgain = await helper.loadRemoteSpriteFrameAsync("https://cdn.example.com/avatar.png");
        assert.equal(spriteFrameAgain, spriteFrame);

        const derivedInfo = assetModule.getAssetRecordInfo("runtime::remote-sprite-frame:https://cdn.example.com/avatar.png:SpriteFrame");
        assert.ok(derivedInfo);
        assert.deepEqual(derivedInfo!.parentAssetKeys, ["remote::https://cdn.example.com/avatar.png:"]);

        const parentInfo = assetModule.getAssetRecordInfo("remote::https://cdn.example.com/avatar.png:");
        assert.ok(parentInfo);
        assert.equal(parentInfo!.refCount, 1);

        const node = new FakeCocosNode("remote-avatar");
        const sprite = { spriteFrame: null as Object | null };
        node.setComponent(sprite as unknown as Record<string, unknown>);

        const lease = helper.assignRenderAsset(spriteFrame, node as any);
        assert.ok(lease);
        assert.equal(sprite.spriteFrame, spriteFrame);
        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:remote-image-asset",
            "retainAsset:unknown"
        ]);

        node.destroy();
        assert.equal(lease!.isReleased, true);
        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:remote-image-asset",
            "retainAsset:unknown"
        ]);

        now += 2_000;
        assetModule.update(0, 0);

        const releasedDerivedInfo = assetModule.getAssetRecordInfo("runtime::remote-sprite-frame:https://cdn.example.com/avatar.png:SpriteFrame");
        assert.ok(releasedDerivedInfo);
        assert.equal(releasedDerivedInfo!.asset, null);
        assert.equal(releasedDerivedInfo!.state, FLAssetRecordState.Released);
        assert.equal(releasedDerivedInfo!.isHistoryRecord, true);
        assert.equal(typeof releasedDerivedInfo!.releasedAt, "number");

        const releasedParentInfo = assetModule.getAssetRecordInfo("remote::https://cdn.example.com/avatar.png:");
        assert.ok(releasedParentInfo);
        assert.equal(releasedParentInfo!.refCount, 0);
        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:remote-image-asset",
            "retainAsset:unknown",
            "releaseAsset:unknown"
        ]);

        now += 2_000;
        assetModule.update(0, 0);
        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:remote-image-asset",
            "retainAsset:unknown",
            "releaseAsset:unknown",
            "releaseAsset:remote-image-asset"
        ]);
    } finally {
        Date.now = originalDateNow;
        (assetManager as typeof assetManager & {
            loadRemote: typeof assetManager.loadRemote;
        }).loadRemote = originalLoadRemote;
    }
}

async function testCocosAssetScopeComponentCachesAssetAndReleasesOnDestroy(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const helper = new CocosAssetHelper({ assetModule });
    const node = new FakeCocosNode("scope-component-node");
    const component = new CocosAssetScopeComponent();
    const loadedAsset = { id: "component-cached-asset" };
    let cachedScope: any = null;

    component.node = node as any;
    CocosAssetScopeComponent.setDefaultAssetHelper(helper);

    assetHelper.setAssetResult("ui", "component-asset", FLAssetHandle.create(loadedAsset, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(helper as any);
    assetModule.setReleaseBackend(releaseBackend);

    const handle = await assetModule.loadAssetAsync("ui", "component-asset", Object);
    try {
        const lease = component.cacheAsset(handle.asset as Object, "icon");
        assert.ok(lease);
        cachedScope = component.assetScope;
        assert.equal(cachedScope?.isDisposed, false);
        assert.equal(releaseBackend.operations.length, 1);
        assert.match(releaseBackend.operations[0], /^retainAsset:/);

        (component as any).onDestroy();

        assert.equal(lease!.isReleased, true);
        assert.equal(cachedScope?.isDisposed, true);
        assert.equal(releaseBackend.operations.length, 2);
        assert.match(releaseBackend.operations[0], /^retainAsset:/);
        assert.match(releaseBackend.operations[1], /^releaseAsset:/);
    } finally {
        handle?.clear();
        CocosAssetScopeComponent.setDefaultAssetHelper(null);
    }
}

async function testCocosAssetScopeComponentDisposeScopeIsIdempotent(): Promise<void> {
    const assetModule = new FLAssetModule();
    const assetHelper = new FakeAssetHelper();
    const releaseBackend = new TestAssetReleaseBackend();
    const helper = new CocosAssetHelper({ assetModule });
    const node = new FakeCocosNode("scope-component-manual-node");
    const component = new CocosAssetScopeComponent();
    const loadedAsset = { id: "component-manual-asset" };

    component.node = node as any;
    component.setAssetHelper(helper);

    assetHelper.setAssetResult("ui", "manual-component-asset", FLAssetHandle.create(loadedAsset, 0, null), Object);
    assetModule.addLoadAssetAgentHelper(helper as any);
    assetModule.setReleaseBackend(releaseBackend);

    const handle = await assetModule.loadAssetAsync("ui", "manual-component-asset", Object);
    try {
        const lease = component.cacheAsset(handle.asset as Object, "icon");
        assert.ok(lease);
        assert.equal(component.assetScope?.isDisposed, false);

        assert.equal(component.disposeScope(), true);
        assert.equal(lease!.isReleased, true);
        assert.equal(component.disposeScope(), false);

        assert.deepEqual(releaseBackend.operations, [
            "retainAsset:unknown",
            "releaseAsset:unknown"
        ]);
    } finally {
        handle?.clear();
    }
}

async function testUnityAdapterMissingConfigThrowsFrameworkException(): Promise<void> {
    const uiHelper = new UnityUICtrlHelper({}, () => ({}) as any);
    const entityHelper = new UnityEntityHelper({}, () => ({}) as any);

    assert.throws(() => {
        uiHelper.getUICtrlShowConfig(1001);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Missing Unity UI config mapping/);
        return true;
    });

    assert.throws(() => {
        entityHelper.getConfigByAssetName("hero");
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Missing Unity entity config/);
        return true;
    });
}

async function testCocosAdapterMissingConfigThrowsFrameworkException(): Promise<void> {
    const uiHelper = new CocosUICtrlHelper({});

    assert.throws(() => {
        uiHelper.getUICtrlShowConfig(1001);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Missing Cocos UI config mapping/);
        return true;
    });
}

async function testGodotAdapterMissingConfigThrowsFrameworkException(): Promise<void> {
    const uiHelper = new GodotUICtrlHelper({}, () => ({}) as any);
    const entityHelper = new GodotEntityHelper({}, () => ({}) as any);

    assert.throws(() => {
        uiHelper.getUICtrlShowConfig(1001);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Missing Godot UI config mapping/);
        return true;
    });

    assert.throws(() => {
        entityHelper.getConfigByAssetName("hero");
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Missing Godot entity config/);
        return true;
    });
}

async function testAdapterNetworkCodecInvalidPayloadThrowsFrameworkException(): Promise<void> {
    const codecs = [
        { codec: new CocosJsonNetworkCodec(), pattern: /Unsupported Cocos network payload type/ },
        { codec: new UnityJsonNetworkCodec(), pattern: /Unsupported Unity network payload type/ },
        { codec: new GodotJsonNetworkCodec(), pattern: /Unsupported Godot network payload type/ }
    ];

    for (const item of codecs) {
        assert.throws(() => {
            item.codec.decode(123 as unknown as any);
        }, (error: unknown) => {
            assert.ok(error instanceof FlFrameworkException);
            assert.match((error as Error).message, item.pattern);
            return true;
        });
    }
}

async function testReferencePoolInvalidArgsThrowFrameworkException(): Promise<void> {
    assert.throws(() => {
        ReferencePool.release(null as any);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Reference is invalid/);
        return true;
    });

    assert.throws(() => {
        ReferencePool.getReferenceCollection(null as unknown as Constructor<any>);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /ReferenceType is invalid/);
        return true;
    });
}

async function testGenericVariableInvalidAccessThrowsFrameworkException(): Promise<void> {
    const variable = new TestVariable();

    assert.throws(() => {
        void variable.type;
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Value is invalid/);
        return true;
    });

    assert.throws(() => {
        variable.toString();
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Value is invalid/);
        return true;
    });
}

async function testProtobufHandlersInvalidPayloadThrowFrameworkException(): Promise<void> {
    const receiveHeaderHandler = new ProtobufMessageReceiveHeaderHandler();
    const sendHandler = new ProtobufMessageSendHandler();
    const sendStream = new NetSendStream();

    assert.throws(() => {
        receiveHeaderHandler.handler(123 as unknown as any);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Unsupported protobuf packet data type/);
        return true;
    });

    sendStream.setNetData("invalid-body" as unknown as any);
    assert.throws(() => {
        sendHandler.handler(sendStream, {
            messageId: 1001,
            getRpcCallId: () => 1
        } as NetRequestObject);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Protobuf message body must be binary data/);
        return true;
    });
}

async function testProtobufHelperMatchesCocosNamingConvention(): Promise<void> {
    const helper = new ProtobufNetworkChannelHelper();
    const pbJson = {
        nested: {
            MessageEnum: {
                values: {
                    CMD_CREATE_ACTOR_RQ: 1102,
                    CMD_BAG_GOODS_LIST_PUSH: 1499
                }
            },
            CreateActorRq: {
                fields: {}
            },
            CreateActorRs: {
                fields: {}
            },
            SyncBagGoodsListPushRs: {
                fields: {}
            }
        }
    } as any;

    helper.initProtocol(pbJson);

    assert.equal(helper.getMessageEnumNameByCmd(1102), "CMD_CREATE_ACTOR_RQ");
    assert.equal(helper.getMessageNameByCmd(1102), "CreateActorRq");
    assert.equal(helper.getMessageNameByCmd(1102, true), "CreateActorRs");
    assert.equal(helper.getMessageNameByCmd(1499, true), "SyncBagGoodsListPushRs");
    assert.equal(helper.resolveReceiveMessageType(1102, 1), NetMessageType.Response);
    assert.equal(helper.resolveReceiveMessageType(1499, 0), NetMessageType.Push);
    assert.equal(helper.resolveReceiveMessageType(1102, 0), NetMessageType.Unknown);
}

async function testProtobufHeaderHandlerParsesPacketFields(): Promise<void> {
    const handler = new ProtobufMessageReceiveHeaderHandler();
    const body = new Uint8Array([1, 2, 3, 4]);
    const packet = createProtobufPacket(1102, 77, 901, body, true);

    const result = handler.handler(packet);

    assert.equal(result, true);
    assert.equal(handler.isCompressed, true);
    assert.equal(handler.msgLength, body.length);
    assert.equal(handler.id, 1102);
    assert.equal(handler.sequence, 77);
    assert.equal(handler.rpcCallId, 77);
    assert.equal(handler.errorCode, 901);
    assert.deepEqual(Array.from(handler.bodyData as Uint8Array), Array.from(body));
}

async function testProtobufHelperDeserializeHeaderResolvesMessageTypeFromRealPacket(): Promise<void> {
    const helper = new ProtobufNetworkChannelHelper();
    const channel = new TestNetChannel(71, createMockNetChannelHelper(), 100);
    const pbJson = {
        nested: {
            MessageEnum: {
                values: {
                    CMD_CREATE_ACTOR_RQ: 1102,
                    CMD_BAG_GOODS_LIST_PUSH: 1499
                }
            },
            CreateActorRq: { fields: {} },
            CreateActorRs: { fields: {} },
            SyncBagGoodsListPushRs: { fields: {} }
        }
    } as any;

    helper.init(channel);
    helper.initProtocol(pbJson);

    const responsePacket = createProtobufPacket(1102, 5, 0, new Uint8Array());
    const pushPacket = createProtobufPacket(1499, 0, 0, new Uint8Array());

    assert.equal(helper.deserializeMessageHeader(responsePacket), true);
    assert.equal(channel.messageReceiveHeaderHandler.messageType, NetMessageType.Response);
    assert.equal(channel.messageReceiveHeaderHandler.sequence, 5);

    assert.equal(helper.deserializeMessageHeader(pushPacket), true);
    assert.equal(channel.messageReceiveHeaderHandler.messageType, NetMessageType.Push);
    assert.equal(channel.messageReceiveHeaderHandler.sequence, 0);
}

async function testProtobufHelperDeserializeMessageBodyBackfillsHeaderErrorCode(): Promise<void> {
    const helper = new ProtobufNetworkChannelHelper();
    const channel = new TestNetChannel(72, createMockNetChannelHelper(), 100);
    const pbJson = {
        nested: {
            MessageEnum: {
                values: {
                    CMD_CREATE_ACTOR_RQ: 1102
                }
            },
            CreateActorRq: {
                fields: {
                    name: { type: "string", id: 1 }
                }
            },
            CreateActorRs: {
                fields: {
                    actorId: { type: "uint32", id: 1 }
                }
            }
        }
    } as any;

    helper.init(channel);
    helper.initProtocol(pbJson);

    const body = new Uint8Array([8, 123]);
    const responseObject = NetResponseObject.create();
    responseObject.messageId = 1102;
    responseObject.setErrorCode(404);

    try {
        const result = helper.deserializeMessageBody(body, responseObject);
        assert.equal(result, true);
        assert.deepEqual(responseObject.messageData, { actorId: 123, errorCode: 404 });
    } finally {
        ReferencePool.release(responseObject);
    }
}

async function testProtobufHelperDeserializeMessageBodyKeepsBodyErrorCode(): Promise<void> {
    const helper = new ProtobufNetworkChannelHelper();
    const channel = new TestNetChannel(73, createMockNetChannelHelper(), 100);
    const pbJson = {
        nested: {
            MessageEnum: {
                values: {
                    CMD_CREATE_ACTOR_RQ: 1102
                }
            },
            CreateActorRq: {
                fields: {
                    name: { type: "string", id: 1 }
                }
            },
            CreateActorRs: {
                fields: {
                    actorId: { type: "uint32", id: 1 },
                    errorCode: { type: "uint32", id: 2 }
                }
            }
        }
    } as any;

    helper.init(channel);
    helper.initProtocol(pbJson);

    const body = new Uint8Array([8, 123, 16, 7]);
    const responseObject = NetResponseObject.create();
    responseObject.messageId = 1102;
    responseObject.setErrorCode(404);

    try {
        const result = helper.deserializeMessageBody(body, responseObject);
        assert.equal(result, true);
        assert.deepEqual(responseObject.messageData, { actorId: 123, errorCode: 7 });
    } finally {
        ReferencePool.release(responseObject);
    }
}

async function testProtobufSendHandlerWritesLegacyCompatibleHeader(): Promise<void> {
    const sendHandler = new ProtobufMessageSendHandler();
    const sendStream = new NetSendStream();
    const body = new Uint8Array([8, 1, 18, 3]);
    sendStream.setNetData(body);

    const result = sendHandler.handler(sendStream, {
        getRpcCallId: () => 33,
        messageId: 1102
    } as NetRequestObject);

    const packet = new Uint8Array(sendStream.getNetData() as ArrayBuffer);
    const view = new DataView(packet.buffer, packet.byteOffset, packet.byteLength);

    assert.equal(result, true);
    assert.equal(view.getUint8(0), 0);
    assert.equal(view.getInt32(1, false), body.length);
    assert.equal(view.getInt16(5, false), 1102);
    assert.equal(view.getInt32(7, false), 33);
    assert.equal(view.getInt32(11, false), 0);
    assert.deepEqual(Array.from(packet.slice(15)), Array.from(body));
}

async function testProtobufHelperDeserializeMessageBodyThrowsWhenResponseTypeMissing(): Promise<void> {
    const helper = new ProtobufNetworkChannelHelper();
    const channel = new TestNetChannel(74, createMockNetChannelHelper(), 100);
    const pbJson = {
        nested: {
            MessageEnum: {
                values: {
                    CMD_CREATE_ACTOR_RQ: 1102
                }
            },
            CreateActorRq: {
                fields: {}
            }
        }
    } as any;

    helper.init(channel);
    helper.initProtocol(pbJson);

    const responseObject = NetResponseObject.create();
    responseObject.messageId = 1102;

    try {
        assert.throws(() => {
            helper.deserializeMessageBody(new Uint8Array(), responseObject);
        }, (error: unknown) => {
            assert.ok(error instanceof FlFrameworkException);
            assert.match((error as Error).message, /Can not find protobuf message type CreateActorRs/);
            return true;
        });
    } finally {
        ReferencePool.release(responseObject);
    }
}

async function testTypeNamePairInvalidArgsThrowFrameworkException(): Promise<void> {
    assert.throws(() => {
        new TypeNamePair(null as unknown as Constructor<any>);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /type is null/);
        return true;
    });

    const pair = new TypeNamePair(TestVariable as unknown as Constructor<any>);
    (pair as any)._type = null;
    assert.throws(() => {
        pair.toString();
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /Type is invalid/);
        return true;
    });
}

async function testAsyncTaskQueueInvalidConcurrencyThrowsFrameworkException(): Promise<void> {
    const queue = FLAsyncTaskQueue.create("invalid-concurrency");
    try {
        assert.throws(() => {
            queue.maxConcurrentTasks = 0;
        }, (error: unknown) => {
            assert.ok(error instanceof FlFrameworkException);
            assert.match((error as Error).message, /maxConcurrentTasks must be greater than 0/);
            return true;
        });
    } finally {
        ReferencePool.release(queue);
    }
}

async function testMessageDecoratorInvalidDescriptorThrowsFrameworkException(): Promise<void> {
    const decorator = message(1001);
    assert.throws(() => {
        decorator({}, "brokenMethod", { value: 123 } as TypedPropertyDescriptor<any>);
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /message decorator can only be applied to methods/);
        return true;
    });
}

async function testCheckSuperCallThrowsFrameworkException(): Promise<void> {
    class BaseClass {
        public execute(): void {
        }
    }

    class ChildClass extends BaseClass {
        public override execute(): void {
        }
    }

    const descriptor = Object.getOwnPropertyDescriptor(ChildClass.prototype, "execute")!;
    assert.ok(descriptor);
    CheckSuperCall(ChildClass.prototype, "execute", descriptor);
    Object.defineProperty(ChildClass.prototype, "execute", descriptor);

    assert.throws(() => {
        new ChildClass().execute();
    }, (error: unknown) => {
        assert.ok(error instanceof FlFrameworkException);
        assert.match((error as Error).message, /super\.execute\(\) must be called/);
        return true;
    });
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
    }, /UnityAssetHelper .* ui\/ui/);
}

async function testUnityAssetReleaseBackendSupportsPartialBridgeHooks(): Promise<void> {
    const operations: string[] = [];
    const backend = new UnityAssetReleaseBackend({
        bridge: {
            retainAsset(asset) {
                operations.push(`retainAsset:${(asset as { id?: string }).id ?? "unknown"}`);
            },
            releaseBundle(bundleName) {
                operations.push(`releaseBundle:${bundleName}`);
            }
        }
    });

    backend.retainAsset({ id: "unity-hero" });
    backend.releaseAsset({ id: "unity-hero" });
    backend.retainBundle("ui", { id: "ui-bundle" });
    backend.releaseBundle("ui", { id: "ui-bundle" });

    assert.deepEqual(operations, [
        "retainAsset:unity-hero",
        "releaseBundle:ui"
    ]);
}

async function testBindUnityFrameworkAdaptersInstallsAssetReleaseBackend(): Promise<void> {
    FLFrameworkLaunch.shutdown();

    try {
        const assetHelper = new UnityAssetHelper({ bridge: {} });
        const uiHelper = new UnityUICtrlHelper({}, () => ({}) as any);
        const entityHelper = new UnityEntityHelper({}, () => ({}) as any);
        const backend = new UnityAssetReleaseBackend();

        bindUnityFrameworkAdapters({
            assetHelper,
            assetReleaseBackend: backend,
            entityHelper,
            uiCtrlHelper: uiHelper
        });

        const assetModule = FLFrameworkLaunch.getModule(FLAssetModule) as any;
        assert.equal(assetModule._releaseBackend, backend);
    } finally {
        FLFrameworkLaunch.shutdown();
    }
}

async function testBootstrapCocosFrameworkCreatesCommercialUiGroups(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    CocosAssetScopeComponent.setDefaultAssetHelper(null);

    try {
        const context = bootstrapCocosFramework({
            uiRoot: { setSiblingIndex(): void {} } as any,
            hudRoot: { setSiblingIndex(): void {} } as any,
            popupRoot: { setSiblingIndex(): void {} } as any,
            overlayRoot: { setSiblingIndex(): void {} } as any,
            toastRoot: { setSiblingIndex(): void {} } as any,
            entityRoot: {} as any,
            uiConfigs: {},
            entityPrefabs: {}
        });

        assert.equal(context.uiModule.uiGroupCount, 5);
        assert.equal(context.uiModule.hasUIGroup("Page"), true);
        assert.equal(context.uiModule.hasUIGroup("HUD"), true);
        assert.equal(context.uiModule.hasUIGroup("Popup"), true);
        assert.equal(context.uiModule.hasUIGroup("Overlay"), true);
        assert.equal(context.uiModule.hasUIGroup("Toast"), true);
    } finally {
        FLFrameworkLaunch.shutdown();
        CocosAssetScopeComponent.setDefaultAssetHelper(null);
    }
}

async function testBootstrapCocosFrameworkAutoCreatesAndExposesUICamera(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    CocosAssetScopeComponent.setDefaultAssetHelper(null);

    try {
        const runtimeRoot = new CocosNode("RuntimeRoot");
        const canvasRoot = createShimCanvasRoot("CanvasRoot");
        const pageRoot = new CocosNode("PageRoot");
        const hudRoot = new CocosNode("HUDRoot");
        const popupRoot = new CocosNode("PopupRoot");
        const overlayRoot = new CocosNode("OverlayRoot");
        const toastRoot = new CocosNode("ToastRoot");

        runtimeRoot.addChild(canvasRoot);
        canvasRoot.addChild(pageRoot);
        canvasRoot.addChild(hudRoot);
        canvasRoot.addChild(popupRoot);
        canvasRoot.addChild(overlayRoot);
        canvasRoot.addChild(toastRoot);

        const context = bootstrapCocosFramework({
            uiRoot: pageRoot as any,
            hudRoot: hudRoot as any,
            popupRoot: popupRoot as any,
            overlayRoot: overlayRoot as any,
            toastRoot: toastRoot as any,
            entityRoot: {} as any,
            uiConfigs: {},
            entityPrefabs: {}
        });

        const canvas = canvasRoot.getComponent(CocosCanvas);
        assert.ok(context.uiCamera instanceof CocosCamera);
        assert.equal(getCocosFrameworkUICamera(context), context.uiCamera);
        assert.equal(canvas?.cameraComponent, context.uiCamera);
        assert.equal(context.uiCamera?.priority, 100);
        assert.equal(context.uiCamera?.visibility, CocosLayers.BitMask.UI_2D);
        assert.equal(runtimeRoot.getChildByName("UICamera")?.getComponent(CocosCamera), context.uiCamera);
    } finally {
        FLFrameworkLaunch.shutdown();
        CocosAssetScopeComponent.setDefaultAssetHelper(null);
    }
}

async function testCocosUiFreezeBackendCreatesHostAndRestoresTargetNode(): Promise<void> {
    const createFakeNode = (name: string) => {
        const node = {
            active: true,
            children: [] as any[],
            destroyed: false,
            name,
            parent: null as any,
            destroy(): void {
                this.destroyed = true;
            },
            removeFromParent(): void {
                if (Array.isArray(this.parent?.children)) {
                    const index = this.parent.children.indexOf(this);
                    if (index >= 0) {
                        this.parent.children.splice(index, 1);
                    }
                }
                this.parent = null;
            },
            setParent(parent: any): void {
                this.removeFromParent();
                this.parent = parent;
                if (Array.isArray(parent?.children)) {
                    parent.children.push(this);
                }
            }
        };
        return node;
    };
    const overlayRoot = createFakeNode("OverlayRoot");
    const freezeRoot = createFakeNode("FreezeRoot");
    freezeRoot.setParent(overlayRoot);
    const targetNode = createFakeNode("PageNode");
    let releaseCount = 0;

    const backend = new CocosUIFreezeBackend({
        freezeRoot: freezeRoot as any,
        hostParent: overlayRoot as any,
        displayFactory(request) {
            return {
                displayNode: createFakeNode(`Freeze:${request.sessionKey}`) as any,
                release() {
                    releaseCount++;
                }
            };
        }
    });

    const fakeCtrl = {
        UIID: 5101,
        uiHandler: targetNode
    } as any;
    const request = {
        sessionKey: "5101:Page:Popup",
        uiCtrl: fakeCtrl,
        targetLayer: UILayerName.Page,
        sourceLayers: ["Popup"]
    } as any;

    const capability = backend.getCapability(request);
    assert.equal(capability.supported, true);
    assert.equal(capability.mode, "screenshot");

    const session = backend.createSession(request) as any;
    assert.ok(session);
    assert.ok(backend.freezeRoot);
    assert.equal((backend.freezeRoot as any).parent, overlayRoot);
    assert.equal(targetNode.active, false);
    assert.equal(session.displayNode.parent, backend.freezeRoot);

    backend.releaseSession(session);

    assert.equal(releaseCount, 1);
    assert.equal(targetNode.active, true);
    assert.equal(session.displayNode.parent, null);
}

async function testBootstrapCocosFrameworkInstallsDefaultUiFreezeBackend(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    CocosAssetScopeComponent.setDefaultAssetHelper(null);

    try {
        const context = bootstrapCocosFramework({
            uiRoot: { setSiblingIndex(): void {} } as any,
            overlayRoot: { setSiblingIndex(): void {} } as any,
            entityRoot: {} as any,
            uiConfigs: {},
            entityPrefabs: {}
        });

        assert.ok(context.uiModule.getFreezeBackend() instanceof CocosUIFreezeBackend);
    } finally {
        FLFrameworkLaunch.shutdown();
        CocosAssetScopeComponent.setDefaultAssetHelper(null);
    }
}

async function testBootstrapCocosFrameworkAllowsDisablingDefaultUiFreezeBackend(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    CocosAssetScopeComponent.setDefaultAssetHelper(null);

    try {
        const context = bootstrapCocosFramework({
            uiRoot: { setSiblingIndex(): void {} } as any,
            entityRoot: {} as any,
            uiConfigs: {},
            entityPrefabs: {},
            uiFreezeBackend: null
        });

        assert.equal(context.uiModule.getFreezeBackend(), null);
    } finally {
        FLFrameworkLaunch.shutdown();
        CocosAssetScopeComponent.setDefaultAssetHelper(null);
    }
}

async function testBootstrapUnityFrameworkWiresFrameworkModulesAndGroups(): Promise<void> {
    FLFrameworkLaunch.shutdown();

    try {
        const uiRoot = { id: "unity-ui-root" };
        const popupRoot = { id: "unity-popup-root" };
        const entityRoot = { id: "unity-entity-root" };
        const assetHelper = new UnityAssetHelper({ bridge: {} });
        const uiHelper = new UnityUICtrlHelper({}, () => ({}) as any);
        const entityHelper = new UnityEntityHelper({}, () => ({}) as any);

        const context = bootstrapUnityFramework({
            assetHelper,
            entityHelper,
            uiCtrlHelper: uiHelper,
            uiGroupOptions: { hostRoot: uiRoot },
            popupGroupOptions: { hostRoot: popupRoot },
            entityGroupRoot: entityRoot,
            networkChannelHelper: createMockNetChannelHelper(),
            networkChannelId: 201,
            networkRpcTimeout: 3456
        });

        assert.equal(context.assetModule.hasLoadAssetAgentHelper(), true);
        assert.equal(context.uiModule.uiGroupCount, 2);
        assert.equal(context.entityModule.entityGroupCount, 1);
        assert.equal(context.networkModule.channelCount, 1);
        assert.equal((context.uiModule.getUIGroup("UI") as any).groupHelper.hostRoot, uiRoot);
        assert.equal((context.uiModule.getUIGroup("Popup") as any).groupHelper.hostRoot, popupRoot);
        assert.equal((context.entityModule.getEntityGroup("Entity") as any).helper.hostRoot, entityRoot);
        assert.equal(context.networkModule.getNetChannel(201) != null, true);
    } finally {
        FLFrameworkLaunch.shutdown();
    }
}

async function testUnityFrameworkDriverBootstrapsUpdatesAndShutsDown(): Promise<void> {
    FLFrameworkLaunch.shutdown();

    try {
        const driver = new UnityFrameworkDriver();
        const assetHelper = new UnityAssetHelper({ bridge: {} });
        const uiHelper = new UnityUICtrlHelper({}, () => ({}) as any);
        const entityHelper = new UnityEntityHelper({}, () => ({}) as any);
        const context = driver.bootstrap({
            assetHelper,
            entityHelper,
            uiCtrlHelper: uiHelper
        });

        LaunchTrackingUpdateModule.updateCount = 0;
        LaunchTrackingDestroyModule.destroyCount = 0;
        FLFrameworkLaunch.getModule(LaunchTrackingUpdateModule);
        FLFrameworkLaunch.getModule(LaunchTrackingDestroyModule);

        driver.update(0.25);
        assert.equal(driver.hasBootstrapped, true);
        assert.equal(driver.context, context);
        assert.equal(LaunchTrackingUpdateModule.updateCount, 1);

        driver.shutdown();
        assert.equal(driver.hasBootstrapped, false);
        assert.equal(driver.context, null);
        assert.equal(LaunchTrackingDestroyModule.destroyCount, 1);
    } finally {
        FLFrameworkLaunch.shutdown();
    }
}

async function testBootstrapCocosFrameworkRejectsDuplicateBootstrapWithoutShutdown(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    CocosAssetScopeComponent.setDefaultAssetHelper(null);

    try {
        bootstrapCocosFramework({
            uiRoot: { setSiblingIndex(): void {} } as any,
            entityRoot: {} as any,
            uiConfigs: {},
            entityPrefabs: {}
        });

        assert.throws(() => {
            bootstrapCocosFramework({
                uiRoot: { setSiblingIndex(): void {} } as any,
                entityRoot: {} as any,
                uiConfigs: {},
                entityPrefabs: {}
            });
        }, (error: unknown) => {
            assert.ok(error instanceof FlFrameworkException);
            assert.match((error as Error).message, /Re-bootstrap requires FLFrameworkLaunch\.shutdown\(\) first/);
            return true;
        });
    } finally {
        FLFrameworkLaunch.shutdown();
        CocosAssetScopeComponent.setDefaultAssetHelper(null);
    }
}

async function testBootstrapCocosFrameworkRejectsDuplicateUiGroupNamesWithoutDirtyState(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    CocosAssetScopeComponent.setDefaultAssetHelper(null);

    try {
        assert.throws(() => {
            bootstrapCocosFramework({
                uiRoot: { setSiblingIndex(): void {} } as any,
                entityRoot: {} as any,
                uiConfigs: {},
                entityPrefabs: {},
                uiGroupName: "Main",
                popupGroupName: "Main"
            });
        }, (error: unknown) => {
            assert.ok(error instanceof FlFrameworkException);
            assert.match((error as Error).message, /must be unique/);
            return true;
        });

        const assetModule = FLFrameworkLaunch.getModule(FLAssetModule);
        const uiModule = FLFrameworkLaunch.getModule(UIModule);
        const entityModule = FLFrameworkLaunch.getModule(EntityModule);
        const networkModule = FLFrameworkLaunch.getModule(NetworkModule);

        assert.equal(assetModule.hasLoadAssetAgentHelper(), false);
        assert.equal(uiModule.uiGroupCount, 0);
        assert.equal(entityModule.entityGroupCount, 0);
        assert.equal(networkModule.channelCount, 0);
        assert.equal(CocosAssetScopeComponent.defaultAssetHelper, null);
    } finally {
        FLFrameworkLaunch.shutdown();
        CocosAssetScopeComponent.setDefaultAssetHelper(null);
    }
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

async function testGodotResourceLoaderAssetBridgeLoadsPackedScene(): Promise<void> {
    (ResourceLoader as unknown as { __clear?: () => void }).__clear?.();
    const packedScene = new PackedScene(() => new GodotControl("MainPanel"));
    (ResourceLoader as unknown as { __setResource?: (path: string, resource: Object) => void }).__setResource?.("res://ui/main_panel.tscn", packedScene);
    const bridge = new GodotResourceLoaderAssetBridge({ validateExists: true });

    const prefab = await bridge.loadPrefab({
        packageName: "resources",
        assetPath: "ui/main_panel",
        logicalAddress: "resources/ui/main_panel",
        cacheKey: "resources_ui/main_panel",
        sourceBundleName: "resources",
        sourceAssetName: "ui/main_panel",
        operation: "prefab",
        resourceKey: "res://ui/main_panel.tscn"
    });
    const handle = instantiateGodotNativeNode(prefab);

    assert.equal(prefab, packedScene);
    assert.equal(isGodotNativeNodeHandle(handle), true);
    assert.equal(handle.node.name, "MainPanel");
}

async function testDefaultGodotAssetAddressResolverNormalizesDuplicatePackagePrefix(): Promise<void> {
    const resolver = new DefaultGodotAssetAddressResolver();
    const normalized = resolver.resolve({
        bundleName: "entity",
        assetName: "entity/hero",
        operation: "prefab"
    });

    assert.equal(normalized.assetPath, "hero");
    assert.equal(normalized.logicalAddress, "entity/hero");
    assert.equal(normalized.cacheKey, "entity_hero");
    assert.equal(normalized.resourceKey, "entity/hero");

    const legacy = new DefaultGodotAssetAddressResolver({ stripPackagePrefixFromAssetPath: false }).resolve({
        bundleName: "entity",
        assetName: "entity/hero",
        operation: "prefab"
    });

    assert.equal(legacy.assetPath, "entity/hero");
    assert.equal(legacy.resourceKey, "entity/entity/hero");
}

async function testGodotAssetReleaseBackendSupportsBridgeAndBindOptions(): Promise<void> {
    const operations: string[] = [];
    const directBackend = new GodotAssetReleaseBackend({
        retainAsset(asset) {
            operations.push(`retainAsset:${(asset as { id?: string }).id ?? "unknown"}`);
        },
        releaseAsset(asset) {
            operations.push(`releaseAsset:${(asset as { id?: string }).id ?? "unknown"}`);
        },
        retainBundle(bundleName) {
            operations.push(`retainBundle:${bundleName}`);
        },
        releaseBundle(bundleName) {
            operations.push(`releaseBundle:${bundleName}`);
        }
    });

    directBackend.retainAsset({ id: "godot-hero" });
    directBackend.releaseAsset({ id: "godot-hero" });
    directBackend.retainBundle("battle", { id: "battle-bundle" });
    directBackend.releaseBundle("battle", { id: "battle-bundle" });

    assert.deepEqual(operations, [
        "retainAsset:godot-hero",
        "releaseAsset:godot-hero",
        "retainBundle:battle",
        "releaseBundle:battle"
    ]);

    FLFrameworkLaunch.shutdown();
    try {
        const assetHelper = new GodotAssetHelper({ bridge: {} });
        const uiHelper = new GodotUICtrlHelper({}, () => ({}) as any);
        const entityHelper = new GodotEntityHelper({}, () => ({}) as any);

        bindGodotFrameworkAdapters({
            assetHelper,
            assetReleaseBackendOptions: {
                bridge: {
                    releaseAsset() {
                    }
                }
            },
            entityHelper,
            uiCtrlHelper: uiHelper
        });

        const assetModule = FLFrameworkLaunch.getModule(FLAssetModule) as any;
        assert.ok(assetModule._releaseBackend instanceof GodotAssetReleaseBackend);
    } finally {
        FLFrameworkLaunch.shutdown();
    }
}

async function testBootstrapGodotFrameworkWiresFrameworkModulesAndGroups(): Promise<void> {
    FLFrameworkLaunch.shutdown();

    try {
        const uiRoot = { id: "godot-ui-root" };
        const popupRoot = { id: "godot-popup-root" };
        const entityRoot = { id: "godot-entity-root" };
        const assetHelper = new GodotAssetHelper({ bridge: {} });
        const uiHelper = new GodotUICtrlHelper({}, () => ({}) as any);
        const entityHelper = new GodotEntityHelper({}, () => ({}) as any);

        const context = bootstrapGodotFramework({
            assetHelper,
            entityHelper,
            uiCtrlHelper: uiHelper,
            uiGroupOptions: { hostRoot: uiRoot },
            popupGroupOptions: { hostRoot: popupRoot },
            entityGroupRoot: entityRoot,
            networkChannelHelper: createMockNetChannelHelper(),
            networkChannelId: 301,
            networkRpcTimeout: 4567
        });

        assert.equal(context.assetModule.hasLoadAssetAgentHelper(), true);
        assert.equal(context.uiModule.uiGroupCount, 5);
        assert.equal(context.entityModule.entityGroupCount, 1);
        assert.equal(context.networkModule.channelCount, 1);
        assert.equal(context.profilerModule, null);
        assert.equal((context.uiModule.getUIGroup("Page") as any).groupHelper.hostRoot, uiRoot);
        assert.equal((context.uiModule.getUIGroup("HUD") as any).groupHelper.hostRoot, uiRoot);
        assert.equal((context.uiModule.getUIGroup("Popup") as any).groupHelper.hostRoot, popupRoot);
        assert.equal((context.uiModule.getUIGroup("Overlay") as any).groupHelper.hostRoot, popupRoot);
        assert.equal((context.uiModule.getUIGroup("Toast") as any).groupHelper.hostRoot, popupRoot);
        assert.equal((context.entityModule.getEntityGroup("Entity") as any).helper.hostRoot, entityRoot);
        assert.equal(context.networkModule.getNetChannel(301) != null, true);
    } finally {
        FLFrameworkLaunch.shutdown();
    }
}

async function testBootstrapGodotFrameworkSupportsMultipleEntityGroups(): Promise<void> {
    FLFrameworkLaunch.shutdown();

    try {
        const battleRoot = { id: "BattleUnitRoot" };
        const projectileRoot = { id: "ProjectileRoot" };
        const effectRoot = { id: "EffectRoot" };
        const assetHelper = new GodotAssetHelper({ bridge: {} });
        const uiHelper = new GodotUICtrlHelper({}, () => ({}) as any);
        const entityHelper = new GodotEntityHelper({}, () => ({}) as any);

        const context = bootstrapGodotFramework({
            assetHelper,
            entityHelper,
            uiCtrlHelper: uiHelper,
            entityGroups: [
                { name: "BattleUnit", root: battleRoot, instanceCapacity: 8 },
                { name: "Projectile", root: projectileRoot, instanceExpireTime: 12 },
                { name: "Effect", helper: new GodotEntityGroupHelper(effectRoot) }
            ]
        });

        assert.equal(context.entityModule.entityGroupCount, 3);
        assert.equal((context.entityModule.getEntityGroup("BattleUnit") as any).helper.hostRoot, battleRoot);
        assert.equal((context.entityModule.getEntityGroup("Projectile") as any).helper.hostRoot, projectileRoot);
        assert.equal((context.entityModule.getEntityGroup("Effect") as any).helper.hostRoot, effectRoot);
        assert.equal(context.entityModule.getEntityGroup("BattleUnit")?.instanceCapacity, 8);
        assert.equal(context.entityModule.getEntityGroup("Projectile")?.instanceExpireTime, 12);
    } finally {
        FLFrameworkLaunch.shutdown();
    }
}

async function testGodotFrameworkDriverBootstrapsUpdatesAndShutsDown(): Promise<void> {
    FLFrameworkLaunch.shutdown();

    try {
        const driver = new GodotFrameworkDriver();
        const assetHelper = new GodotAssetHelper({ bridge: {} });
        const uiHelper = new GodotUICtrlHelper({}, () => ({}) as any);
        const entityHelper = new GodotEntityHelper({}, () => ({}) as any);
        const context = driver.bootstrap({
            assetHelper,
            entityHelper,
            uiCtrlHelper: uiHelper
        });

        LaunchTrackingUpdateModule.updateCount = 0;
        LaunchTrackingDestroyModule.destroyCount = 0;
        FLFrameworkLaunch.getModule(LaunchTrackingUpdateModule);
        FLFrameworkLaunch.getModule(LaunchTrackingDestroyModule);

        driver.update(0.25);
        assert.equal(driver.hasBootstrapped, true);
        assert.equal(driver.context, context);
        assert.equal(LaunchTrackingUpdateModule.updateCount, 1);

        driver.shutdown();
        assert.equal(driver.hasBootstrapped, false);
        assert.equal(driver.context, null);
        assert.equal(LaunchTrackingDestroyModule.destroyCount, 1);
    } finally {
        FLFrameworkLaunch.shutdown();
    }
}

async function testBindGodotFrameworkAdaptersWiresFrameworkModules(): Promise<void> {
    FLFrameworkLaunch.shutdown();

    try {
        const assetHelper = new GodotAssetHelper({ bridge: {} });
        const uiHelper = new GodotUICtrlHelper({}, () => ({}) as any);
        const entityHelper = new GodotEntityHelper({}, () => ({}) as any);
        const backend = new GodotAssetReleaseBackend();

        bindGodotFrameworkAdapters({
            assetHelper,
            assetReleaseBackend: backend,
            entityHelper,
            uiCtrlHelper: uiHelper
        });

        const assetModule = FLFrameworkLaunch.getModule(FLAssetModule) as any;
        const uiModule = FLFrameworkLaunch.getModule(UIModule) as any;
        const entityModule = FLFrameworkLaunch.getModule(EntityModule) as any;
        const objectPoolModule = FLFrameworkLaunch.getModule(FLObjectPoolModule);

        assert.equal(assetModule.hasLoadAssetAgentHelper(), true);
        assert.equal(assetModule._releaseBackend, backend);
        assert.equal(uiModule._assetManager, assetModule);
        assert.equal(uiModule._objectPoolManager, objectPoolModule);
        assert.equal(uiModule._uiCtrlHelper, uiHelper);
        assert.equal(entityModule._assetManager, assetModule);
        assert.equal(entityModule._objectPoolManager, objectPoolModule);
        assert.equal(entityModule._entityHelper, entityHelper);
    } finally {
        FLFrameworkLaunch.shutdown();
    }
}

async function testCreateGodotNetworkChannelRegistersInNetworkModule(): Promise<void> {
    FLFrameworkLaunch.shutdown();

    try {
        const channel = createGodotNetworkChannel(301, createMockNetChannelHelper(), 3456);
        const networkModule = FLFrameworkLaunch.getModule(NetworkModule);

        assert.equal(channel, networkModule.getNetChannel(301));
        assert.equal(networkModule.channelCount, 1);

        assert.throws(() => {
            createGodotNetworkChannel(301, createMockNetChannelHelper(), 3456);
        }, (error: unknown) => {
            assert.ok(error instanceof FlFrameworkException);
            assert.match((error as Error).message, /NetChannel 301 already exists/);
            return true;
        });
    } finally {
        FLFrameworkLaunch.shutdown();
    }
}

async function testGodotUIGroupHelperStoresDepthAndCallsHook(): Promise<void> {
    const depthCalls: string[] = [];
    const hostRoot = { id: "godot-ui-root" };
    const helper = new GodotUIGroupHelper({
        hostRoot,
        setDepth(depth, root) {
            depthCalls.push(`${depth}:${(root as { id?: string } | undefined)?.id ?? "none"}`);
        }
    });

    helper.setDepth(12);

    assert.equal(helper.depth, 12);
    assert.deepEqual(depthCalls, ["12:godot-ui-root"]);
}

async function testGodotUICtrlHelperReparentsCreatedCtrlToHostRoot(): Promise<void> {
    const reparentCalls: Array<Object | null> = [];
    const hostRoot = { id: "ui-root" };
    const handle = {
        reparent(parent: Object | null) {
            reparentCalls.push(parent);
        }
    };
    const helper = new GodotUICtrlHelper({}, () => handle);
    const uiGroup = {
        groupHelper: new GodotUIGroupHelper({ hostRoot })
    } as any;

    const ctrl = helper.createUICtrl(handle, uiGroup, {}, { prefabPath: "ui/main/window" } as any);

    assert.equal((ctrl as { uiHandler?: Object }).uiHandler, handle);
    assert.deepEqual(reparentCalls, [hostRoot]);
}

async function testGodotUICtrlHelperDefaultsToPackedSceneNativeNode(): Promise<void> {
    const hostRoot = new GodotControl("ui-root");
    const packedScene = new PackedScene(() => new GodotControl("Window"));
    const helper = new GodotUICtrlHelper({});
    const uiGroup = {
        groupHelper: new GodotUIGroupHelper({ hostRoot })
    } as any;

    const instance = helper.instantiateUICtrl(packedScene) as GodotNativeNodeHandle;
    const ctrl = helper.createUICtrl(instance, uiGroup, {}, { prefabPath: "ui/window" } as any);

    assert.equal(instance.node.get_parent?.(), hostRoot);
    assert.equal((ctrl as { uiHandler?: Object }).uiHandler, instance);

    helper.releaseUICtrl(packedScene, instance);
    assert.equal(instance.node.is_queued_for_deletion?.(), true);
    assert.equal(instance.node.get_parent?.(), null);
}

async function testGodotEntityHelperReparentsCreatedEntityToHostRoot(): Promise<void> {
    const reparentCalls: Array<Object | null> = [];
    const hostRoot = { id: "entity-root" };
    const handle = {
        reparent(parent: Object | null) {
            reparentCalls.push(parent);
        }
    };
    const helper = new GodotEntityHelper({}, () => handle);
    const entityGroup = {
        helper: new GodotEntityGroupHelper(hostRoot)
    } as any;

    const entity = helper.createEntity(handle, entityGroup, {}, { entityAssetName: "hero" } as any);

    assert.equal((entity as { handle?: Object }).handle, handle);
    assert.deepEqual(reparentCalls, [hostRoot]);
}

async function testGodotEntityHelperResolvesMappedGroupHostRoot(): Promise<void> {
    const reparentCalls: Array<Object | null> = [];
    const defaultRoot = { id: "default-root" };
    const battleRoot = { id: "battle-root" };
    const handle = {
        reparent(parent: Object | null) {
            reparentCalls.push(parent);
        }
    };
    const helper = new GodotEntityHelper({}, () => handle);
    const entityGroup = {
        helper: new GodotEntityGroupHelper(defaultRoot, { BattleUnit: battleRoot }),
        name: "BattleUnit"
    } as any;

    helper.createEntity(handle, entityGroup, {}, { entityAssetName: "hero" } as any);

    assert.deepEqual(reparentCalls, [battleRoot]);
}

async function testGodotEntityHelperDefaultsToPackedSceneNativeNode(): Promise<void> {
    const hostRoot = new GodotNode("entity-root");
    const packedScene = new PackedScene(() => new GodotNode("Hero"));
    const helper = new GodotEntityHelper({});
    const entityGroup = {
        helper: new GodotEntityGroupHelper(hostRoot)
    } as any;

    const instance = helper.instantiateEntity(packedScene) as GodotNativeNodeHandle;
    const entity = helper.createEntity(instance, entityGroup, {}, { entityAssetName: "hero" } as any);

    assert.equal(instance.node.get_parent?.(), hostRoot);
    assert.equal((entity as { handle?: Object }).handle, instance);

    helper.releaseEntity(packedScene, instance);
    assert.equal(instance.node.is_queued_for_deletion?.(), true);
    assert.equal(instance.node.get_parent?.(), null);
}

async function testGodotNativeNodeHandleAppliesEntityRuntimeState(): Promise<void> {
    const node = new GodotNode("Hero") as GodotNode & Record<string, unknown>;
    const animationPlayer = new GodotNode("AnimationPlayer") as GodotNode & Record<string, unknown>;
    const playCalls: unknown[][] = [];
    const tweenCalls: unknown[][] = [];
    let stopCount = 0;
    let cuePayload: unknown = null;

    animationPlayer.play = (...args: unknown[]) => {
        playCalls.push(args);
    };
    animationPlayer.stop = () => {
        stopCount++;
    };
    node.playTween = (...args: unknown[]) => {
        tweenCalls.push(args);
    };
    node.connect("fl_cue", (_cueName: string, payload: unknown) => {
        cuePayload = payload;
    });
    node.add_child(animationPlayer);

    const handle = new GodotNativeNodeHandle(node);
    const position = { x: 10, y: 20 };
    const scale = { x: 2, y: 3 };
    const modulate = { r: 1, g: 0.5, b: 0.25, a: 0.75 };

    handle.setVisible(false);
    handle.setPosition(position);
    handle.setScale(scale);
    handle.setZIndex(9);
    handle.setModulate(modulate);
    handle.playAnimation("Run", { customBlend: 0.2, customSpeed: 1.5, fromEnd: true });
    handle.stopAnimation();
    handle.playTween("HitFlash", { duration: 0.25 });
    handle.emitCue("damage", { amount: 7 });
    handle.applyState({ visible: true, rotation: 45, z_index: 11 });

    assert.equal(node.visible, true);
    assert.equal(node.position, position);
    assert.equal(node.rotation, 45);
    assert.equal(node.scale, scale);
    assert.equal(node.z_index, 11);
    assert.equal(node.modulate, modulate);
    assert.deepEqual(playCalls, [["Run", 0.2, 1.5, true]]);
    assert.equal(stopCount, 1);
    assert.deepEqual(tweenCalls, [["HitFlash", { duration: 0.25 }]]);
    assert.deepEqual(cuePayload, { amount: 7 });
}

async function testGodotMaskHelperCreatesVisualAndCloseBinding(): Promise<void> {
    const root = new GodotControl("root");
    const mask = ensureGodotMaskNode(root);
    let closeCount = 0;

    applyGodotMaskVisual(mask, {
        enabled: true,
        blockInput: true,
        color: "#112233",
        opacity: 128
    });
    bindGodotMaskClose(mask, () => {
        closeCount++;
    }, { closeOnMaskTap: true } as any);

    const signal = (mask as unknown as { _signals: Map<string, (event?: unknown) => void> })._signals.get("gui_input");
    signal?.({ pressed: false });

    assert.equal(mask instanceof GodotColorRect, true);
    assert.equal(root.get_child(0), mask);
    assert.equal(mask.mouse_filter, GodotControl.MouseFilter.MOUSE_FILTER_STOP);
    const maskColor = mask.color as { r: number; g: number; b: number };
    assert.equal(Math.round(maskColor.r * 255), 17);
    assert.equal(Math.round(maskColor.g * 255), 34);
    assert.equal(Math.round(maskColor.b * 255), 51);
    assert.equal(closeCount, 1);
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
        { name: "http sync xhr failure resolves failure result", run: testHttpSyncXhrFailureResolvesFailureResult },
        { name: "http dedupe separates different headers", run: testHttpDedupeSeparatesDifferentHeaders },
        { name: "network close emits precise error codes", run: testNetworkCloseErrorCodes },
        { name: "network state tracks lifecycle transitions", run: testNetworkStateTransitions },
        { name: "network module exposes channel state by id", run: testNetworkModuleStateLookup },
        { name: "network module reconnect policy reconnects remote close", run: testNetworkModuleReconnectPolicyReconnectsRemoteClose },
        { name: "network module reconnect policy skips manual close", run: testNetworkModuleReconnectPolicySkipsManualClose },
        { name: "network module cancel reconnect stops queued retry", run: testNetworkModuleCancelReconnectStopsQueuedRetry },
        { name: "network module cancel reconnect stops inflight retry", run: testNetworkModuleCancelReconnectStopsInFlightReconnect },
        { name: "rpc timeout rejects pending async request", run: testRpcTimeoutRejects },
        { name: "send uses notify metadata", run: testSendUsesNotifyMetadata },
        { name: "send async uses request metadata", run: testSendAsyncUsesRequestMetadata },
        { name: "cancelable rpc can be cancelled explicitly", run: testCancelableRpcCanBeCancelledExplicitly },
        { name: "rpc timeout cleans pending request", run: testRpcTimeoutCleansPendingRequest },
        { name: "rpc serialize throw rejects pending request", run: testRpcSerializeThrowRejectsPendingRequest },
        { name: "rpc serialize false rejects pending request", run: testRpcSerializeFalseRejectsPendingRequest },
        { name: "pending rpc rejects when channel closes", run: testPendingRpcRejectedOnClose },
        { name: "explicit response resolves pending rpc", run: testExplicitResponseResolvesPendingRpc },
        { name: "rpc header error rejects pending rpc", run: testRpcHeaderErrorRejectsPendingRpc },
        { name: "rpc body error rejects pending rpc", run: testRpcBodyErrorRejectsPendingRpc },
        { name: "legacy rpcCallId response still resolves pending rpc", run: testLegacyRpcCallIdResponseStillResolvesPendingRpc },
        { name: "push message does not resolve pending rpc", run: testPushMessageDoesNotResolvePendingRpc },
        { name: "late rpc response without pending request is ignored", run: testLateRpcResponseWithoutPendingRequestIsIgnored },
        { name: "heartbeat timeout closes active channel", run: testHeartbeatTimeoutClosesChannel },
        { name: "duplicate connect call returns false while connecting", run: testDuplicateConnectReturnsFalse },
        { name: "active close does not emit network error", run: testActiveCloseDoesNotEmitNetworkError },
        { name: "close cleans up when socket close throws", run: testCloseCleansUpWhenSocketCloseThrows },
        { name: "manual close ignores late socket close event", run: testManualCloseIgnoresLateSocketCloseEvent },
        { name: "manual close ignores late socket error event", run: testManualCloseIgnoresLateSocketErrorEvent },
        { name: "close releases pending send requests", run: testCloseReleasesPendingSendRequests },
        { name: "network channel send counters track queue and success", run: testNetChannelSendCountersTrackQueueAndSuccess },
        { name: "websocket closed send releases request once", run: testWebSocketChannelClosedSendReleasesRequestOnce },
        { name: "deserialize failure releases response object", run: testDeserializeFailureReleasesResponseObject },
        { name: "unregistered message fails before enqueue", run: testUnregisteredMessageFailsBeforeEnqueue },
        { name: "object pool lookup matches type and name consistently", run: testObjectPoolTypeNamePairLookup },
        { name: "ui open failure rolls back pooled instance", run: testUiRollbackOnOpenFailure },
        { name: "ui async load reject clears loading state", run: testUiAsyncLoadRejectClearsLoadingState },
        { name: "ui callback load throw clears loading state", run: testUiCallbackLoadThrowClearsLoadingState },
        { name: "entity show failure rolls back pooled instance", run: testEntityRollbackOnShowFailure },
        { name: "entity load throw clears loading state", run: testEntityLoadThrowClearsLoadingState },
        { name: "entity show async resolves after load", run: testEntityShowAsyncResolvesAfterLoad },
        { name: "entity show async rejects when loading cancelled", run: testEntityShowAsyncRejectsWhenLoadingCancelled },
        { name: "ui create context includes show config", run: testUiCreateContextIncludesShowConfig },
        { name: "ui open options infer ui group from ui kind and pause default", run: testUiOpenOptionsInferUiGroupFromUiKindAndPauseDefault },
        { name: "ui open options merge runtime policies into create context", run: testUiOpenOptionsMergeRuntimePoliciesIntoCreateContext },
        { name: "ui open applies default overlay and toast runtime policies", run: testUiOpenAppliesDefaultOverlayAndToastRuntimePolicies },
        { name: "ui navigation diagnostics expose runtime stacks", run: testUiNavigationDiagnosticsExposeRuntimeStacks },
        { name: "ui duplicate focus existing policy activates loaded ctrl", run: testUiDuplicateFocusExistingPolicyActivatesLoadedCtrl },
        { name: "ui close topmost user closable skips locked overlay", run: testUiCloseTopmostUserClosableSkipsLockedOverlay },
        { name: "ui page navigation apis manage page stack", run: testUiPageNavigationApisManagePageStack },
        { name: "ui popup queue schedules merge expiry and interrupt", run: testUiPopupQueueSchedulesMergeExpiryAndInterrupt },
        { name: "ui stack new creates distinct runtime instances", run: testUiStackNewCreatesDistinctRuntimeInstances },
        { name: "resolve cocos ui close policy prefers runtime context", run: testResolveCocosUIClosePolicyPrefersRuntimeContext },
        { name: "close topmost responsive cocos ui respects priority and trigger", run: testCloseTopmostResponsiveCocosUIRespectsPriorityAndTrigger },
        { name: "ui modal coordinator pauses covered page by popup", run: testUiModalCoordinatorPausesCoveredPageByPopup },
        { name: "ui freeze coordinator creates and releases page session", run: testUiFreezeCoordinatorCreatesAndReleasesPageSession },
        { name: "ui freeze coordinator falls back when backend create fails", run: testUiFreezeCoordinatorFallsBackWhenBackendCreateFails },
        { name: "ui freeze coordinator releases session before closing frozen page", run: testUiFreezeCoordinatorReleasesSessionBeforeClosingFrozenPage },
        { name: "ui open rejects duplicate id", run: testUiOpenRejectsDuplicateId },
        { name: "ui open rejects duplicate loading id", run: testUiOpenRejectsDuplicateLoadingId },
        { name: "entity uses prefab load config for bundle and path", run: testEntityUsesPrefabLoadConfigForBundleAndPath },
        { name: "entity uses mapped cache key for instance pool", run: testEntityUsesMappedCacheKeyForInstancePool },
        { name: "event pool default handler works and releases args", run: testEventPoolDefaultHandlerAndReleaseWithoutSubscribers },
        { name: "event pool queued events continue after no-handler error", run: testEventPoolQueuedEventsContinueAfterNoHandlerError },
        { name: "ui destroy drains recycle queue", run: testUiDestroyDrainsRecycleQueue },
        { name: "ui asset scopes separate instance and session lifecycle", run: testUiAssetScopesSeparateInstanceAndSessionLifecycle },
        { name: "ui close failure still recycles ctrl", run: testUiCloseFailureStillRecyclesCtrl },
        { name: "ui close all continues after failure", run: testUiCloseAllContinuesAfterFailure },
        { name: "ui destroy continues after close failure", run: testUiDestroyContinuesAfterCloseFailure },
        { name: "entity destroy drains recycle queue", run: testEntityDestroyDrainsRecycleQueue },
        { name: "entity asset scopes separate instance and session lifecycle", run: testEntityAssetScopesSeparateInstanceAndSessionLifecycle },
        { name: "entity hide failure still recycles entity", run: testEntityHideFailureStillRecyclesEntity },
        { name: "entity hide all continues after failure", run: testEntityHideAllContinuesAfterFailure },
        { name: "entity destroy continues after hide failure", run: testEntityDestroyContinuesAfterHideFailure },
        { name: "custom logger captures async queue logs", run: testCustomLoggerCaptureFromAsyncQueue },
        { name: "fl logger sinks receive logs without replacing logger", run: testFLLoggerSinksReceiveLogsWithoutReplacingLogger },
        { name: "async queue create resets pooled state", run: testAsyncQueueCreateResetsPooledState },
        { name: "async task data clear resets internal links", run: testAsyncTaskDataClearResetsInternalLinks },
        { name: "mvvm manual dispose cleans subscription indexes", run: testMvvmManualDisposeCleansSubscriptionIndexes },
        { name: "mvvm subscribe array element requires array property", run: testMvvmSubscribeArrayElementRequiresArrayProperty },
        { name: "linked list invalid operations throw framework exception", run: testLinkedListInvalidOperationsThrowFrameworkException },
        { name: "framework linked list clears cached node links", run: testFrameworkLinkedListClearsCachedNodeLinks },
        { name: "object pool keeps explicit zero configs", run: testObjectPoolKeepsExplicitZeroConfigs },
        { name: "event pool handler error does not interrupt other handlers", run: testEventPoolHandlerErrorDoesNotInterruptOtherHandlers },
        { name: "framework multimap remove last value keeps structure valid", run: testFrameworkMultiMapRemoveLastValueKeepsStructureValid },
        { name: "object pool release zero is no-op", run: testObjectPoolReleaseZeroIsNoOp },
        { name: "object pool zero auto release interval disables frame sweep", run: testObjectPoolZeroAutoReleaseIntervalDisablesFrameSweep },
        { name: "object pool release uses sorted candidates", run: testObjectPoolReleaseUsesSortedCandidates },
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
        { name: "procedure diagnostics snapshot tracks running state", run: testProcedureDiagnosticsSnapshotTracksRunningState },
        { name: "procedure initialize requires procedures", run: testProcedureInitializeRequiresProcedures },
        { name: "procedure invalid reinitialize keeps existing fsm", run: testProcedureInvalidReinitializeKeepsExistingFsm },
        { name: "procedure reinitialize destroy failure clears removed fsm state", run: testProcedureReinitializeDestroyFailureClearsRemovedFsmState },
        { name: "procedure destroy failure still resets internal state", run: testProcedureDestroyFailureStillResetsInternalState },
        { name: "framework launch update continues after module failure", run: testFrameworkLaunchUpdateContinuesAfterModuleFailure },
        { name: "framework launch shutdown continues after module failure", run: testFrameworkLaunchShutdownContinuesAfterModuleFailure },
        { name: "framework launch create module rolls back on init failure", run: testFrameworkLaunchCreateModuleRollsBackOnInitFailure },
        { name: "framework launch try get module does not create module", run: testFrameworkLaunchTryGetModuleDoesNotCreateModule },
        { name: "runtime diagnostics captures default state without creating modules", run: testRuntimeDiagnosticsModuleCapturesDefaultStateWithoutCreatingModules },
        { name: "runtime diagnostics captures created modules", run: testRuntimeDiagnosticsModuleCapturesCreatedModules },
        { name: "runtime diagnostics provider failure is captured as issue", run: testRuntimeDiagnosticsProviderFailureIsCapturedAsIssue },
        { name: "runtime diagnostics aggregates provider issues", run: testRuntimeDiagnosticsAggregatesProviderIssues },
        { name: "runtime profiler captures frame stats and logs", run: testRuntimeProfilerCapturesFrameStatsAndLogs },
        { name: "runtime profiler captures timeline and resource attribution", run: testRuntimeProfilerTimelineAndResourceAttribution },
        { name: "runtime profiler trace sink registry dispatches safely", run: testRuntimeProfilerTraceSinkRegistry },
        { name: "runtime profiler captures memory sampler and report", run: testRuntimeProfilerMemorySamplerAndReport },
        { name: "runtime profiler captures framework inspector snapshot", run: testRuntimeProfilerCapturesFrameworkInspectorSnapshot },
        { name: "runtime profiler builds inspector view model", run: testRuntimeProfilerBuildsInspectorViewModel },
        { name: "runtime profiler executes inspector actions and host adapter contract", run: testRuntimeProfilerExecutesInspectorActionsAndHostAdapterContract },
        { name: "runtime profiler default diagnostic bundle sinks", run: testRuntimeProfilerDefaultDiagnosticBundleSinks },
        { name: "runtime profiler enforces monitor policy and sampling interval", run: testRuntimeProfilerMonitorPolicyAndSampling },
        { name: "runtime profiler diagnostic bundle safe export redacts sensitive data", run: testRuntimeProfilerDiagnosticBundleSafeExport },
        { name: "runtime profiler incident lifecycle and export state", run: testRuntimeProfilerIncidentLifecycleAndExportState },
        { name: "runtime profiler exposes self metrics", run: testRuntimeProfilerSelfMetrics },
        { name: "task pool shutdown releases tasks and shuts agents", run: testTaskPoolShutdownReleasesTasksAndShutsAgents },
        { name: "async task chain releases sub task data", run: testAsyncTaskChainReleasesSubTaskData },
        { name: "async task chain propagates sub task output", run: testAsyncTaskChainPropagatesSubTaskOutput },
        { name: "async queue parallel progress supports duplicate names", run: testAsyncQueueParallelProgressSupportsDuplicateNames },
        { name: "async queue register child queue does not override clear", run: testAsyncQueueRegisterChildQueueDoesNotOverrideClear },
        { name: "async queue append queue uses custom weight for progress", run: testAsyncQueueAppendQueueUsesCustomWeightForProgress },
        { name: "async queue clears timeout timer after fast success", run: testAsyncQueueClearsTimeoutTimerAfterFastSuccess },
        { name: "task manager create task uses default priority when omitted", run: testTaskManagerCreateTaskUsesDefaultPriorityWhenOmitted },
        { name: "task manager cancel all tasks alias works", run: testTaskManagerCancelAllTasksAliasWorks },
        { name: "task manager update continues after task failure", run: testTaskManagerUpdateContinuesAfterTaskFailure },
        { name: "task manager cancel all continues after cancel failure", run: testTaskManagerCancelAllContinuesAfterCancelFailure },
        { name: "task manager destroy continues after cancel failure", run: testTaskManagerDestroyContinuesAfterCancelFailure },
        { name: "task manager init requires empty manager", run: testTaskManagerInitRequiresEmptyManager },
        { name: "framework exports task namespace", run: testFrameworkExportsTaskNamespace },
        { name: "framework exports taskInfra namespace", run: testFrameworkExportsTaskInfraNamespace },
        { name: "framework exports storage namespace", run: testFrameworkExportsStorageNamespace },
        { name: "framework exports redDot namespace", run: testFrameworkExportsRedDotNamespace },
        { name: "framework exports guide namespace", run: testFrameworkExportsGuideNamespace },
        { name: "framework exports hot update namespace", run: testFrameworkExportsHotUpdateNamespace },
        { name: "framework exports cocos adapter namespace", run: testFrameworkExportsCocosAdapterNamespace },
        { name: "framework exports unity adapter namespace", run: testFrameworkExportsUnityAdapterNamespace },
        { name: "framework exports godot adapter namespace", run: testFrameworkExportsGodotAdapterNamespace },
        { name: "hot update service predownload activate rollback", run: testHotUpdateServicePreDownloadActivateRollback },
        { name: "hot update service deferred activation does not restart or apply runtime", run: testHotUpdateServiceDeferredActivationDoesNotRestartOrApplyRuntime },
        { name: "hot update release gate preload and activation policy", run: testHotUpdateReleaseGatePreloadAndActivationPolicy },
        { name: "hot update release gate scope and rollback guard", run: testHotUpdateReleaseGateScopeAndRollbackGuard },
        { name: "cocos hot update version store uses history when list files unavailable", run: testCocosHotUpdateVersionStoreUsesHistoryWhenListFilesUnavailable },
        { name: "cocos hot update boot auto rollback", run: testCocosHotUpdateBootAutoRollback },
        { name: "cocos hot update boot filters transient search paths and builds chain", run: testCocosHotUpdateBootFiltersTransientSearchPathsAndBuildsChain },
        { name: "cocos native hot update backend rollback gate skips native manifest check", run: testCocosNativeHotUpdateBackendRollbackGateSkipsNativeManifestCheck },
        { name: "cocos native hot update backend reuses boot version manifest snapshot", run: testCocosNativeHotUpdateBackendReusesBootVersionManifestSnapshot },
        { name: "cocos native hot update backend preload gate uses remote version manifest", run: testCocosNativeHotUpdateBackendPreloadGateUsesRemoteVersionManifest },
        { name: "cocos native hot update backend rollback applies runtime search paths", run: testCocosNativeHotUpdateBackendRollbackAppliesRuntimeSearchPaths },
        { name: "cocos native hot update backend rollback to embedded applies runtime search paths", run: testCocosNativeHotUpdateBackendRollbackToEmbeddedAppliesRuntimeSearchPaths },
        { name: "cocos hot update boot does not rollback to broken previous", run: testCocosHotUpdateBootDoesNotRollbackToBrokenPrevious },
        { name: "cocos js hot update backend rollback gate reads version manifest only", run: testCocosJsHotUpdateBackendRollbackGateReadsVersionManifestOnly },
        { name: "cocos js hot update backend reuses boot version manifest snapshot", run: testCocosJsHotUpdateBackendReusesBootVersionManifestSnapshot },
        { name: "cocos js hot update backend skips force activate project manifest after target active", run: testCocosJsHotUpdateBackendSkipsForceActivateProjectManifestAfterTargetActive },
        { name: "cocos js hot update backend skips force activate project manifest when target slot active", run: testCocosJsHotUpdateBackendSkipsForceActivateProjectManifestWhenTargetSlotActive },
        { name: "cocos js hot update backend skips force activate project manifest when active state matches target", run: testCocosJsHotUpdateBackendSkipsForceActivateProjectManifestWhenActiveStateMatchesTarget },
        { name: "cocos js hot update backend skips preload project manifest when target ready", run: testCocosJsHotUpdateBackendSkipsPreloadProjectManifestWhenTargetReady },
        { name: "cocos js hot update backend downloads and activates changed assets", run: testCocosJsHotUpdateBackendDownloadsAndActivatesChangedAssets },
        { name: "cocos js hot update backend uses native downloader for asset files", run: testCocosJsHotUpdateBackendUsesNativeDownloaderForAssetFiles },
        { name: "cocos js hot update backend resume skips valid temp asset", run: testCocosJsHotUpdateBackendResumeSkipsValidTempAsset },
        { name: "cocos js hot update backend rejects traversal asset path", run: testCocosJsHotUpdateBackendRejectsTraversalAssetPath },
        { name: "cocos js hot update backend repairs committed slot state", run: testCocosJsHotUpdateBackendRepairsCommittedSlotState },
        { name: "cocos js hot update backend retries asset with cache buster after mismatch", run: testCocosJsHotUpdateBackendRetriesAssetWithCacheBusterAfterMismatch },
        { name: "cocos js hot update backend rollback applies runtime search paths", run: testCocosJsHotUpdateBackendRollbackAppliesRuntimeSearchPaths },
        { name: "storage module separates global account and character scopes", run: testStorageModuleSeparatesGlobalAccountAndCharacterScopes },
        { name: "storage module clears scope without touching other scopes", run: testStorageModuleClearsScopeWithoutTouchingOtherScopes },
        { name: "storage module default scope and custom segments", run: testStorageModuleDefaultScopeAndCustomSegments },
        { name: "storage module accepts scope type and scope factories", run: testStorageModuleAcceptsScopeTypeAndScopeFactories },
        { name: "storage module rejects invalid scoped keys", run: testStorageModuleRejectsInvalidScopedKeys },
        { name: "storage backends bridge host storage", run: testStorageBackendsBridgeHostStorage },
        { name: "storage hook backends use project hooks", run: testStorageHookBackendsUseProjectHooks },
        { name: "red dot module uses object keys and rejects duplicate trees", run: testRedDotModuleUsesObjectKeysAndRejectsDuplicateTrees },
        { name: "red dot module refreshes dirty rules and aggregates parents", run: testRedDotModuleRefreshesDirtyRulesAndAggregatesParents },
        { name: "red dot module supports login and schedule triggers", run: testRedDotModuleSupportsLoginAndScheduleTriggers },
        { name: "red dot module supports first seen and server state", run: testRedDotModuleSupportsFirstSeenAndServerState },
        { name: "red dot module keeps rule error visible", run: testRedDotModuleKeepsRuleErrorVisible },
        { name: "red dot module updates diagnostic source without count change", run: testRedDotModuleUpdatesDiagnosticSourceWithoutCountChange },
        { name: "guide module uses object keys and rejects duplicate trees", run: testGuideModuleUsesObjectKeysAndRejectsDuplicateTrees },
        { name: "guide module registers config flow", run: testGuideModuleRegistersConfigFlow },
        { name: "guide module runs actions locks and progress", run: testGuideModuleRunsActionsLocksAndProgress },
        { name: "guide module ignores duplicate step completion", run: testGuideModuleIgnoresDuplicateStepCompletion },
        { name: "guide module ignores duplicate flow finish", run: testGuideModuleIgnoresDuplicateFlowFinish },
        { name: "guide module ignores events during flow finish", run: testGuideModuleIgnoresEventsDuringFlowFinish },
        { name: "guide module finish promise survives immediate destroy", run: testGuideModuleFinishPromiseSurvivesImmediateDestroy },
        { name: "guide module ignores stale async step after cancel", run: testGuideModuleIgnoresStaleAsyncStepAfterCancel },
        { name: "guide module invalidates sorted flow cache", run: testGuideModuleInvalidatesSortedFlowCache },
        { name: "guide module uses trigger events for idle start candidates", run: testGuideModuleUsesTriggerEventsForIdleStartCandidates },
        { name: "guide module waits for events and completes", run: testGuideModuleWaitsForEventsAndCompletes },
        { name: "guide module releases locks on failure skip and destroy", run: testGuideModuleReleasesLocksOnFailureSkipAndDestroy },
        { name: "guide module queues events during active flow", run: testGuideModuleQueuesEventsDuringActiveFlow },
        { name: "guide module limits and clears queued events", run: testGuideModuleLimitsAndClearsQueuedEvents },
        { name: "guide module validates config and registered flows", run: testGuideModuleValidatesConfigAndRegisteredFlows },
        { name: "virtual list controller computes visible range", run: testVirtualListControllerComputesVisibleRange },
        { name: "singleton stores instances per type", run: testSingletonStoresInstancesPerType },
        { name: "asset module scoped cache separates bundles", run: testAssetModuleScopedCacheSeparatesBundles },
        { name: "asset module failed load does not delete other scoped cache", run: testAssetModuleFailedLoadDoesNotDeleteOtherScopedCache },
        { name: "asset module destroy clears cache and helper", run: testAssetModuleDestroyClearsCacheAndHelper },
        { name: "asset module idle release scans in batches", run: testAssetModuleIdleReleaseScansInBatches },
        { name: "bootstrap unity framework wires framework modules and groups", run: testBootstrapUnityFrameworkWiresFrameworkModulesAndGroups },
        { name: "unity framework driver bootstraps updates and shuts down", run: testUnityFrameworkDriverBootstrapsUpdatesAndShutsDown },
        { name: "bootstrap cocos framework rejects duplicate bootstrap without shutdown", run: testBootstrapCocosFrameworkRejectsDuplicateBootstrapWithoutShutdown },
        { name: "bootstrap cocos framework rejects duplicate ui group names without dirty state", run: testBootstrapCocosFrameworkRejectsDuplicateUiGroupNamesWithoutDirtyState },
        { name: "asset module destroy flushes asset and bundle backend release", run: testAssetModuleDestroyFlushesAssetAndBundleBackendRelease },
        { name: "asset module destroy failure still clears internal state", run: testAssetModuleDestroyFailureStillClearsInternalState },
        { name: "asset module ownership retain and release updates record info", run: testAssetModuleOwnershipRetainAndReleaseUpdatesRecordInfo },
        { name: "asset module scope dispose releases tracked leases", run: testAssetModuleScopeDisposeReleasesTrackedLeases },
        { name: "asset module multiple scopes share reference boundary", run: testAssetModuleMultipleScopesShareReferenceBoundary },
        { name: "asset module idle sweep clears unused asset cache", run: testAssetModuleIdleSweepClearsUnusedAssetCache },
        { name: "asset module idle sweep uses timed scan window", run: testAssetModuleIdleSweepUsesTimedScanWindow },
        { name: "asset module idle window keeps backend retain until sweep", run: testAssetModuleIdleWindowKeepsBackendRetainUntilSweep },
        { name: "asset module idle sweep clears unused bundle cache", run: testAssetModuleIdleSweepClearsUnusedBundleCache },
        { name: "asset module bundle release waits for idle window", run: testAssetModuleBundleReleaseWaitsForIdleWindow },
        { name: "asset module bundle default policy uses idle unload by default", run: testAssetModuleBundleDefaultPolicyUsesIdleUnloadByDefault },
        { name: "asset module resources bundle policy always persistent", run: testAssetModuleResourcesBundlePolicyAlwaysPersistent },
        { name: "asset module persistent bundle does not auto unload", run: testAssetModulePersistentBundleDoesNotAutoUnload },
        { name: "asset module manual only bundle can release manually but not automatically", run: testAssetModuleManualOnlyBundleCanReleaseManuallyButNotAutomatically },
        { name: "asset module release bundle blocks active references", run: testAssetModuleReleaseBundleBlocksActiveReferences },
        { name: "asset module release bundle blocks active cached assets", run: testAssetModuleReleaseBundleBlocksActiveCachedAssets },
        { name: "asset module release unused bundles respects policy and dump graph fields", run: testAssetModuleReleaseUnusedBundlesRespectsPolicyAndDumpGraphFields },
        { name: "asset module release unused bundles skips bundles with active cached assets", run: testAssetModuleReleaseUnusedBundlesSkipsBundlesWithActiveCachedAssets },
        { name: "asset module runtime asset release callback runs once after idle sweep", run: testAssetModuleRuntimeAssetReleaseCallbackRunsOnceAfterIdleSweep },
        { name: "asset module replaced runtime asset does not resolve stale object reference", run: testAssetModuleReplacedRuntimeAssetDoesNotResolveStaleObjectReference },
        { name: "asset module get scope info returns owned asset keys", run: testAssetModuleGetScopeInfoReturnsOwnedAssetKeys },
        { name: "asset module dump asset graph includes parent links", run: testAssetModuleDumpAssetGraphIncludesParentLinks },
        { name: "asset module dump bundle graph returns sorted bundle info", run: testAssetModuleDumpBundleGraphReturnsSortedBundleInfo },
        { name: "asset module dump diagnostics snapshot aggregates state", run: testAssetModuleDumpDiagnosticsSnapshotAggregatesState },
        { name: "asset module budget status and low memory cleanup", run: testAssetModuleBudgetStatusAndLowMemoryCleanup },
        { name: "asset module released history retention window prunes expired records", run: testAssetModuleReleasedHistoryRetentionWindowPrunesExpiredRecords },
        { name: "asset module released history max count prunes oldest records", run: testAssetModuleReleasedHistoryMaxCountPrunesOldestRecords },
        { name: "asset module default snapshot respects default include released history config", run: testAssetModuleDefaultSnapshotRespectsDefaultIncludeReleasedHistoryConfig },
        { name: "asset module dump diagnostics snapshot supports filtered views", run: testAssetModuleDumpDiagnosticsSnapshotSupportsFilteredViews },
        { name: "asset module diagnostics retention public apis update config", run: testAssetModuleDiagnosticsRetentionPublicApisUpdateConfig },
        { name: "cocos asset helper debug apis proxy asset module", run: testCocosAssetHelperDebugApisProxyAssetModule },
        { name: "cocos asset helper diagnostics retention apis proxy asset module", run: testCocosAssetHelperDiagnosticsRetentionApisProxyAssetModule },
        { name: "cocos asset release backend uses asset ref count", run: testCocosAssetReleaseBackendUsesAssetRefCount },
        { name: "cocos asset release backend supports bundle strategies", run: testCocosAssetReleaseBackendSupportsBundleStrategies },
        { name: "bootstrap cocos framework installs default asset release backend", run: testBootstrapCocosFrameworkInstallsDefaultAssetReleaseBackend },
        { name: "bootstrap cocos framework creates commercial ui groups", run: testBootstrapCocosFrameworkCreatesCommercialUiGroups },
        { name: "bootstrap cocos framework auto creates and exposes ui camera", run: testBootstrapCocosFrameworkAutoCreatesAndExposesUICamera },
        { name: "cocos ui freeze backend creates host and restores target node", run: testCocosUiFreezeBackendCreatesHostAndRestoresTargetNode },
        { name: "bootstrap cocos framework installs default ui freeze backend", run: testBootstrapCocosFrameworkInstallsDefaultUiFreezeBackend },
        { name: "bootstrap cocos framework allows disabling default ui freeze backend", run: testBootstrapCocosFrameworkAllowsDisablingDefaultUiFreezeBackend },
        { name: "cocos asset helper node scope disposes on node destroyed", run: testCocosAssetHelperBindNodeScopeDisposesOnNodeDestroyed },
        { name: "cocos asset helper assign render asset releases previous lease", run: testCocosAssetHelperAssignRenderAssetReleasesPreviousLease },
        { name: "cocos asset helper load remote sprite frame registers derived ownership", run: testCocosAssetHelperLoadRemoteSpriteFrameRegistersDerivedOwnership },
        { name: "cocos asset scope component caches asset and releases on destroy", run: testCocosAssetScopeComponentCachesAssetAndReleasesOnDestroy },
        { name: "cocos asset scope component manual dispose is idempotent", run: testCocosAssetScopeComponentDisposeScopeIsIdempotent },
        { name: "unity adapter missing config throws framework exception", run: testUnityAdapterMissingConfigThrowsFrameworkException },
        { name: "cocos adapter missing config throws framework exception", run: testCocosAdapterMissingConfigThrowsFrameworkException },
        { name: "unity asset helper supports partial bridge hooks", run: testUnityAssetHelperSupportsPartialBridgeHooks },
        { name: "unity asset release backend supports partial bridge hooks", run: testUnityAssetReleaseBackendSupportsPartialBridgeHooks },
        { name: "bind unity framework adapters installs asset release backend", run: testBindUnityFrameworkAdaptersInstallsAssetReleaseBackend },
        { name: "godot adapter missing config throws framework exception", run: testGodotAdapterMissingConfigThrowsFrameworkException },
        { name: "adapter network codec invalid payload throws framework exception", run: testAdapterNetworkCodecInvalidPayloadThrowsFrameworkException },
        { name: "reference pool invalid args throw framework exception", run: testReferencePoolInvalidArgsThrowFrameworkException },
        { name: "generic variable invalid access throws framework exception", run: testGenericVariableInvalidAccessThrowsFrameworkException },
        { name: "protobuf handlers invalid payload throw framework exception", run: testProtobufHandlersInvalidPayloadThrowFrameworkException },
        { name: "protobuf helper matches cocos naming convention", run: testProtobufHelperMatchesCocosNamingConvention },
        { name: "protobuf header handler parses packet fields", run: testProtobufHeaderHandlerParsesPacketFields },
        { name: "protobuf helper deserialize header resolves message type from real packet", run: testProtobufHelperDeserializeHeaderResolvesMessageTypeFromRealPacket },
        { name: "protobuf helper deserialize message body backfills header error code", run: testProtobufHelperDeserializeMessageBodyBackfillsHeaderErrorCode },
        { name: "protobuf helper deserialize message body keeps body error code", run: testProtobufHelperDeserializeMessageBodyKeepsBodyErrorCode },
        { name: "protobuf send handler writes legacy compatible header", run: testProtobufSendHandlerWritesLegacyCompatibleHeader },
        { name: "protobuf helper deserialize message body throws when response type missing", run: testProtobufHelperDeserializeMessageBodyThrowsWhenResponseTypeMissing },
        { name: "type name pair invalid args throw framework exception", run: testTypeNamePairInvalidArgsThrowFrameworkException },
        { name: "async task queue invalid concurrency throws framework exception", run: testAsyncTaskQueueInvalidConcurrencyThrowsFrameworkException },
        { name: "message decorator invalid descriptor throws framework exception", run: testMessageDecoratorInvalidDescriptorThrowsFrameworkException },
        { name: "check super call throws framework exception", run: testCheckSuperCallThrowsFrameworkException },
        { name: "godot asset helper supports missing bridge message factory", run: testGodotAssetHelperSupportsMissingBridgeMessageFactory },
        { name: "godot resource loader asset bridge loads packed scene", run: testGodotResourceLoaderAssetBridgeLoadsPackedScene },
        { name: "default godot asset address resolver normalizes duplicate package prefix", run: testDefaultGodotAssetAddressResolverNormalizesDuplicatePackagePrefix },
        { name: "godot asset release backend supports bridge and bind options", run: testGodotAssetReleaseBackendSupportsBridgeAndBindOptions },
        { name: "bootstrap godot framework wires framework modules and groups", run: testBootstrapGodotFrameworkWiresFrameworkModulesAndGroups },
        { name: "bootstrap godot framework supports multiple entity groups", run: testBootstrapGodotFrameworkSupportsMultipleEntityGroups },
        { name: "godot framework driver bootstraps updates and shuts down", run: testGodotFrameworkDriverBootstrapsUpdatesAndShutsDown },
        { name: "bind godot framework adapters wires framework modules", run: testBindGodotFrameworkAdaptersWiresFrameworkModules },
        { name: "create godot network channel registers in network module", run: testCreateGodotNetworkChannelRegistersInNetworkModule },
        { name: "godot ui group helper stores depth and calls hook", run: testGodotUIGroupHelperStoresDepthAndCallsHook },
        { name: "godot ui ctrl helper reparents created ctrl to host root", run: testGodotUICtrlHelperReparentsCreatedCtrlToHostRoot },
        { name: "godot ui ctrl helper defaults to packed scene native node", run: testGodotUICtrlHelperDefaultsToPackedSceneNativeNode },
        { name: "godot entity helper reparents created entity to host root", run: testGodotEntityHelperReparentsCreatedEntityToHostRoot },
        { name: "godot entity helper resolves mapped group host root", run: testGodotEntityHelperResolvesMappedGroupHostRoot },
        { name: "godot entity helper defaults to packed scene native node", run: testGodotEntityHelperDefaultsToPackedSceneNativeNode },
        { name: "godot native node handle applies entity runtime state", run: testGodotNativeNodeHandleAppliesEntityRuntimeState },
        { name: "godot mask helper creates visual and close binding", run: testGodotMaskHelperCreatesVisualAndCloseBinding },
        { name: "localization destroy clears language changed subscribers", run: testLocalizationDestroyClearsLanguageChangedSubscribers },
        { name: "browser localization storage ignores invalid language values", run: testBrowserLocalizationStorageIgnoresInvalidLanguageValues },
        { name: "localization restore ignores invalid stored language", run: testLocalizationRestoreIgnoresInvalidStoredLanguage },
        { name: "localization load rejects invalid text map", run: testLocalizationLoadRejectsInvalidTextMap },
        { name: "remote localization source requires fetcher", run: testRemoteLocalizationSourceRequiresFetcher },
        { name: "remote localization source rejects invalid transform result", run: testRemoteLocalizationSourceRejectsInvalidTransformResult },
        { name: "json localization source rejects invalid registry entry", run: testJsonLocalizationSourceRejectsInvalidRegistryEntry },
        { name: "flzip throws without helper", run: testFLZipThrowsWithoutHelper },
        ...createCrossEngineRefactoringRegressionCases()
    ];

    const filterArgIndex = process.argv.indexOf("--filter");
    const filterKeyword = (filterArgIndex >= 0 ? process.argv[filterArgIndex + 1] : process.env.FL_TEST_FILTER)?.trim().toLowerCase();
    const filteredCases = filterKeyword
        ? cases.filter((item) => item.name.toLowerCase().includes(filterKeyword))
        : cases;

    for (const item of filteredCases) {
        await item.run();
        console.log(`[pass] ${item.name}`);
    }
}
