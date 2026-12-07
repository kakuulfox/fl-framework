export type HotUpdateStatus =
    | "unsupported"
    | "idle"
    | "checking"
    | "up_to_date"
    | "update_available"
    | "downloading"
    | "candidate_ready"
    | "activating"
    | "active_pending_health"
    | "active_healthy"
    | "download_failed"
    | "rolling_back"
    | "failed";

export type HotUpdatePhase =
    | "check_version"
    | "download_manifest"
    | "download_assets"
    | "retry_failed_assets"
    | "verify"
    | "activate"
    | "rollback";

export type HotUpdateVersionStatus = "embedded" | "candidate" | "ready" | "active" | "previous" | "broken";

export type HotUpdateVersionHealth = "unknown" | "pending" | "healthy" | "broken";

export type HotUpdateReleasePhase =
    | "disabled"
    | "preload"
    | "activate"
    | "force_activate"
    | "rollback"
    | "rollback_to_embedded";

export type HotUpdateReleaseGateAction =
    | "skipped"
    | "unsupported"
    | "up_to_date"
    | "preloaded"
    | "activated"
    | "waiting_for_download"
    | "rolled_back";

export type HotUpdateRuntimeApplyReason = "activate" | "rollback" | "rollback_to_embedded";

/**
 * 运行时应用热更新版本的上下文。
 */
export interface HotUpdateRuntimeApplyContext {
    /** 本次应用动作的来源。 */
    readonly reason: HotUpdateRuntimeApplyReason;
}

/**
 * 热更新进度快照。
 */
export interface HotUpdateProgress {
    /** 当前热更新阶段。 */
    readonly phase: HotUpdatePhase;
    /** 已下载文件数量。 */
    readonly downloadedFiles: number;
    /** 需要下载的总文件数量。 */
    readonly totalFiles: number;
    /** 已下载字节数。 */
    readonly downloadedBytes: number;
    /** 需要下载的总字节数。 */
    readonly totalBytes: number;
    /** 按文件数量计算的进度，范围为 0 到 1。 */
    readonly percentByFile: number;
    /** 按字节数计算的进度，范围为 0 到 1。 */
    readonly percentByBytes: number;
    /** 当前正在处理的资源标识。 */
    readonly currentAssetId: string;
    /** 估算下载速度，单位为字节每秒。 */
    readonly speedBytesPerSecond: number;
    /** 实时下载网速别名（字节每秒，与 `speedBytesPerSecond` 同步）。 */
    readonly bytesPerSecond?: number;
    /** 本次下载会话平均网速（字节每秒，不含续传历史缓存字节）。 */
    readonly averageBytesPerSecond?: number;
    /** 估算剩余秒数，无法估算时为 null。 */
    readonly estimatedRemainingSeconds: number | null;
    /** 估算剩余秒数别名（与 `estimatedRemainingSeconds` 同步）。 */
    readonly etaSeconds?: number | null;
    /** 当前下载是否正在恢复未完成任务。 */
    readonly isResuming: boolean;
    /** 当前失败资源重试次数。 */
    readonly retryCount: number;
}

/**
 * 热更新 manifest 中的资源条目。
 */
export interface HotUpdateManifestAsset {
    /** 资源 md5 或等价 hash。 */
    readonly md5?: string;
    /** 资源相对路径。 */
    readonly path: string;
    /** 资源是否为压缩包。 */
    readonly compressed?: boolean;
    /** 资源字节大小。 */
    readonly size?: number;
    /** 底层下载状态码。 */
    readonly downloadState?: number;
}

/**
 * 热更新 manifest 元信息。
 */
export interface HotUpdateManifestInfo {
    /** 应用标识。 */
    readonly appId?: string;
    /** 渠道标识。 */
    readonly channel?: string;
    /** manifest 版本号。 */
    readonly version: string;
    /** 框架生成或业务提供的版本槽编号。 */
    readonly versionId?: string | null;
    /** manifest 内容 hash。 */
    readonly manifestHash?: string;
    /** 当前资源包对应的原生包版本。 */
    readonly nativeVersion?: string;
    /** 允许更新的最小原生包版本。 */
    readonly minNativeVersion?: string;
    /** 允许更新的最大原生包版本。 */
    readonly maxNativeVersion?: string;
    /** 当前资源包对应的引擎版本。 */
    readonly engineVersion?: string;
    /** 构建流水线编号。 */
    readonly buildId?: string;
    /** 是否要求强制更新。 */
    readonly forceUpdate?: boolean;
    /** 是否允许作为预更新版本下载。 */
    readonly preloadAllowed?: boolean;
    /** 是否允许回滚到该版本。 */
    readonly rollbackAllowed?: boolean;
    /** 需要下载的总文件数量。 */
    readonly totalFiles?: number;
    /** 需要下载的总字节数。 */
    readonly totalBytes?: number;
    /** 激活该版本需要应用的搜索路径。 */
    readonly searchPaths?: readonly string[];
    /** 底层 manifest 原始对象。 */
    readonly raw?: unknown;
}

