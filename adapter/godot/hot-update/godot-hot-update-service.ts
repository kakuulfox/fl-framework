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
    GodotHotUpdateFileSystem,
    GodotHotUpdateHostLike,
    resolveGodotHotUpdateHost
} from "./godot-hot-update-fs";

/**
 * Godot 热更新运行时当前挂载快照。
 */
export interface GodotHotUpdateRuntimeSnapshot {
    /** 当前生效的热更新版本槽编号；未挂载时为 `null`。 */
    readonly activeVersionId: string | null;
    /** 当前生效的覆盖搜索路径（按优先级排列）。 */
    readonly searchPaths: readonly string[];
    /** 本次会话已通过 `ProjectSettings.load_resource_pack` 挂载的 `.pck` / `.zip` 路径列表。 */
    readonly mountedResourcePacks: readonly string[];
    /** 当前激活版本中包含的热更新脚本相对路径列表（`.js` / `.mjs` / `.cjs`）。 */
    readonly activeScriptFiles: readonly string[];
}

/**
 * Godot 启动前热更新应用配置。
 */
export interface GodotHotUpdateBootOptions extends HotUpdateBootStateOptions {
    /** 应用标识。 */
    readonly appId: string;
    /** 渠道标识。 */
    readonly channel: string;
    /** 自定义热更新存储根目录（默认 `user://fl-framework-hot-update/<appId>/<channel>`）。 */
    readonly storageRoot?: string;
    /** 可选显式注入的虚拟文件系统（测试或自定义存储层使用）。 */
    readonly fs?: HotUpdateVirtualFileSystem;
    /** 可选显式注入的 Godot 宿主桥接对象。 */
    readonly godotHost?: GodotHotUpdateHostLike | null;
    /** 挂载 `.pck` 时是否覆盖已有同名 `res://` 文件（默认 `true`）。 */
    readonly replacePackFiles?: boolean;
    /** 检测到版本内含更新的 JS/MJS 脚本时的回调。 */
    readonly onScriptsMounted?: (scriptPaths: readonly string[], versionId: string) => void;
}

/**
 * Godot 启动前热更新应用结果。
 */
export interface GodotHotUpdateBootResult extends HotUpdateBootResult {
    /** 本次启动实际成功挂载的 `.pck` / `.zip` 资源包列表。 */
    readonly mountedPacks: readonly string[];
    /** 本次激活版本中包含的热更脚本路径列表。 */
    readonly activeScriptFiles: readonly string[];
}

/**
 * 创建 Godot 热更新服务的完整参数。
 */
export interface GodotHotUpdateOptions extends GodotHotUpdateBootOptions, Omit<FLHotUpdateServiceOptions, "backend" | "versionStore"> {
    /** 远端完整 `project.manifest` URL。 */
    readonly remoteManifestUrl: string;
    /** 可选远端轻量 `version.manifest` URL。 */
    readonly remoteVersionUrl?: string;
    /** 可选远端资源包下载根 URL。 */
    readonly remotePackageUrl?: string;
    /** 内置包资源版本号（默认 `"1.0.0"`）。 */
    readonly embeddedVersion?: string;
    /** 可选内置包随包清单（用于首次差分跳过未变资源）。 */
    readonly embeddedManifest?: string | ParsedRemoteHotUpdateManifest;
    /** 自定义 HTTP 下载器。 */
    readonly downloader?: HotUpdateHttpDownloader;
    /** 请求超时毫秒数（默认 `15000`）。 */
    readonly requestTimeoutMs?: number;
    /** 单资源失败重试次数（默认 `2`）。 */
    readonly maxAssetRetries?: number;
    /** 激活后是否默认需要重启 GodotJS 虚拟机（当更新含脚本文件时可配合 `onRestartRequired` 使用）。 */
    readonly onApplyRuntimeHook?: (
        snapshot: GodotHotUpdateRuntimeSnapshot,
        context: HotUpdateRuntimeApplyContext
    ) => Promise<void> | void;
}

