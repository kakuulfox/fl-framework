import {
    FLFrameworkLaunch,
    FsmModule,
    GodotAssetHelper,
    GodotEntityHelper,
    GodotFrameworkDriver,
    GodotJsonNetworkCodec,
    GodotNetworkChannelHelper,
    GodotUICtrlHelper,
    ProcedureModule,
    recordRuntimeProfilerTimelineEvent,
    type GodotAssetBridge,
    type GodotEntityHandle,
    type GodotFrameworkContext,
    type GodotUIHandle,
    type GodotUIShowConfigRegistry
} from "fl-framework";
import {
    installRuntimeProfiler,
    registerRuntimeProfilerDefaultDiagnosticBundleSinks,
    type IRuntimeProfilerHostAdapter,
    type RuntimeProfilerModule
} from "fl-framework/profiler";
import {
    GODOT_ENTITY_GROUP_NAME,
    GODOT_HUD_GROUP_NAME,
    GODOT_NETWORK_CHANNEL_ID,
    GODOT_NETWORK_RPC_TIMEOUT,
    GODOT_OVERLAY_GROUP_NAME,
    GODOT_PAGE_GROUP_NAME,
    GODOT_POPUP_GROUP_NAME,
    GODOT_TEMPLATE_ENTITY_PREFABS,
    GODOT_TOAST_GROUP_NAME
} from "./template-config.js";
import { GodotBootProcedure } from "./procedure/godot-boot-procedure.js";
import { GodotConfigLoadProcedure } from "./procedure/godot-config-load-procedure.js";
import { GodotHomeProcedure } from "./procedure/godot-home-procedure.js";
import { GodotPreloadProcedure } from "./procedure/godot-preload-procedure.js";
import { GodotTemplateLaunchState } from "./services/template-launch-state.js";
import {
    GodotTemplateRuntimeOptionsStore,
    type GodotTemplateRuntimeOptions,
    type GodotTemplateRuntimeProfile
} from "./services/godot-template-runtime-options.js";
import { createGodotTemplateUIConfigs } from "./ui/template-ui-controllers.js";
import {
    createGodotTemplateRuntimeRoots,
    GodotTemplateAssetBridge,
    instantiateGodotTemplateNode,
    type GodotTemplateRuntimeRoots
} from "./host/godot-template-host.js";

export type GodotStartTemplateNodeFactory = (asset: Object) => GodotUIHandle & GodotEntityHandle;

export interface GodotStartTemplateStartOptions {
    /** Godot 项目侧已创建好的运行时根；未传时用示例内存节点补齐。 */
    readonly roots?: GodotTemplateRuntimeRoots;

    /** 项目侧真实资源桥；未传时使用示例桥接。 */
    readonly assetBridge?: GodotAssetBridge;

    /** 项目侧真实节点实例化函数；未传时使用示例内存节点实例化。 */
    readonly instantiateNode?: GodotStartTemplateNodeFactory;

    /** 项目侧 UI 注册表；未传时使用模板注册表。 */
    readonly uiConfigs?: GodotUIShowConfigRegistry;

    /** 是否创建默认 JSON 网络通道。 */
    readonly enableNetworkChannel?: boolean;

    /** 当前运行配置，release 默认关闭示例调试 UI。 */
    readonly profile?: GodotTemplateRuntimeProfile;

    /** 是否默认打开 Profiler HUD。 */
    readonly enableProfilerHud?: boolean;

    /** 是否默认打开框架说明页。 */
    readonly enableGuideOverlay?: boolean;

    /** 是否启用 Runtime Diagnostics 采样与面板能力。 */
    readonly enableRuntimeDiagnostics?: boolean;

    /** GodotJS / Native bridge 提供的宿主 Profiler 采样器。 */
    readonly profilerHostAdapter?: IRuntimeProfilerHostAdapter;
}

export interface GodotStartTemplateContext extends GodotFrameworkContext<RuntimeProfilerModule> {
    readonly roots: GodotTemplateRuntimeRoots;
    readonly assetBridge: GodotAssetBridge;
}

/**
 * Godot 示例工程的标准入口。
 * GodotJS、GDScript bridge、C# bridge 或 Native bridge 都应只调用这一层，而不是直接散落调用框架模块。
 */
export class GodotStartTemplateEntry {
    private readonly _driver: GodotFrameworkDriver<RuntimeProfilerModule> = new GodotFrameworkDriver();
    private _context: GodotStartTemplateContext | null = null;
    private _procedureModule: ProcedureModule | null = null;
    private _runtimeOptions: GodotTemplateRuntimeOptions = GodotTemplateRuntimeOptionsStore.snapshot();

    get context(): GodotStartTemplateContext | null {
        return this._context;
    }