/**
 * 热更新检查请求。
 */
export interface HotUpdateCheckRequest {
    /** 应用标识。 */
    readonly appId: string;
    /** 渠道标识。 */
    readonly channel: string;
    /** 当前本地资源版本。 */
    readonly localVersion?: string;
    /** 当前原生包版本。 */
    readonly nativeVersion?: string;
    /** 当前引擎版本。 */
    readonly engineVersion?: string;
}

/**
 * 热更新检查结果。
 */
export interface HotUpdateCheckResult {
    /** 当前运行时是否支持热更新。 */
    readonly supported: boolean;
    /** 是否存在可下载的新版本。 */
    readonly hasUpdate: boolean;
    /** 当前本地资源版本。 */
    readonly localVersion: string;
    /** 远端资源版本，不存在时为 null。 */
    readonly remoteVersion: string | null;
    /** 远端版本槽编号，不存在时为 null。 */
    readonly remoteVersionId: string | null;
    /** 需要下载的总文件数量。 */
    readonly totalFiles: number;
    /** 需要下载的总字节数。 */
    readonly totalBytes: number;
    /** 远端是否要求强制更新。 */
    readonly forceUpdate: boolean;
    /** 远端是否允许预下载。 */
    readonly preloadAllowed: boolean;
    /** 远端 manifest 元信息。 */
    readonly manifest?: HotUpdateManifestInfo;
    /** 远端 version.manifest 下发的发布门控。 */
    readonly releaseGate?: HotUpdateReleaseGate;
    /** 底层检查结果原始对象。 */
    readonly raw?: unknown;
}

/**
 * 热更新下载请求。
 */
export interface HotUpdateDownloadRequest {
    /** 下载模式。 */
    readonly mode: "preload" | "activate" | "resume";
    /** 本次下载写入的版本槽编号。 */
    readonly versionId: string;
    /** 关联的检查结果。 */
    readonly checkResult?: HotUpdateCheckResult | null;
}

/**
 * 热更新下载结果。
 */
export interface HotUpdateDownloadResult {
    /** 下载完成的版本槽编号。 */
    readonly versionId: string;
    /** 下载完成的资源版本号。 */
    readonly version: string;
    /** 下载完成的 manifest hash。 */
    readonly manifestHash: string;
    /** 需要下载的总文件数量。 */
    readonly totalFiles: number;
    /** 需要下载的总字节数。 */
    readonly totalBytes: number;
    /** 已下载文件数量。 */
    readonly downloadedFiles: number;
    /** 已下载字节数。 */
    readonly downloadedBytes: number;
    /** 激活该版本需要应用的搜索路径。 */
    readonly searchPaths: readonly string[];
    /** 本次下载是否恢复了未完成任务。 */
    readonly resumed: boolean;
    /** 最终仍失败的资源标识列表。 */
    readonly failedAssets: readonly string[];
    /** 下载完成后的 manifest 元信息。 */
    readonly manifest?: HotUpdateManifestInfo;
    /** 底层下载结果原始对象。 */
    readonly raw?: unknown;
}

/**
 * 热更新激活结果。
 */
export interface HotUpdateActivationResult {
    /** 激活后的版本槽编号。 */
    readonly activeVersionId: string;
    /** 激活前的版本槽编号。 */
    readonly previousVersionId: string | null;
    /** 本次激活是否需要重启。 */
    readonly restartRequired: boolean;
}

/**
 * 热更新激活选项。
 */
export interface HotUpdateActivationOptions {
    /** 是否立即把版本搜索路径应用到当前运行时。 */
    readonly applyRuntime?: boolean;
    /** 是否在激活后立即触发重启。 */
    readonly restart?: boolean;
}