let currentGodotRuntimeState: {
    activeVersionId: string | null;
    searchPaths: readonly string[];
    mountedResourcePacks: string[];
    activeScriptFiles: readonly string[];
    fs: HotUpdateVirtualFileSystem | null;
} = {
    activeVersionId: null,
    searchPaths: [],
    mountedResourcePacks: [],
    activeScriptFiles: [],
    fs: null
};

/**
 * 获取当前 Godot 热更新覆盖层运行时状态快照。
 * @returns 当前运行时快照。
 */
export function getGodotHotUpdateRuntimeState(): GodotHotUpdateRuntimeSnapshot {
    return {
        activeVersionId: currentGodotRuntimeState.activeVersionId,
        searchPaths: currentGodotRuntimeState.searchPaths,
        mountedResourcePacks: [...currentGodotRuntimeState.mountedResourcePacks],
        activeScriptFiles: currentGodotRuntimeState.activeScriptFiles
    };
}

/**
 * 解析逻辑相对路径在当前 Godot 热更覆盖层中的优先实际路径（命中 `user://` 热更槽文件时优先返回热更路径，否则返回 `res://` 路径）。
 * @param relativeAssetPath 逻辑相对路径（如 `"scripts/godotjs/app.js"` 或 `"res://config/item.json"`）。
 * @param explicitFs 可选显式文件系统。
 * @returns 优先命中的热更路径或默认 `res://` 路径。
 */
export function resolveGodotHotUpdateOverlayPath(
    relativeAssetPath: string,
    explicitFs?: HotUpdateVirtualFileSystem | null
): string {
    const cleanRel = relativeAssetPath.trim().replace(/^res:\/\//i, "").replace(/^[\\/]+/, "");
    const fs = explicitFs ?? currentGodotRuntimeState.fs;
    if (fs && currentGodotRuntimeState.searchPaths.length > 0) {
        for (let i = 0; i < currentGodotRuntimeState.searchPaths.length; i++) {
            const candidate = joinHotUpdatePath(currentGodotRuntimeState.searchPaths[i], cleanRel);
            if (fs.fileExists(candidate)) {
                return candidate;
            }
        }
    }
    return `res://${cleanRel}`;
}

/**
 * 在 Godot 主场景与 GodotJS 业务脚本启动前同步执行热更健康检查、坏包自动回滚及 `.pck` 资源包挂载。
 * @param options Godot 启动前热更新配置。
 * @returns 启动挂载结果。
 */
export function applyGodotHotUpdateBoot(options: GodotHotUpdateBootOptions): GodotHotUpdateBootResult {
    let store: VirtualFileHotUpdateVersionStore;
    try {
        const fs = options.fs ?? new GodotHotUpdateFileSystem(options.godotHost);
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
            mountedPacks: [],
            activeScriptFiles: [],
            rolledBack: false,
            reason: error instanceof Error ? error.message : String(error)
        };
    }

    let mountedPacks: string[] = [];
    let activeScriptFiles: string[] = [];

    const bootResult = applyHotUpdateBootState(store, options, (activeVersionId, searchPaths) => {
        const mountResult = mountSlotIntoGodotRuntime(store, activeVersionId, searchPaths, options);
        mountedPacks = mountResult.mountedPacks;
        activeScriptFiles = mountResult.scriptFiles;
    });

    if (!bootResult.applied) {
        currentGodotRuntimeState = {
            activeVersionId: null,
            searchPaths: [],
            mountedResourcePacks: [],
            activeScriptFiles: [],
            fs: store.fs
        };
    }

    return {
        ...bootResult,
        mountedPacks,
        activeScriptFiles
    };
}

/**
 * 创建开箱即用的 Godot 热更新服务（内置清单差分、节流断点续传、`.pck` 自动挂载与脚本覆盖路由）。
 * @param options Godot 热更新服务配置。
 * @returns `FLHotUpdateService` 实例。
 */
