import { FLLogger } from "../../../src/base/fl-logger";
import { FLHotUpdateService, FLHotUpdateServiceOptions } from "../../../src/hot-update/fl-hot-update-service";
import type {
    HotUpdateBootResult,
    HotUpdateRuntimeApplyContext,
    HotUpdateVersionInfo
} from "../../../src/hot-update/hot-update-types";
import {
    applyHotUpdateBootState,
    HotUpdateBootStateOptions,
    HotUpdateHttpDownloader,
    HotUpdateVirtualFileSystem,
    joinHotUpdatePath,
    ManifestFileHotUpdateBackend,
    ParsedRemoteHotUpdateManifest,
    VirtualFileHotUpdateVersionStore
} from "../../../src/hot-update/manifest-file-hot-update-engine";
import {
    UnityCSharpHotUpdateHostLike,
    UnityHotUpdateFileSystem
} from "./unity-hot-update-fs";

/**
 * Unity / PuerTS 热更新运行时当前快照。
 */
export interface UnityHotUpdateRuntimeSnapshot {
    /** 当前激活的热更新版本槽编号；内置包状态为 `null`。 */
    readonly activeVersionId: string | null;
    /** 当前生效的热更覆盖搜索路径列表（PuerTS `ILoader` 按顺序优先检索）。 */
    readonly searchPaths: readonly string[];
    /** 当前激活版本中包含的热更新 JS/MJS 脚本路径列表。 */
    readonly activeScriptFiles: readonly string[];
    /** 当前激活版本中包含的 Addressables Catalog / AssetBundle 路径列表。 */
    readonly activeBundleCatalogFiles: readonly string[];
    /** 当前激活版本中包含的 HybridCLR 元数据或热更程序集（`.dll.bytes`）路径列表。 */
    readonly activeAssemblyFiles: readonly string[];
}

/**
 * Unity 启动前热更新应用配置。
 */
export interface UnityHotUpdateBootOptions extends HotUpdateBootStateOptions {
    /** 应用标识。 */
    readonly appId: string;
    /** 渠道标识。 */
    readonly channel: string;
    /** 自定义热更根目录（默认 `<persistentDataPath>/fl-framework-hot-update/<appId>/<channel>`）。 */
    readonly storageRoot?: string;
    /** 可选显式注入的虚拟文件系统。 */
    readonly fs?: HotUpdateVirtualFileSystem;
    /** 可选显式注入的 Unity C# 文件系统桥接宿主。 */
    readonly csharpHost?: UnityCSharpHotUpdateHostLike | null;
    /** 挂载热更 Addressables Catalog 或 AssetBundle 时的宿主回调。 */
    readonly onMountBundleCatalogs?: (catalogFiles: readonly string[], versionId: string) => void;
    /** 挂载 HybridCLR 热更程序集（`.dll.bytes`）时的宿主回调。 */
    readonly onMountAssemblies?: (assemblyFiles: readonly string[], versionId: string) => void;
}

/**
 * Unity 启动前热更新应用结果。
 */
export interface UnityHotUpdateBootResult extends HotUpdateBootResult {
    /** 本次激活版本中包含的热更脚本路径列表。 */
    readonly activeScriptFiles: readonly string[];
    /** 本次激活版本中包含的 Catalog / Bundle 路径列表。 */
    readonly activeBundleCatalogFiles: readonly string[];
    /** 本次激活版本中包含的热更程序集路径列表。 */
    readonly activeAssemblyFiles: readonly string[];
}

/**
 * 创建 Unity / PuerTS 热更新服务的完整参数。
 */
export interface UnityHotUpdateOptions extends UnityHotUpdateBootOptions, Omit<FLHotUpdateServiceOptions, "backend" | "versionStore"> {
    /** 远端完整 `project.manifest` URL。 */
    readonly remoteManifestUrl: string;
    /** 可选远端轻量 `version.manifest` URL。 */
    readonly remoteVersionUrl?: string;
    /** 可选远端资源文件根 URL。 */
    readonly remotePackageUrl?: string;
    /** 内置包资源版本号（默认 `"1.0.0"`）。 */
    readonly embeddedVersion?: string;
    /** 可选内置包随包清单。 */
    readonly embeddedManifest?: string | ParsedRemoteHotUpdateManifest;
    /** 自定义 HTTP 下载器。 */
    readonly downloader?: HotUpdateHttpDownloader;
    /** 单请求超时毫秒数（默认 `15000`）。 */
    readonly requestTimeoutMs?: number;
    /** 单资源失败重试次数（默认 `2`）。 */
    readonly maxAssetRetries?: number;
    /** 运行时版本切换/回滚完成后的回调（可用于重启 `JsEnv` 或刷新 Addressables）。 */
    readonly onApplyRuntimeHook?: (
        snapshot: UnityHotUpdateRuntimeSnapshot,
        context: HotUpdateRuntimeApplyContext
    ) => Promise<void> | void;
}