/**
 * 热更新回滚结果。
 */
export interface HotUpdateRollbackResult {
    /** 回滚后的版本槽编号，回到内置包时为 null。 */
    readonly activeVersionId: string | null;
    /** 被回滚的版本槽编号。 */
    readonly rolledBackFrom: string | null;
    /** 是否已回到内置包资源。 */
    readonly embedded: boolean;
    /** 本次回滚是否需要重启。 */
    readonly restartRequired: boolean;
}

/**
 * 服务端发布门控。
 */
export interface HotUpdateReleaseGate {
    /** 发布门控编号，用于客户端记录一次性门控是否已处理。 */
    readonly id?: string;
    /** 发布阶段。 */
    readonly phase: HotUpdateReleasePhase;
    /** 目标资源版本号。 */
    readonly targetVersion?: string;
    /** 目标本地版本槽编号。 */
    readonly targetVersionId?: string;
    /** 门控适用的当前资源版本号列表；为空时表示不限制。 */
    readonly appliesToVersions?: readonly string[];
    /** 门控适用的当前本地版本槽编号列表；为空时表示不限制。 */
    readonly appliesToVersionIds?: readonly string[];
    /** 是否只允许同一客户端执行一次，需要配合 id 使用。 */
    readonly once?: boolean;
    /** 激活阶段目标版本未下载时，是否允许立即下载再激活。 */
    readonly allowDownloadOnActivate?: boolean;
    /** 下载阶段是否优先恢复未完成任务。 */
    readonly resumeDownload?: boolean;
}

/**
 * 发布门控执行结果。
 */
export interface HotUpdateReleaseGateResult {
    /** 输入发布阶段。 */
    readonly phase: HotUpdateReleasePhase;
    /** 实际执行动作。 */
    readonly action: HotUpdateReleaseGateAction;
    /** 目标资源版本号。 */
    readonly targetVersion: string | null;
    /** 目标本地版本槽编号。 */
    readonly targetVersionId: string | null;
    /** 热更新检查结果。 */
    readonly checkResult?: HotUpdateCheckResult;
    /** 下载结果。 */
    readonly downloadResult?: HotUpdateDownloadResult;
    /** 激活结果。 */
    readonly activationResult?: HotUpdateActivationResult;
    /** 回滚结果。 */
    readonly rollbackResult?: HotUpdateRollbackResult;
    /** 可记录或展示的结果说明。 */
    readonly message: string;
}

/**
 * 热更新版本槽信息。
 */
export interface HotUpdateVersionInfo {
    /** 版本槽编号。 */
    readonly versionId: string;
    /** 资源版本号。 */
    readonly version: string;
    /** 版本槽状态。 */
    readonly status: HotUpdateVersionStatus;
    /** 渠道标识。 */
    readonly channel: string;
    /** 对应原生包版本。 */
    readonly nativeVersion: string | null;
    /** 对应引擎版本。 */
    readonly engineVersion: string | null;
    /** manifest 哈希。 */
    readonly manifestHash: string;
    /** 总文件数量。 */
    readonly totalFiles: number;
    /** 总字节数。 */
    readonly totalBytes: number;
    /** 已下载文件数量。 */
    readonly downloadedFiles: number;
    /** 已下载字节数。 */
    readonly downloadedBytes: number;
    /** 激活该版本需要应用的搜索路径。 */
    readonly searchPaths: readonly string[];
    /** 版本槽创建时间戳。 */
    readonly createdAt: number;
    /** 版本槽激活时间戳。 */
    readonly activatedAt: number | null;
    /** 版本槽最近使用时间戳。 */
    readonly lastUsedAt: number | null;
    /** 版本健康状态。 */
    readonly health: HotUpdateVersionHealth;
}

/**
 * 当前激活热更新状态。
 */
export interface HotUpdateActiveState {
    /** 当前激活版本槽编号。 */
    readonly activeVersionId: string | null;
    /** 上一个激活版本槽编号。 */
    readonly previousVersionId: string | null;
    /** 当前版本激活时间戳。 */
    readonly activatedAt: number | null;
    /** 当前版本是否等待健康确认。 */
    readonly requiresHealthCheck: boolean;
    /** 等待健康确认期间已经启动的次数。 */
    readonly pendingHealthBoots: number;
    /** 当前激活版本搜索路径。 */
    readonly searchPaths: readonly string[];
}