export function createGodotHotUpdateService(options: GodotHotUpdateOptions): FLHotUpdateService {
    const fs = options.fs ?? new GodotHotUpdateFileSystem(options.godotHost);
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
            mountSlotIntoGodotRuntime(versionStore, version.versionId, paths, options);
            if (options.onApplyRuntimeHook) {
                await options.onApplyRuntimeHook(getGodotHotUpdateRuntimeState(), context);
            }
        },
        onRollbackToEmbedded: async (context: HotUpdateRuntimeApplyContext) => {
            currentGodotRuntimeState = {
                activeVersionId: null,
                searchPaths: [],
                mountedResourcePacks: [...currentGodotRuntimeState.mountedResourcePacks],
                activeScriptFiles: [],
                fs
            };
            if (options.onApplyRuntimeHook) {
                await options.onApplyRuntimeHook(getGodotHotUpdateRuntimeState(), context);
            }
        }
    });

    return new FLHotUpdateService({
        ...options,
        backend,
        versionStore
    });
}

function mountSlotIntoGodotRuntime(
    store: VirtualFileHotUpdateVersionStore,
    versionId: string,
    searchPaths: readonly string[],
    options: GodotHotUpdateBootOptions
): { readonly mountedPacks: string[]; readonly scriptFiles: string[] } {
    const slotRoot = store.resolveSlotRoot(versionId);
    const manifestRaw = store.fs.readText(store.resolveSlotManifestPath(versionId));
    const pckPaths: string[] = [];
    const scriptPaths: string[] = [];

    if (manifestRaw) {
        try {
            const manifest = JSON.parse(manifestRaw) as ParsedRemoteHotUpdateManifest;
            const assets = manifest.assets ?? {};
            const keys = Object.keys(assets).sort();
            for (let i = 0; i < keys.length; i++) {
                const key = keys[i];
                const relPath = (assets[key]?.path ?? key).replace(/^[\\/]+/, "");
                const fullPath = joinHotUpdatePath(slotRoot, relPath);
                if (/\.(pck|zip)$/i.test(relPath) && store.fs.fileExists(fullPath)) {
                    pckPaths.push(fullPath);
                } else if (/\.(mjs|cjs|js)$/i.test(relPath) && store.fs.fileExists(fullPath)) {
                    scriptPaths.push(fullPath);
                }
            }
        } catch {
            // 忽略解析异常，保持空挂载列表
        }
    }

    const host = resolveGodotHotUpdateHost(options.godotHost);
    const mountedPacks: string[] = [];
    if (host?.ProjectSettings?.load_resource_pack) {
        const replaceFiles = options.replacePackFiles !== false;
        for (let i = 0; i < pckPaths.length; i++) {
            const packPath = pckPaths[i];
            const ok = host.ProjectSettings.load_resource_pack(packPath, replaceFiles, 0);
            if (ok) {
                mountedPacks.push(packPath);
                if (!currentGodotRuntimeState.mountedResourcePacks.includes(packPath)) {
                    currentGodotRuntimeState.mountedResourcePacks.push(packPath);
                }
                FLLogger.info(`[framework][godot][hot-update] Mounted resource pack: ${packPath}`);
            } else {
                FLLogger.warn(`[framework][godot][hot-update] Failed to mount resource pack: ${packPath}`);
            }
        }
    }

    currentGodotRuntimeState = {
        activeVersionId: versionId,
        searchPaths: [...searchPaths],
        mountedResourcePacks: currentGodotRuntimeState.mountedResourcePacks,
        activeScriptFiles: scriptPaths,
        fs: store.fs
    };

    if (scriptPaths.length > 0) {
        options.onScriptsMounted?.(scriptPaths, versionId);
    }

    return { mountedPacks, scriptFiles: scriptPaths };
}