let currentUnityRuntimeState: {
    activeVersionId: string | null;
    searchPaths: readonly string[];
    activeScriptFiles: readonly string[];
    activeBundleCatalogFiles: readonly string[];
    activeAssemblyFiles: readonly string[];
    fs: HotUpdateVirtualFileSystem | null;
} = {
    activeVersionId: null,
    searchPaths: [],
    activeScriptFiles: [],
    activeBundleCatalogFiles: [],
    activeAssemblyFiles: [],
    fs: null
};

/**
 * 获取当前 Unity / PuerTS 热更新覆盖层状态快照。
 * @returns 当前运行时快照。
 */
export function getUnityHotUpdateRuntimeState(): UnityHotUpdateRuntimeSnapshot {
    return {
        activeVersionId: currentUnityRuntimeState.activeVersionId,
        searchPaths: currentUnityRuntimeState.searchPaths,
        activeScriptFiles: currentUnityRuntimeState.activeScriptFiles,
        activeBundleCatalogFiles: currentUnityRuntimeState.activeBundleCatalogFiles,
        activeAssemblyFiles: currentUnityRuntimeState.activeAssemblyFiles
    };
}

/**
 * 供 PuerTS 自定义 `ILoader` 调用的热更新脚本路径解析器：按当前激活版本的 `searchPaths` 顺序查找 `.mjs` / `.cjs` / `.js` 文件。
 * @param moduleSpecifier PuerTS 请求的模块路径（如 `"framework-entry.mjs"` 或 `"vendor/fl-framework"`）。
 * @param explicitFs 可选显式虚拟文件系统。
 * @returns 命中热更新槽文件时返回完整文件路径，未命中返回 `null`（交由内置 `Resources` 加载器兜底）。
 */
export function resolveUnityHotUpdateModulePath(
    moduleSpecifier: string,
    explicitFs?: HotUpdateVirtualFileSystem | null
): string | null {
    const fs = explicitFs ?? currentUnityRuntimeState.fs;
    if (!fs || currentUnityRuntimeState.searchPaths.length === 0) {
        return null;
    }
    const clean = moduleSpecifier.trim().replace(/^[./\\]+/, "").replace(/\\/g, "/");
    if (!clean) {
        return null;
    }
    const hasExt = /\.(mjs|cjs|js|json)$/i.test(clean);
    const candidates = hasExt ? [clean] : [`${clean}.mjs`, `${clean}.js`, `${clean}/index.mjs`];

    for (let i = 0; i < currentUnityRuntimeState.searchPaths.length; i++) {
        const base = currentUnityRuntimeState.searchPaths[i];
        for (let c = 0; c < candidates.length; c++) {
            const fullPath = joinHotUpdatePath(base, candidates[c]);
            if (fs.fileExists(fullPath)) {
                return fullPath;
            }
        }
    }
    return null;
}

/**
 * 在 Unity `JsEnv` 加载业务入口前同步执行热更新健康检查、坏包自动回滚与脚本/Bundle/程序集路径挂载。
 * @param options Unity 启动前热更新配置。
 * @returns 启动挂载结果。
 */
export function applyUnityHotUpdateBoot(options: UnityHotUpdateBootOptions): UnityHotUpdateBootResult {
    let store: VirtualFileHotUpdateVersionStore;
    try {
        const fs = options.fs ?? new UnityHotUpdateFileSystem(options.csharpHost);
        store = new VirtualFileHotUpdateVersionStore({
            appId: options.appId,
            channel: options.channel,
            fs,
            storageRoot: options.storageRoot
        });
    } catch (error) {
        return {
            applied: false,
            activeVersionId: null,
            searchPaths: [],
            activeScriptFiles: [],
            activeBundleCatalogFiles: [],
            activeAssemblyFiles: [],
            rolledBack: false,
            reason: error instanceof Error ? error.message : String(error)
        };
    }

    let scriptFiles: string[] = [];
    let catalogFiles: string[] = [];
    let assemblyFiles: string[] = [];

    const bootResult = applyHotUpdateBootState(store, options, (activeVersionId, searchPaths) => {
        const mounted = mountSlotIntoUnityRuntime(store, activeVersionId, searchPaths, options);
        scriptFiles = mounted.scriptFiles;
        catalogFiles = mounted.catalogFiles;
        assemblyFiles = mounted.assemblyFiles;
    });

    if (!bootResult.applied) {
        currentUnityRuntimeState = {
            activeVersionId: null,
            searchPaths: [],
            activeScriptFiles: [],
            activeBundleCatalogFiles: [],
            activeAssemblyFiles: [],
            fs: store.fs
        };
    }

    return {
        ...bootResult,
        activeScriptFiles: scriptFiles,
        activeBundleCatalogFiles: catalogFiles,
        activeAssemblyFiles: assemblyFiles
    };
}