/**
 * 热更新错误信息。
 */
export interface HotUpdateErrorInfo {
    /** 错误发生后的服务状态。 */
    readonly status: HotUpdateStatus;
    /** 错误发生的热更新阶段。 */
    readonly phase?: HotUpdatePhase;
    /** 可展示或记录的错误信息。 */
    readonly message: string;
    /** 关联资源标识。 */
    readonly assetId?: string;
    /** 底层错误码。 */
    readonly code?: string | number;
    /** Curl easy 错误码。 */
    readonly curleCode?: number;
    /** Curl multi 错误码。 */
    readonly curlmCode?: number;
    /** 原始异常对象。 */
    readonly cause?: unknown;
}

export type HotUpdateStatusHandler = (status: HotUpdateStatus, previousStatus: HotUpdateStatus) => void;

export type HotUpdateProgressHandler = (progress: HotUpdateProgress) => void;

export type HotUpdateErrorHandler = (error: HotUpdateErrorInfo) => void;

export type HotUpdateProgressReporter = (progress: HotUpdateProgress) => void;

/**
 * 引擎热更新后端协议。
 */
export interface HotUpdateBackend {
    /**
     * 检查远端是否存在可用更新。
     * @param request 检查请求。
     * @returns 检查结果。
     */
    checkForUpdate(request: HotUpdateCheckRequest): Promise<HotUpdateCheckResult>;

    /**
     * 下载热更新资源。
     * @param request 下载请求。
     * @param reportProgress 进度上报函数。
     * @returns 下载结果。
     */
    downloadUpdate(request: HotUpdateDownloadRequest, reportProgress: HotUpdateProgressReporter): Promise<HotUpdateDownloadResult>;

    /**
     * 恢复未完成的下载。
     * @param request 下载请求。
     * @param reportProgress 进度上报函数。
     * @returns 下载结果。
     */
    resumeUpdate?(request: HotUpdateDownloadRequest, reportProgress: HotUpdateProgressReporter): Promise<HotUpdateDownloadResult>;

    /**
     * 将指定版本应用到当前运行时。
     * @param version 版本槽信息。
     * @param context 应用上下文。
     * @returns 应用完成结果。
     */
    applyVersion?(version: HotUpdateVersionInfo, context: HotUpdateRuntimeApplyContext): Promise<void> | void;

    /**
     * 回退到内置包资源。
     * @param context 应用上下文。
     * @returns 回退完成结果。
     */
    rollbackToEmbedded?(context: HotUpdateRuntimeApplyContext): Promise<void> | void;

    /**
     * 释放后端资源。
     */
    dispose?(): void;
}

/**
 * 热更新版本槽存储协议。
 */
export interface HotUpdateVersionStore {
    /**
     * 读取当前激活状态。
     * @returns 当前激活状态。
     */
    getActiveState(): Promise<HotUpdateActiveState | null>;

    /**
     * 写入当前激活状态。
     * @param state 激活状态。
     */
    writeActiveState(state: HotUpdateActiveState): Promise<void>;

    /**
     * 清空当前激活状态。
     */
    clearActiveState(): Promise<void>;

    /**
     * 列出全部版本槽。
     * @returns 版本槽列表。
     */
    listVersions(): Promise<HotUpdateVersionInfo[]>;

    /**
     * 读取指定版本槽。
     * @param versionId 版本槽编号。
     * @returns 版本槽信息。
     */
    getVersion(versionId: string): Promise<HotUpdateVersionInfo | null>;

    /**
     * 保存版本槽信息。
     * @param version 版本槽信息。
     */
    saveVersion(version: HotUpdateVersionInfo): Promise<void>;

    /**
     * 删除指定版本槽。
     * @param versionId 版本槽编号。
     * @returns 是否删除成功。
     */
    deleteVersion?(versionId: string): Promise<boolean>;
}

/**
 * 启动前热更新搜索路径应用结果。
 */
export interface HotUpdateBootResult {
    /** 是否应用了热更新搜索路径。 */
    readonly applied: boolean;
    /** 应用的激活版本槽编号。 */
    readonly activeVersionId: string | null;
    /** 本次应用的搜索路径。 */
    readonly searchPaths: readonly string[];
    /** 启动阶段是否触发自动回滚。 */
    readonly rolledBack: boolean;
    /** 未应用时的原因。 */
    readonly reason?: string;
}
