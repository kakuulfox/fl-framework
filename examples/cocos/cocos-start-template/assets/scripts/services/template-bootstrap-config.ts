/**
 * 示例网络接入点配置。
 */
export interface ITemplateNetworkEndpointConfig {
    /** 接入点名称。 */
    name: string;

    /** 接入点地址。 */
    url: string;

    /** 是否启用安全连接。 */
    secure: boolean;

    /** 连接协议列表。 */
    protocols: string[];
}

/**
 * 示例网络配置。
 */
export interface ITemplateNetworkConfig {
    /** 默认握手通道编号。 */
    defaultChannelId: number;

    /** 握手协议名称。 */
    handshakeProtocol: string;

    /** 握手等待秒数。 */
    handshakeDelaySeconds: number;

    /** 默认接入点。 */
    gateway: ITemplateNetworkEndpointConfig;

    /** 备用接入点列表。 */
    backupGateways: ITemplateNetworkEndpointConfig[];
}

/**
 * 示例资源预热配置。
 */
export interface ITemplatePreloadConfig {
    /** 需要预热的 UI 编号列表。 */
    preloadUIIds: number[];

    /** 需要预热的 bundle 名称列表。 */
    preloadBundles: string[];
}

/**
 * 示例功能开关配置。
 */
export interface ITemplateFeatureFlags {
    /** 是否启用热更流程占位。 */
    enableHotUpdate: boolean;

    /** 是否启用本地 mock 握手。 */
    enableMockHandshake: boolean;

    /** 是否恢复本地语言设置。 */
    enableLocalizationRestore: boolean;
}

/**
 * 示例热更发布阶段。
 */
export type TemplateHotUpdateReleasePhase =
    | "disabled"
    | "preload"
    | "activate"
    | "force_activate"
    | "rollback"
    | "rollback_to_embedded";

/**
 * 示例热更配置。
 */
export interface ITemplateHotUpdateConfig {
    /** 热更应用标识。 */
    appId: string;

    /** 热更渠道标识。 */
    channel: string;

    /** 是否使用 Cocos native 热更后端。 */
    useNativeUpdater: boolean;

    /** Cocos 包体内置 local manifest 路径。 */
    localManifestUrl: string;

    /** 当前本地资源版本。 */
    currentVersion: string;

    /** 目标远端资源版本。 */
    targetVersion: string;

    /** 目标本地版本槽编号，通常由服务端发布门控下发。 */
    targetVersionId: string;

    /** 服务端发布门控阶段。 */
    releasePhase: TemplateHotUpdateReleasePhase;

    /** 远端清单版本号。 */
    manifestVersion: string;

    /** 远端清单地址。 */
    manifestUrl: string;

    /** 远端资源包根路径。 */
    packageBaseUrl: string;

    /** 预估需要更新的 bundle 列表。 */
    changedBundles: string[];

    /** 预估下载字节数。 */
    estimatedDownloadBytes: number;

    /** 更新完成后是否需要重启资源容器。 */
    forceRestartAfterUpdate: boolean;

    /** 激活阶段目标版本未预下载时，是否允许立即下载再激活。 */
    allowDownloadOnActivate: boolean;

    /** 下载阶段是否优先恢复未完成任务。 */
    resumeDownload: boolean;

    /** Cocos native 下载最大并发数。 */
    maxConcurrentTask: number;

    /** 原生包版本。 */
    nativeVersion: string;

    /** Cocos 引擎版本。 */
    engineVersion: string;

    /** Native validation report output path. Empty in normal builds. */
    validationReportPath?: string;

    /** Quit the native app after writing validation report. */
    validationAutoQuit?: boolean;
}

/**
 * 示例启动配置。
 * 用于描述 template 在配置加载、网络准备和资源预热阶段需要的基础参数。
 */
export interface ITemplateBootstrapConfig {
    /** 项目名称。 */
    projectName: string;

    /** 配置版本号。 */
    configVersion: string;

    /** 运行环境标识。 */
    environment: string;

    /** 默认语言。 */
    defaultLanguage: string;

    /** 握手显示文案。 */
    handshakeMessage: string;

    /** 网络配置。 */
    network: ITemplateNetworkConfig;

    /** 资源预热配置。 */
    preload: ITemplatePreloadConfig;

    /** 热更配置。 */
    hotUpdate: ITemplateHotUpdateConfig;

    /** 功能开关配置。 */
    features: ITemplateFeatureFlags;
}

/**
 * 示例握手结果。
 * 用于在状态面板和首页展示网络准备阶段的最终状态。
 */
export interface ITemplateHandshakeResult {
    /** 握手所使用的通道编号。 */
    channelId: number;

    /** 通道当前状态说明。 */
    channelState: string;

    /** 握手协议名称。 */
    protocol: string;

    /** 当前握手接入点名称。 */
    gatewayName: string;