/**
 * 创建开箱即用的 Unity / PuerTS 热更新服务（内置清单差分、节流断点续传、PuerTS 脚本覆盖解析及 Addressables/HybridCLR 挂载钩子）。
 * @param options Unity 热更新服务配置。
 * @returns `FLHotUpdateService` 实例。
 */
export function createUnityHotUpdateService(options: UnityHotUpdateOptions): FLHotUpdateService {
    const fs = options.fs ?? new UnityHotUpdateFileSystem(options.csharpHost);
    const versionStore = new VirtualFileHotUpdateVersionStore({
        appId: options.appId,
        channel: options.channel,
        fs,
        storageRoot: options.storageRoot
    });

    const backend = new ManifestFileHotUpdateBackend({
        versionStore,
        remoteManifestUrl: options.remoteManifestUrl,
        remoteVersionUrl: options.remoteVersionUrl,
        remotePackageUrl: options.remotePackageUrl,
        embeddedVersion: options.embeddedVersion,
        embeddedManifest: options.embeddedManifest,
        downloader: options.downloader,
        requestTimeoutMs: options.requestTimeoutMs,
        maxAssetRetries: options.maxAssetRetries,
        onApplyVersion: async (version: HotUpdateVersionInfo, context: HotUpdateRuntimeApplyContext) => {
            const paths = version.searchPaths.length > 0
                ? version.searchPaths
                : [versionStore.resolveSlotRoot(version.versionId)];
            mountSlotIntoUnityRuntime(versionStore, version.versionId, paths, options);
            if (options.onApplyRuntimeHook) {
                await options.onApplyRuntimeHook(getUnityHotUpdateRuntimeState(), context);
            }
        },
        onRollbackToEmbedded: async (context: HotUpdateRuntimeApplyContext) => {
            currentUnityRuntimeState = {
                activeVersionId: null,
                searchPaths: [],
                activeScriptFiles: [],
                activeBundleCatalogFiles: [],
                activeAssemblyFiles: [],
                fs
            };
            if (options.onApplyRuntimeHook) {
                await options.onApplyRuntimeHook(getUnityHotUpdateRuntimeState(), context);
            }
        }
    });

    return new FLHotUpdateService({
        ...options,
        backend,
        versionStore
    });
}

function mountSlotIntoUnityRuntime(
    store: VirtualFileHotUpdateVersionStore,
    versionId: string,
    searchPaths: readonly string[],
    options: UnityHotUpdateBootOptions
): {
    readonly scriptFiles: string[];
    readonly catalogFiles: string[];
    readonly assemblyFiles: string[];
} {
    const slotRoot = store.resolveSlotRoot(versionId);
    const manifestRaw = store.fs.readText(store.resolveSlotManifestPath(versionId));
    const scriptFiles: string[] = [];
    const catalogFiles: string[] = [];
    const assemblyFiles: string[] = [];

    if (manifestRaw) {
        try {
            const manifest = JSON.parse(manifestRaw) as ParsedRemoteHotUpdateManifest;
            const assets = manifest.assets ?? {};
            const keys = Object.keys(assets).sort();
            for (let i = 0; i < keys.length; i++) {
                const key = keys[i];
                const relPath = (assets[key]?.path ?? key).replace(/^[\\/]+/, "");
                const fullPath = joinHotUpdatePath(slotRoot, relPath);
                if (!store.fs.fileExists(fullPath)) {
                    continue;
                }
                if (/\.(mjs|cjs|js)$/i.test(relPath)) {
                    scriptFiles.push(fullPath);
                } else if (/\.dll(\.bytes)?$/i.test(relPath)) {
                    assemblyFiles.push(fullPath);
                } else if (/(catalog.*\.(json|bin)|\.bundle|\.ab)$/i.test(relPath)) {
                    catalogFiles.push(fullPath);
                }
            }
        } catch {
            // 忽略解析异常
        }
    }

    currentUnityRuntimeState = {
        activeVersionId: versionId,
        searchPaths: [...searchPaths],
        activeScriptFiles: scriptFiles,
        activeBundleCatalogFiles: catalogFiles,
        activeAssemblyFiles: assemblyFiles,
        fs: store.fs
    };

    if (assemblyFiles.length > 0) {
        options.onMountAssemblies?.(assemblyFiles, versionId);
    }
    if (catalogFiles.length > 0) {
        options.onMountBundleCatalogs?.(catalogFiles, versionId);
    }
    FLLogger.info(
        `[framework][unity][hot-update] Activated slot "${versionId}" (scripts=${scriptFiles.length}, bundles=${catalogFiles.length}, dlls=${assemblyFiles.length}).`
    );

    return { scriptFiles, catalogFiles, assemblyFiles };
}