    start(options: GodotStartTemplateStartOptions = {}): GodotStartTemplateContext {
        if (this._context) {
            return this._context;
        }

        const roots = options.roots ?? createGodotTemplateRuntimeRoots();
        const uiConfigs = options.uiConfigs ?? createGodotTemplateUIConfigs();
        const assetBridge = options.assetBridge ?? new GodotTemplateAssetBridge();
        const instantiateNode = options.instantiateNode ?? instantiateGodotTemplateNode;
        this._runtimeOptions = GodotTemplateRuntimeOptionsStore.configure({
            profile: options.profile,
            enableProfilerHud: options.enableProfilerHud,
            enableGuideOverlay: options.enableGuideOverlay,
            enableRuntimeDiagnostics: options.enableRuntimeDiagnostics,
            enableNetworkChannel: options.enableNetworkChannel
        });
        const assetHelper = new GodotAssetHelper({ bridge: assetBridge });
        const uiCtrlHelper = new GodotUICtrlHelper(uiConfigs, instantiateNode);
        const entityHelper = new GodotEntityHelper(GODOT_TEMPLATE_ENTITY_PREFABS, instantiateNode);
        const networkChannelHelper = this._runtimeOptions.enableNetworkChannel === false
            ? undefined
            : new GodotNetworkChannelHelper(new GodotJsonNetworkCodec());

        const context = this._driver.bootstrap({
            assetHelper,
            uiCtrlHelper,
            entityHelper,
            pageRoot: roots.pageRoot,
            hudRoot: roots.hudRoot,
            popupRoot: roots.popupRoot,
            overlayRoot: roots.overlayRoot,
            toastRoot: roots.toastRoot,
            entityGroupRoot: roots.entityRoot,
            pageGroupName: GODOT_PAGE_GROUP_NAME,
            hudGroupName: GODOT_HUD_GROUP_NAME,
            popupGroupName: GODOT_POPUP_GROUP_NAME,
            overlayGroupName: GODOT_OVERLAY_GROUP_NAME,
            toastGroupName: GODOT_TOAST_GROUP_NAME,
            entityGroupName: GODOT_ENTITY_GROUP_NAME,
            networkChannelHelper,
            networkChannelId: GODOT_NETWORK_CHANNEL_ID,
            networkRpcTimeout: GODOT_NETWORK_RPC_TIMEOUT,
            profilerModule: this._runtimeOptions.enableRuntimeDiagnostics ? installRuntimeProfiler : null
        });

        if (this._runtimeOptions.enableRuntimeDiagnostics && context.profilerModule && options.profilerHostAdapter) {
            context.profilerModule.setHostAdapter(options.profilerHostAdapter);
        }
        if (this._runtimeOptions.enableRuntimeDiagnostics && context.profilerModule) {
            registerRuntimeProfilerDefaultDiagnosticBundleSinks(context.profilerModule);
        }
        this._context = {
            ...context,
            roots,
            assetBridge
        };
        this.initializeProcedures();
        recordRuntimeProfilerTimelineEvent({
            category: "framework",
            name: "godot.framework.started",
            source: "GodotStartTemplateEntry",
            ownerType: "framework",
            ownerId: "godot-start-template"
        });
        return this._context;
    }

    update(deltaSeconds: number): void {
        this._driver.update(deltaSeconds, deltaSeconds);
    }

    shutdown(): void {
        try {
            this._driver.shutdown();
        } finally {
            this._context = null;
            this._procedureModule = null;
        }
    }

    captureProfilerText(): string {
        if (!this._context) {
            return "GodotStartTemplateEntry has not started.";
        }
        if (!this._context.profilerModule) {
            return "RuntimeProfilerModule is disabled in current profile.";
        }

        return this._context.profilerModule.exportInspectorText({
            title: "Godot Start Template Runtime",
            includeDiagnostics: true,
            maxPanelLines: 6,
            maxLogLines: 8
        });
    }

    dumpRuntimeTree(): string {
        if (!this._context) {
            return "GodotStartTemplateEntry has not started.";
        }

        return this._context.roots.runtimeRoot.dumpTree?.().join("\n")
            ?? this._context.roots.runtimeRoot.name;
    }

    snapshotLaunchState(): ReturnType<typeof GodotTemplateLaunchState.snapshot> {
        return GodotTemplateLaunchState.snapshot();
    }

    snapshotRuntimeOptions(): GodotTemplateRuntimeOptions {
        return this._runtimeOptions;
    }

    private initializeProcedures(): void {
        const fsmModule = FLFrameworkLaunch.getModule(FsmModule);
        this._procedureModule = FLFrameworkLaunch.getModule(ProcedureModule);
        this._procedureModule.initialize(
            fsmModule,
            new GodotBootProcedure(),
            new GodotConfigLoadProcedure(),
            new GodotPreloadProcedure(),
            new GodotHomeProcedure()
        );
        this._procedureModule.startProcedure(GodotBootProcedure);
    }
}

export function createGodotStartTemplateEntry(): GodotStartTemplateEntry {
    return new GodotStartTemplateEntry();
}