    /** 当前握手接入点地址。 */
    gatewayUrl: string;

    /** 实际选择的接入协议列表。 */
    gatewayProtocols: string[];

    /** 登录鉴权模式。 */
    authMode: string;

    /** 握手流水阶段列表。 */
    handshakeStages: string[];

    /** 最终路由到的逻辑服标识。 */
    routeKey: string;

    /** 握手阶段附带的说明文案。 */
    message: string;

    /** 示例会话编号。 */
    sessionId: string;

    /** 示例鉴权票据。 */
    authToken: string;
}

/**
 * 示例网络握手进度。
 * 用于把“发现接入点 -> 认证 -> 选择网关 -> ready”的实时状态同步给状态面板与首页 UI。
 */
export interface ITemplateHandshakeProgress {
    /** 当前握手子阶段。 */
    phase: "idle" | "discovering" | "authenticating" | "selecting-gateway" | "ready";

    /** 当前阶段进度，范围 `0 - 1`。 */
    progress: number;

    /** 当前命中的接入点名称。 */
    currentGateway: string | null;

    /** 当前阶段说明文案。 */
    message: string;

}

/**
 * 示例热更结果。
 * 用于描述启动阶段热更检查或下载准备的最终结果。
 */
export interface ITemplateHotUpdateResult {
    /** 热更阶段结果类型。 */
    state: "disabled" | "up-to-date" | "preloaded" | "activated" | "rolled-back" | "waiting" | "applied";

    /** 当前包体版本。 */
    currentVersion: string;

    /** 目标远端版本。 */
    targetVersion: string;

    /** 当前匹配到的远端清单版本。 */
    manifestVersion: string;

    /** 热更清单来源。 */
    manifestSource: string;

    /** 远端资源包根路径。 */
    packageBaseUrl: string;

    /** 本次判定涉及的 bundle 列表。 */
    changedBundles: string[];

    /** 预估下载字节数。 */
    downloadSizeBytes: number;

    /** 实际已下载字节数。 */
    downloadedBytes: number;

    /** 本次已下载的 bundle 列表。 */
    downloadedBundles: string[];

    /** 本次已应用的 bundle 列表。 */
    appliedBundles: string[];

    /** 更新完成后是否需要重启资源容器。 */
    forceRestartAfterUpdate: boolean;

    /** 热更阶段说明文案。 */
    message: string;

    /** Local slot id selected by the release gate. */
    targetVersionId?: string | null;

    /** Downloaded file count reported by the native updater. */
    downloadedFiles?: number;

    /** Total changed file count reported by the native updater. */
    totalFiles?: number;

    /** Whether the native updater reported a resume-capable download path. */
    resumed?: boolean;

    /** Failed assets observed before retrying failed downloads. */
    failedAssets?: string[];

    /** Highest retry count observed in native progress events. */
    retryCountMax?: number;

    /** Whether any native progress event came from failed-asset retry. */
    sawRetry?: boolean;

    /** Whether any native progress event reported resume state. */
    sawResuming?: boolean;

    /** Progress samples captured for validation and diagnostics. */
    progressSamples?: ITemplateHotUpdateProgress[];

    /** Version id activated by this run, when applicable. */
    activeVersionId?: string | null;

    /** Previous active version id observed by activation, when applicable. */
    previousVersionId?: string | null;

    /** Rollback details returned by the release gate. */
    rollback?: {
        activeVersionId: string | null;
        rolledBackFrom: string | null;
        embedded: boolean;
        restartRequired: boolean;
    };
}

/**
 * 示例热更进度。
 * 用于把“检查更新 -> 下载 -> 应用”的实时状态同步给状态面板与首页 UI。
 */
export interface ITemplateHotUpdateProgress {
    /** 当前热更子阶段。 */
    phase: "idle" | "checking" | "downloading" | "applying" | "completed" | "skipped";

    /** 当前阶段进度，范围 `0 - 1`。 */
    progress: number;

    /** 当前已下载字节数。 */
    downloadedBytes: number;

    /** 当前目标总字节数。 */
    totalBytes: number;

    /** 当前正在处理的 bundle 名称。 */
    currentBundle: string | null;

    /** 当前阶段说明文案。 */
    message: string;
}

/**
 * 启动阶段状态枚举值。
 */
export type TemplateStageStatus = "idle" | "running" | "success" | "failed";

export interface ITemplateHotUpdateProgress {
    /** Downloaded file count reported by the native updater. */
    downloadedFiles?: number;

    /** Total changed file count reported by the native updater. */
    totalFiles?: number;

    /** Native updater speed estimate in bytes per second. */
    speedBytesPerSecond?: number;

    /** Native updater remaining time estimate. */
    estimatedRemainingSeconds?: number | null;

    /** Whether the native updater is resuming an unfinished task. */
    isResuming?: boolean;

    /** Native failed-asset retry count. */
    retryCount?: number;
}
