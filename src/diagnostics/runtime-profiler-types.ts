import { FLLogEntry, FLLogLevel } from "../base/fl-logger";
import {
    RuntimeDiagnosticsCaptureOptions,
    RuntimeDiagnosticsSnapshot,
    RuntimeMemorySnapshot
} from "./runtime-diagnostics-types";

/**
 * Runtime Profiler 计数器。
 * 用于承载宿主引擎 Profiler 暴露的扩展指标，例如 Cocos 的 logic/render/physics/frame 耗时或内存计数。
 */
export interface RuntimeProfilerCounter {
    /** 计数器稳定名称。 */
    readonly name: string;
    /** 计数器展示名称。 */
    readonly label?: string;
    /** 当前计数器值。 */
    readonly value: number | string | boolean | null;
    /** 计数器单位。 */
    readonly unit?: string;
    /** 计数器数据来源。 */
    readonly source?: string;
}

/**
 * Runtime Profiler 计数器索引。
 */
export interface RuntimeProfilerCounterMap {
    /** 按计数器稳定名称索引的计数器。 */
    readonly [name: string]: RuntimeProfilerCounter;
}

/**
 * Runtime Profiler 可配置项。
 */
export interface RuntimeProfilerOptions {
    /** 最大帧采样数量。 */
    readonly maxFrameSamples?: number;
    /** 最大趋势采样数量。 */
    readonly maxTrendSamples?: number;
    /** 最大日志缓存数量。 */
    readonly maxLogEntries?: number;
    /** 最大时间线事件缓存数量。 */
    readonly maxTimelineEvents?: number;
    /** 最大资源归因记录数量。 */
    readonly maxResourceAttributions?: number;
    /** 慢帧阈值，单位毫秒。 */
    readonly slowFrameThresholdMs?: number;
    /** 健康告警阈值。 */
    readonly healthThresholds?: RuntimeProfilerHealthThresholdOptions;
    /** 专业 profiler 监控配置。 */
    readonly monitor?: RuntimeProfilerMonitorOptions;
}

/**
 * Runtime Profiler 当前生效配置。
 */
export interface RuntimeProfilerSettings {
    /** 最大帧采样数量。 */
    readonly maxFrameSamples: number;
    /** 最大趋势采样数量。 */
    readonly maxTrendSamples: number;
    /** 最大日志缓存数量。 */
    readonly maxLogEntries: number;
    /** 最大时间线事件缓存数量。 */
    readonly maxTimelineEvents: number;
    /** 最大资源归因记录数量。 */
    readonly maxResourceAttributions: number;
    /** 慢帧阈值，单位毫秒。 */
    readonly slowFrameThresholdMs: number;
    /** 健康告警阈值。 */
    readonly healthThresholds: RuntimeProfilerHealthThresholds;
    /** 专业 profiler 监控配置。 */
    readonly monitor: RuntimeProfilerMonitorSettings;
}

/**
 * 引擎渲染性能统计。
 */
export interface RuntimeProfilerRenderStats {
    /** 当前运行环境是否提供渲染统计。 */
    readonly supported: boolean;
    /** 数据来源，例如 `cocos-gfx-device`、`unity-profiler`。 */
    readonly source: string;
    /** Draw Call 数量。 */
    readonly drawCalls?: number;
    /** Instance 数量。 */
    readonly instances?: number;
    /** Batch 数量；只有宿主 profiler 暴露时才有值。 */
    readonly batches?: number;
    /** 三角形数量。 */
    readonly triangles?: number;
    /** 顶点数量；如果引擎不直接暴露，可由适配器估算。 */
    readonly vertices?: number;
    /** 当前场景节点数量；由 adapter 统计，可能是估算值。 */
    readonly nodeCount?: number;
    /** 材质数量；只有宿主 profiler 或 adapter 暴露时才有值。 */
    readonly materialCount?: number;
    /** Shader 数量；只有宿主 profiler 或 adapter 暴露时才有值。 */
    readonly shaderCount?: number;
    /** CPU frame breakdown，单位毫秒；只有宿主 profiler 暴露时才有值。 */
    readonly cpuFrameMs?: number;
    /** GPU frame breakdown，单位毫秒；只有宿主 profiler 暴露时才有值。 */
    readonly gpuFrameMs?: number;
    /** 纹理显存/纹理内存，单位字节。 */
    readonly textureMemoryBytes?: number;
    /** Buffer 显存/缓冲内存，单位字节。 */
    readonly bufferMemoryBytes?: number;
    /** 渲染器名称。 */
    readonly renderer?: string;
    /** GPU/驱动厂商。 */
    readonly vendor?: string;
    /** 图形 API。 */
    readonly gfxAPI?: string | number;
    /** 宿主引擎 Profiler 原始计数器。 */
    readonly counters?: readonly RuntimeProfilerCounter[];
    /** 宿主引擎 Profiler 原始计数器索引，便于按名称读取。 */
    readonly counterMap?: RuntimeProfilerCounterMap;
    /** 采样备注，例如“顶点由三角面估算”。 */
    readonly notes?: readonly string[];
}

/**
 * Runtime Profiler 渲染采样器。
 * 由 Cocos / Unity / Godot 等引擎适配层提供，核心模块只消费统一快照协议。
 */
export interface IRuntimeProfilerRenderSampler {
    /**
     * 采集当前引擎渲染统计快照。
     * @returns 渲染统计快照。
     */
    captureRenderStats(): RuntimeProfilerRenderStats;
}

/**
 * Runtime Profiler 内存采样上下文。
 * 由核心模块在采集快照时传给引擎适配器，用于合并默认内存和渲染内存信息。
 */
export interface RuntimeProfilerMemorySamplerContext {
    /** 当前采样时间戳，单位毫秒。*/
    readonly capturedAt: number;
    /** 默认 JS/Node 内存快照。*/
    readonly baseMemory: RuntimeMemorySnapshot;
    /** 当前渲染采样结果。*/
    readonly render: RuntimeProfilerRenderStats;
}

/**
 * Runtime Profiler 内存采样器。
 * 由 Cocos / Unity / Godot 等引擎适配层提供，用于补充宿主总内存、显存、贴图和 buffer 等指标。
 */
export interface IRuntimeProfilerMemorySampler {
    /**
     * 采集当前宿主内存统计快照。
     * @param context 内存采样上下文。
     * @returns 内存统计快照。
     */
    captureMemoryStats(context: RuntimeProfilerMemorySamplerContext): RuntimeMemorySnapshot;
}

/**
 * 单帧性能采样。
 */
export interface RuntimeProfilerFrameSample {
    /** 采样时间戳，单位毫秒。 */
    readonly timestamp: number;
    /** 当前帧耗时，单位毫秒。 */
    readonly deltaMs: number;
    /** 当前帧换算 FPS。 */
    readonly fps: number;
}

/**
 * 帧性能统计摘要。
 */
export interface RuntimeProfilerFrameStats {
    /** 有效帧采样数量。 */
    readonly sampleCount: number;
    /** 最新 FPS。 */
    readonly currentFps: number;
    /** 平均 FPS。 */
    readonly averageFps: number;
    /** 最低 FPS。 */
    readonly minFps: number;
    /** 最高 FPS。 */
    readonly maxFps: number;
    /** 最新帧耗时，单位毫秒。 */
    readonly currentFrameMs: number;
    /** 平均帧耗时，单位毫秒。 */
    readonly averageFrameMs: number;
    /** 最小帧耗时，单位毫秒。 */
    readonly minFrameMs: number;
    /** 最大帧耗时，单位毫秒。 */
    readonly maxFrameMs: number;
    /** 慢帧数量。 */
    readonly slowFrameCount: number;
    /** 慢帧占比。 */
    readonly slowFrameRatio: number;
    /** 原始帧采样。 */
    readonly samples: readonly RuntimeProfilerFrameSample[];
}

/**
 * Runtime Profiler 日志查询条件。
 */
export interface RuntimeProfilerLogQueryOptions {
    /** 精确匹配日志等级。 */
    readonly levels?: readonly FLLogLevel[];
    /** 最低日志等级。 */
    readonly minLevel?: FLLogLevel;
    /** 文本搜索条件。 */
    readonly searchText?: string;
    /** 仅返回大于该序号的日志。 */
    readonly sinceSequence?: number;
    /** 返回数量上限。 */
    readonly limit?: number;
    /** 是否按新日志在前返回。 */
    readonly reverse?: boolean;
}

/**
 * Runtime Profiler 日志统计摘要。
 */
export interface RuntimeProfilerLogSummary {
    /** 当前缓冲中的日志总数。 */
    readonly totalCount: number;
    /** 本次查询可见日志数。 */
    readonly visibleCount: number;
    /** debug 数量。 */
    readonly debugCount: number;
    /** info 数量。 */
    readonly infoCount: number;
    /** warn 数量。 */
    readonly warnCount: number;
    /** error 数量。 */
    readonly errorCount: number;
    /** group 数量。 */
    readonly groupCount: number;
    /** groupEnd 数量。 */
    readonly groupEndCount: number;
}

/** Runtime Profiler 时间线事件级别。 */
export type RuntimeProfilerTimelineSeverity = "info" | "warning" | "error";

/** Runtime Profiler 时间线事件分类。 */
export type RuntimeProfilerTimelineCategory =
    | "framework"
    | "ui"
    | "asset"
    | "network"
    | "procedure"
    | "entity"
    | "objectPool"
    | "render"
    | "memory"
    | "log"
    | "custom";

/** Runtime Profiler 时间线事件输入。 */
export interface RuntimeProfilerTimelineEventInput {
    /** 稳定事件分类；允许 adapter 使用自定义分类保持向前兼容。 */
    readonly category: RuntimeProfilerTimelineCategory | string;
    /** 事件名称。 */
    readonly name: string;
    /** 事件来源，例如模块、adapter 或系统名。 */
    readonly source?: string;
    /** 事件级别，默认 `info`。 */
    readonly severity?: RuntimeProfilerTimelineSeverity;
    /** 事件时间戳，单位毫秒，默认 `Date.now()`。 */
    readonly timestamp?: number;
    /** 事件持续时间，单位毫秒。 */
    readonly durationMs?: number;
    /** 归属对象类型，例如 `ui`、`entity`、`asset` 或 `network`。 */
    readonly ownerType?: string;
    /** 归属对象 id。 */
    readonly ownerId?: string;
    /** 关联 id，用于把一组事件串成同一条链路。 */
    readonly correlationId?: string;
    /** 过滤和聚合标签。 */
    readonly tags?: readonly string[];
    /** 结构化附加数据。移动端运行时应保持小对象。 */
    readonly data?: Readonly<Record<string, unknown>>;
}

/** RuntimeProfilerModule 缓存的时间线事件。 */
export interface RuntimeProfilerTimelineEvent extends RuntimeProfilerTimelineEventInput {
    /** Profiler 内单调递增事件序号。 */
    readonly sequence: number;
    /** 事件时间戳，单位毫秒。 */
    readonly timestamp: number;
    /** 事件级别。 */
    readonly severity: RuntimeProfilerTimelineSeverity;
}

/** Runtime Profiler 时间线查询参数。 */
export interface RuntimeProfilerTimelineQueryOptions {
    /** 按分类过滤。 */
    readonly categories?: readonly string[];
    /** 按级别过滤。 */
    readonly severities?: readonly RuntimeProfilerTimelineSeverity[];
    /** 按来源过滤。 */
    readonly sources?: readonly string[];
    /** 对分类、名称、来源、归属和标签做文本搜索。 */
    readonly searchText?: string;
    /** 仅返回序号大于该值的事件。 */
    readonly sinceSequence?: number;
    /** 返回数量上限。 */
    readonly limit?: number;
    /** 是否按新事件在前返回。 */
    readonly reverse?: boolean;
}

/** 时间线分类摘要。 */
export interface RuntimeProfilerTimelineCategorySummary {
    /** 时间线分类。 */
    readonly category: string;
    /** 该分类事件数量。 */
    readonly count: number;
    /** 该分类 warning 事件数量。 */
    readonly warningCount: number;
    /** 该分类 error 事件数量。 */
    readonly errorCount: number;
}

/** 时间线摘要。 */
export interface RuntimeProfilerTimelineSummary {
    /** 当前缓冲中的时间线事件总数。 */
    readonly totalCount: number;
    /** 本次查询可见时间线事件数。 */
    readonly visibleCount: number;
    /** 当前缓冲中的 warning 事件数量。 */
    readonly warningCount: number;
    /** 当前缓冲中的 error 事件数量。 */
    readonly errorCount: number;
    /** 按分类聚合的摘要。 */
    readonly categories: readonly RuntimeProfilerTimelineCategorySummary[];
}

/** Runtime Profiler 资源类型。 */
export type RuntimeProfilerResourceKind =
    | "bundle"
    | "asset"
    | "prefab"
    | "texture"
    | "buffer"
    | "material"
    | "audio"
    | "scene"
    | "script"
    | "custom";

/** Runtime Profiler 资源归因输入。 */
export interface RuntimeProfilerResourceAttributionInput {
    /** 稳定归因 id，建议带模块前缀避免冲突。 */
    readonly id: string;
    /** 资源类型；允许 adapter 使用自定义类型保持向前兼容。 */
    readonly kind: RuntimeProfilerResourceKind | string;
    /** 资源 key、路径、url、bundle key 或引擎原生 id。 */
    readonly key: string;
    /** 来源，例如 `FLAssetModule`、`cocos` 或 `unity`。 */
    readonly source?: string;
    /** 所有者类型，例如 `ui`、`entity`、`procedure` 或 `system`。 */
    readonly ownerType?: string;
    /** 所有者 id。 */
    readonly ownerId?: string;
    /** 所有者展示名。 */
    readonly ownerName?: string;
    /** 引用计数。 */
    readonly refCount?: number;
    /** 估算 CPU/运行时内存，单位字节。 */
    readonly sizeBytes?: number;
    /** 估算 GPU 内存，单位字节。 */
    readonly gpuMemoryBytes?: number;
    /** 资源依赖 id 或 key。 */
    readonly dependencies?: readonly string[];
    /** 过滤和聚合标签。 */
    readonly tags?: readonly string[];
    /** 结构化附加数据。移动端运行时应保持小对象。 */
    readonly data?: Readonly<Record<string, unknown>>;
}

/** RuntimeProfilerModule 缓存的资源归因记录。 */
export interface RuntimeProfilerResourceAttribution extends RuntimeProfilerResourceAttributionInput {
    /** 最后更新时间戳，单位毫秒。 */
    readonly lastUpdated: number;
}

/** Runtime Profiler 资源归因查询参数。 */
export interface RuntimeProfilerResourceQueryOptions {
    /** 按资源类型过滤。 */
    readonly kinds?: readonly string[];
    /** 按所有者类型过滤。 */
    readonly ownerTypes?: readonly string[];
    /** 按来源过滤。 */
    readonly sources?: readonly string[];
    /** 对 id、类型、key、所有者、来源、依赖和标签做文本搜索。 */
    readonly searchText?: string;
    /** 返回数量上限。 */
    readonly limit?: number;
    /** 是否按最近更新在前返回。 */
    readonly reverse?: boolean;
}

/** 资源归因分组摘要。 */
export interface RuntimeProfilerResourceGroupSummary {
    /** 分组 key。 */
    readonly key: string;
    /** 分组记录数量。 */
    readonly count: number;
    /** 分组 CPU/运行时内存估算，单位字节。 */
    readonly sizeBytes: number;
    /** 分组 GPU 内存估算，单位字节。 */
    readonly gpuMemoryBytes: number;
}

/** 资源归因摘要。 */
export interface RuntimeProfilerResourceSummary {
    /** 当前缓冲中的资源归因记录总数。 */
    readonly totalCount: number;
    /** 本次查询可见资源归因记录数。 */
    readonly visibleCount: number;
    /** 可见资源 CPU/运行时内存估算总量，单位字节。 */
    readonly totalSizeBytes: number;
    /** 可见资源 GPU 内存估算总量，单位字节。 */
    readonly totalGpuMemoryBytes: number;
    /** 可见资源依赖数量。 */
    readonly dependencyCount: number;
    /** 按资源类型聚合的摘要。 */
    readonly byKind: readonly RuntimeProfilerResourceGroupSummary[];
    /** 按所有者类型聚合的摘要。 */
    readonly byOwnerType: readonly RuntimeProfilerResourceGroupSummary[];
}

/** Runtime Profiler 健康状态。 */
export type RuntimeProfilerHealthSeverity = "ok" | "warning" | "error";

/** Runtime Profiler 健康告警。 */
export interface RuntimeProfilerHealthAlert {
    /** 告警级别。 */
    readonly severity: Exclude<RuntimeProfilerHealthSeverity, "ok">;
    /** 告警来源。 */
    readonly source: string;
    /** 告警说明。 */
    readonly message: string;
}

/** Runtime Profiler 健康摘要。 */
export interface RuntimeProfilerHealthSummary {
    /** 当前最严重的健康状态。 */
    readonly severity: RuntimeProfilerHealthSeverity;
    /** 错误数量。 */
    readonly errorCount: number;
    /** 警告数量。 */
    readonly warningCount: number;
    /** 告警列表。 */
    readonly alerts: readonly RuntimeProfilerHealthAlert[];
}

/** Runtime Profiler 健康阈值配置。 */
export interface RuntimeProfilerHealthThresholdOptions {
    /** 平均 FPS 低于该值时产生 warning。 */
    readonly warnAverageFps?: number;
    /** 平均 FPS 低于该值时产生 error。 */
    readonly errorAverageFps?: number;
    /** 慢帧比例达到该值时产生 warning。 */
    readonly warnSlowFrameRatio?: number;
    /** 慢帧比例达到该值时产生 error。 */
    readonly errorSlowFrameRatio?: number;
    /** Draw Call 达到该值时产生 warning。 */
    readonly warnDrawCalls?: number;
    /** 三角形数量达到该值时产生 warning。 */
    readonly warnTriangles?: number;
    /** GPU/渲染资源内存达到该字节数时产生 warning。 */
    readonly warnGpuMemoryBytes?: number;
    /** GPU/渲染资源内存达到该字节数时产生 error。 */
    readonly errorGpuMemoryBytes?: number;
    /** 趋势窗口内内存上涨达到该字节数时产生 warning。 */
    readonly warnMemoryGrowthBytes?: number;
    /** 趋势窗口内内存上涨达到该字节数时产生 error。 */
    readonly errorMemoryGrowthBytes?: number;
}

/** Runtime Profiler 生效健康阈值。 */
export interface RuntimeProfilerHealthThresholds {
    /** 平均 FPS 低于该值时产生 warning。 */
    readonly warnAverageFps: number;
    /** 平均 FPS 低于该值时产生 error。 */
    readonly errorAverageFps: number;
    /** 慢帧比例达到该值时产生 warning。 */
    readonly warnSlowFrameRatio: number;
    /** 慢帧比例达到该值时产生 error。 */
    readonly errorSlowFrameRatio: number;
    /** Draw Call 达到该值时产生 warning。 */
    readonly warnDrawCalls: number;
    /** 三角形数量达到该值时产生 warning。 */
    readonly warnTriangles: number;
    /** GPU/渲染资源内存达到该字节数时产生 warning。 */
    readonly warnGpuMemoryBytes: number;
    /** GPU/渲染资源内存达到该字节数时产生 error。 */
    readonly errorGpuMemoryBytes: number;
    /** 趋势窗口内内存上涨达到该字节数时产生 warning。 */
    readonly warnMemoryGrowthBytes: number;
    /** 趋势窗口内内存上涨达到该字节数时产生 error。 */
    readonly errorMemoryGrowthBytes: number;
}

/** Runtime Profiler 规则检测范围。 */
export type RuntimeProfilerRuleScope =
    | "performance"
    | "memory"
    | "resources"
    | "logs"
    | "framework"
    | "ui"
    | "entity"
    | "network"
    | "objectPool"
    | "diagnostics";

/** Runtime Profiler 规则阈值配置。 */
export interface RuntimeProfilerRuleThresholdOptions {
    /** warning 级日志数量阈值。 */
    readonly warnLogCount?: number;
    /** error 级日志数量阈值。 */
    readonly errorLogCount?: number;
    /** warning 级资源记录数量阈值。 */
    readonly warnResourceCount?: number;
    /** error 级资源记录数量阈值。 */
    readonly errorResourceCount?: number;
    /** warning 级资源 CPU 内存阈值，单位字节。 */
    readonly warnResourceMemoryBytes?: number;
    /** error 级资源 CPU 内存阈值，单位字节。 */
    readonly errorResourceMemoryBytes?: number;
    /** warning 级资源 GPU 内存阈值，单位字节。 */
    readonly warnResourceGpuMemoryBytes?: number;
    /** error 级资源 GPU 内存阈值，单位字节。 */
    readonly errorResourceGpuMemoryBytes?: number;
    /** warning 级 UI 活跃数量阈值。 */
    readonly warnActiveUiCount?: number;
    /** warning 级 UI 活跃数量单次增长阈值。 */
    readonly warnActiveUiGrowthCount?: number;
    /** error 级 UI 活跃数量单次增长阈值。 */
    readonly errorActiveUiGrowthCount?: number;
    /** warning 级实体活跃数量阈值。 */
    readonly warnActiveEntityCount?: number;
    /** warning 级实体活跃数量单次增长阈值。 */
    readonly warnActiveEntityGrowthCount?: number;
    /** error 级实体活跃数量单次增长阈值。 */
    readonly errorActiveEntityGrowthCount?: number;
    /** warning 级对象池活跃数量阈值。 */
    readonly warnActiveObjectPoolCount?: number;
    /** warning 级对象池活跃数量单次增长阈值。 */
    readonly warnActiveObjectPoolGrowthCount?: number;
    /** error 级对象池活跃数量单次增长阈值。 */
    readonly errorActiveObjectPoolGrowthCount?: number;
    /** warning 级资源记录数量单次增长阈值。 */
    readonly warnResourceGrowthCount?: number;
    /** error 级资源记录数量单次增长阈值。 */
    readonly errorResourceGrowthCount?: number;
    /** warning 级网络问题数量阈值。 */
    readonly warnNetworkIssueCount?: number;
    /** warning 级诊断问题数量阈值。 */
    readonly warnDiagnosticsIssueCount?: number;
    /** error 级诊断问题数量阈值。 */
    readonly errorDiagnosticsIssueCount?: number;
}

/** Runtime Profiler 生效规则阈值。 */
export interface RuntimeProfilerRuleThresholds {
    /** warning 级日志数量阈值。 */
    readonly warnLogCount: number;
    /** error 级日志数量阈值。 */
    readonly errorLogCount: number;
    /** warning 级资源记录数量阈值。 */
    readonly warnResourceCount: number;
    /** error 级资源记录数量阈值。 */
    readonly errorResourceCount: number;
    /** warning 级资源 CPU 内存阈值，单位字节。 */
    readonly warnResourceMemoryBytes: number;
    /** error 级资源 CPU 内存阈值，单位字节。 */
    readonly errorResourceMemoryBytes: number;
    /** warning 级资源 GPU 内存阈值，单位字节。 */
    readonly warnResourceGpuMemoryBytes: number;
    /** error 级资源 GPU 内存阈值，单位字节。 */
    readonly errorResourceGpuMemoryBytes: number;
    /** warning 级 UI 活跃数量阈值。 */
    readonly warnActiveUiCount: number;
    /** warning 级 UI 活跃数量单次增长阈值。 */
    readonly warnActiveUiGrowthCount: number;
    /** error 级 UI 活跃数量单次增长阈值。 */
    readonly errorActiveUiGrowthCount: number;
    /** warning 级实体活跃数量阈值。 */
    readonly warnActiveEntityCount: number;
    /** warning 级实体活跃数量单次增长阈值。 */
    readonly warnActiveEntityGrowthCount: number;
    /** error 级实体活跃数量单次增长阈值。 */
    readonly errorActiveEntityGrowthCount: number;
    /** warning 级对象池活跃数量阈值。 */
    readonly warnActiveObjectPoolCount: number;
    /** warning 级对象池活跃数量单次增长阈值。 */
    readonly warnActiveObjectPoolGrowthCount: number;
    /** error 级对象池活跃数量单次增长阈值。 */
    readonly errorActiveObjectPoolGrowthCount: number;
    /** warning 级资源记录数量单次增长阈值。 */
    readonly warnResourceGrowthCount: number;
    /** error 级资源记录数量单次增长阈值。 */
    readonly errorResourceGrowthCount: number;
    /** warning 级网络问题数量阈值。 */
    readonly warnNetworkIssueCount: number;
    /** warning 级诊断问题数量阈值。 */
    readonly warnDiagnosticsIssueCount: number;
    /** error 级诊断问题数量阈值。 */
    readonly errorDiagnosticsIssueCount: number;
}

/** Runtime Profiler 专业监控配置。 */
export interface RuntimeProfilerMonitorOptions {
    /** 是否启用 profiler 监控。 */
    readonly enabled?: boolean;
    /** release 构建是否允许 profiler。 */
    readonly allowInRelease?: boolean;
    /** 建议采样间隔，单位毫秒。 */
    readonly samplingIntervalMs?: number;
    /** 建议面板刷新间隔，单位毫秒。 */
    readonly panelRefreshIntervalMs?: number;
    /** 是否允许远程上报。 */
    readonly remoteUploadEnabled?: boolean;
    /** 面板详情最大行数。 */
    readonly maxPanelLines?: number;
    /** 日志面板最大行数。 */
    readonly maxLogLines?: number;
    /** 是否保留原始日志 message/optionalParams；默认关闭，只保留脱敏文本。 */
    readonly captureLogPayloads?: boolean;
    /** 是否对 profiler 缓冲和导出的日志文本做脱敏；默认开启。 */
    readonly redactLogText?: boolean;
    /** 自定义日志脱敏正则字符串；匹配片段会替换为 `[redacted]`。 */
    readonly logRedactionPatterns?: readonly string[];
    /** 内置规则阈值。 */
    readonly rules?: RuntimeProfilerRuleThresholdOptions;
}

/** Runtime Profiler 生效专业监控配置。 */
export interface RuntimeProfilerMonitorSettings {
    /** 是否启用 profiler 监控。 */
    readonly enabled: boolean;
    /** release 构建是否允许 profiler。 */
    readonly allowInRelease: boolean;
    /** 建议采样间隔，单位毫秒。 */
    readonly samplingIntervalMs: number;
    /** 建议面板刷新间隔，单位毫秒。 */
    readonly panelRefreshIntervalMs: number;
    /** 是否允许远程上报。 */
    readonly remoteUploadEnabled: boolean;
    /** 面板详情最大行数。 */
    readonly maxPanelLines: number;
    /** 日志面板最大行数。 */
    readonly maxLogLines: number;
    /** 是否保留原始日志 message/optionalParams；默认关闭，只保留脱敏文本。 */
    readonly captureLogPayloads: boolean;
    /** 是否对 profiler 缓冲和导出的日志文本做脱敏；默认开启。 */
    readonly redactLogText: boolean;
    /** 自定义日志脱敏正则字符串；匹配片段会替换为 `[redacted]`。 */
    readonly logRedactionPatterns: readonly string[];
    /** 内置规则阈值。 */
    readonly rules: RuntimeProfilerRuleThresholds;
}

/** Runtime Profiler 规则检测结果。 */
export interface RuntimeProfilerRuleResult {
    /** 规则稳定编号。 */
    readonly id: string;
    /** 规则检测范围。 */
    readonly scope: RuntimeProfilerRuleScope;
    /** 规则显示名称。 */
    readonly label: string;
    /** 规则状态级别。 */
    readonly severity: RuntimeProfilerHealthSeverity;
    /** 规则说明。 */
    readonly message: string;
    /** 当前观测值。 */
    readonly value?: number | string | boolean | null;
    /** 命中的阈值。 */
    readonly threshold?: number | string | boolean | null;
    /** 数值单位。 */
    readonly unit?: string;
    /** 规则补充信息。 */
    readonly detail?: string;
}

/** Runtime Profiler Inspector 可视化类型。 */
export type RuntimeProfilerInspectorVisualKind =
    | "sparkline"
    | "barChart"
    | "resourceGraph"
    | "logList"
    | "table";

/** Runtime Profiler Inspector 图表点。 */
export interface RuntimeProfilerInspectorChartPoint {
    /** 点位标签。 */
    readonly label?: string;
    /** 点位时间戳，单位毫秒。 */
    readonly timestamp?: number;
    /** 点位数值。 */
    readonly value: number;
    /** 点位状态。 */
    readonly severity?: RuntimeProfilerHealthSeverity;
}

/** Runtime Profiler Inspector 图表序列。 */
export interface RuntimeProfilerInspectorChartSeries {
    /** 序列稳定名称。 */
    readonly name: string;
    /** 序列显示名。 */
    readonly label: string;
    /** 数值单位。 */
    readonly unit?: string;
    /** 序列点。 */
    readonly points: readonly RuntimeProfilerInspectorChartPoint[];
    /** 显示最小值。 */
    readonly minValue?: number;
    /** 显示最大值。 */
    readonly maxValue?: number;
    /** 目标值。 */
    readonly targetValue?: number;
    /** warning 阈值。 */
    readonly warningValue?: number;
    /** error 阈值。 */
    readonly errorValue?: number;
}

/** Runtime Profiler Inspector 资源/依赖图节点。 */
export interface RuntimeProfilerInspectorGraphNode {
    /** 节点稳定 id。 */
    readonly id: string;
    /** 节点显示名。 */
    readonly label: string;
    /** 节点类型，例如 owner、asset、texture、dependency。 */
    readonly kind?: string;
    /** 所有者类型。 */
    readonly ownerType?: string;
    /** 所有者 id。 */
    readonly ownerId?: string;
    /** CPU/运行时内存估算，单位字节。 */
    readonly sizeBytes?: number;
    /** GPU 内存估算，单位字节。 */
    readonly gpuMemoryBytes?: number;
    /** 节点状态。 */
    readonly severity?: RuntimeProfilerHealthSeverity;
}

/** Runtime Profiler Inspector 资源/依赖图边。 */
export interface RuntimeProfilerInspectorGraphEdge {
    /** 起点节点 id。 */
    readonly from: string;
    /** 终点节点 id。 */
    readonly to: string;
    /** 边类型，例如 owns、dependsOn。 */
    readonly kind?: string;
    /** 边显示名。 */
    readonly label?: string;
}

/** Runtime Profiler Inspector 动作类型。 */
export type RuntimeProfilerInspectorActionKind =
    | "filter"
    | "search"
    | "page"
    | "copyReport"
    | "clearLogs";

/** Runtime Profiler Inspector UI 可选动作。 */
export interface RuntimeProfilerInspectorAction {
    /** 动作稳定 id。 */
    readonly id: string;
    /** 动作显示名。 */
    readonly label: string;
    /** 动作类型。 */
    readonly kind: RuntimeProfilerInspectorActionKind;
    /** 当前动作值或提示。 */
    readonly value?: string | number | boolean | null;
    /** 当前动作是否可用。 */
    readonly enabled?: boolean;
}

/** Runtime Profiler Inspector 可视化数据。 */
export interface RuntimeProfilerInspectorVisual {
    /** 可视化稳定 id。 */
    readonly id: string;
    /** 可视化类型。 */
    readonly kind: RuntimeProfilerInspectorVisualKind;
    /** 可视化标题。 */
    readonly title?: string;
    /** 一行摘要。 */
    readonly summary?: string;
    /** 图表序列。 */
    readonly series?: readonly RuntimeProfilerInspectorChartSeries[];
    /** 图节点。 */
    readonly nodes?: readonly RuntimeProfilerInspectorGraphNode[];
    /** 图边。 */
    readonly edges?: readonly RuntimeProfilerInspectorGraphEdge[];
    /** 表格/日志列名。 */
    readonly columns?: readonly string[];
    /** 表格/日志行。 */
    readonly rows?: readonly (readonly (string | number | boolean | null)[])[];
}

/** Runtime Profiler 趋势采样。 */
export interface RuntimeProfilerTrendSample {
    /** 采样时间戳，单位毫秒。 */
    readonly timestamp: number;
    /** 总已用内存采样，单位字节。 */
    readonly usedMemoryBytes?: number;
    /** JavaScript/进程内存采样，单位字节。 */
    readonly jsMemoryBytes?: number;
    /** GPU/渲染资源内存估算，单位字节。 */
    readonly gpuMemoryBytes?: number;
    /** 贴图内存采样，单位字节。 */
    readonly textureMemoryBytes?: number;
    /** Buffer 内存采样，单位字节。 */
    readonly bufferMemoryBytes?: number;
}

/**
 * Runtime Profiler 快照采集选项。
 */
export interface RuntimeProfilerCaptureOptions {
    /** 是否同时采集 RuntimeDiagnosticsModule 快照。 */
    readonly includeDiagnostics?: boolean;
    /** RuntimeDiagnosticsModule 快照参数。 */
    readonly diagnosticsOptions?: RuntimeDiagnosticsCaptureOptions;
    /** 日志查询参数。 */
    readonly logOptions?: RuntimeProfilerLogQueryOptions;
    /** 时间线查询参数。 */
    readonly timelineOptions?: RuntimeProfilerTimelineQueryOptions;
    /** 资源归因查询参数。 */
    readonly resourceOptions?: RuntimeProfilerResourceQueryOptions;
}

/**
 * Runtime Profiler 报告导出选项。
 */
export interface RuntimeProfilerReportOptions extends RuntimeProfilerCaptureOptions {
    /** 报告标题。*/
    readonly title?: string;
    /** 最近日志输出行数。*/
    readonly maxLogLines?: number;
    /** 资源摘要输出行数。*/
    readonly maxResourceLines?: number;
    /** Timeline 分类摘要输出行数。*/
    readonly maxTimelineCategoryLines?: number;
}

/**
 * Runtime Profiler 可导出报告。
 */
export interface RuntimeProfilerReport {
    /** 报告标题。*/
    readonly title: string;
    /** 报告生成时间戳，单位毫秒。*/
    readonly generatedAt: number;
    /** 报告基于的 profiler 快照。*/
    readonly snapshot: RuntimeProfilerSnapshot;
    /** 结构化摘要行。*/
    readonly summaryLines: readonly string[];
    /** 可复制或上传的纯文本报告。*/
    readonly text: string;
}

/**
 * Runtime Profiler Inspector 条目。
 */
export interface RuntimeProfilerInspectorEntry {
    /** 条目稳定名称。*/
    readonly name: string;
    /** 条目显示名称。*/
    readonly label: string;
    /** 条目值。*/
    readonly value: number | string | boolean | null;
    /** 条目单位。*/
    readonly unit?: string;
    /** 条目状态级别。*/
    readonly severity?: RuntimeProfilerHealthSeverity;
    /** 条目补充说明。*/
    readonly detail?: string;
}

/**
 * Runtime Profiler Inspector 面板。
 */
export interface RuntimeProfilerInspectorPanel {
    /** 面板稳定编号。*/
    readonly id: string;
    /** 面板标题。*/
    readonly title: string;
    /** 面板数据来源。*/
    readonly source: string;
    /** 面板状态级别。*/
    readonly severity: RuntimeProfilerHealthSeverity;
    /** 面板一行摘要。*/
    readonly summary: string;
    /** 面板关键指标。*/
    readonly entries: readonly RuntimeProfilerInspectorEntry[];
    /** 面板详情文本行。*/
    readonly lines: readonly string[];
    /** 面板可视化数据，供 Cocos/Godot/Unity UI 直接绘制。 */
    readonly visuals?: readonly RuntimeProfilerInspectorVisual[];
    /** 面板可选交互动作。 */
    readonly actions?: readonly RuntimeProfilerInspectorAction[];
    /** UI 可提供的过滤提示。 */
    readonly filterHints?: readonly string[];
    /** UI 可提供的搜索提示。 */
    readonly searchHints?: readonly string[];
    /** 面板关联告警数量。*/
    readonly alertCount: number;
    /** 面板关联诊断问题数量。*/
    readonly issueCount: number;
}

/**
 * Runtime Profiler Inspector 采集选项。
 */
export interface RuntimeProfilerInspectorOptions extends RuntimeProfilerCaptureOptions {
    /** Inspector 标题。*/
    readonly title?: string;
    /** 每个面板最多输出详情行数。*/
    readonly maxPanelLines?: number;
    /** 资源面板最多输出记录数。*/
    readonly maxResourceLines?: number;
    /** 日志面板最多输出记录数。*/
    readonly maxLogLines?: number;
    /** Timeline 面板最多输出事件数。*/
    readonly maxTimelineLines?: number;
}

/**
 * Runtime Profiler Inspector 快照。
 */
export interface RuntimeProfilerInspectorSnapshot {
    /** Inspector 标题。*/
    readonly title: string;
    /** Inspector 快照序号。*/
    readonly sequence: number;
    /** 采集时间戳，单位毫秒。*/
    readonly capturedAt: number;
    /** Inspector 数据来源 profiler 快照。*/
    readonly snapshot: RuntimeProfilerSnapshot;
    /** 面板列表。*/
    readonly panels: readonly RuntimeProfilerInspectorPanel[];
    /** 规则检测结果。*/
    readonly ruleResults: readonly RuntimeProfilerRuleResult[];
    /** 面板数量。*/
    readonly panelCount: number;
    /** Inspector 总体状态。*/
    readonly severity: RuntimeProfilerHealthSeverity;
    /** 关联告警总数。*/
    readonly alertCount: number;
    /** 关联诊断问题总数。*/
    readonly issueCount: number;
    /** 可复制或上传的纯文本 Inspector 报告。*/
    readonly text: string;
}

/**
 * Runtime Profiler 快照。
 */
export interface RuntimeProfilerSnapshot {
    /** Profiler 快照序号。 */
    readonly sequence: number;
    /** 采集时间戳，单位毫秒。 */
    readonly capturedAt: number;
    /** Profiler 已运行时长，单位毫秒。 */
    readonly uptimeMs: number;
    /** 当前 Profiler 配置。 */
    readonly settings: RuntimeProfilerSettings;
    /** 帧采样统计。 */
    readonly frame: RuntimeProfilerFrameStats;
    /** 引擎渲染统计。 */
    readonly render: RuntimeProfilerRenderStats;
    /** 内存摘要。 */
    readonly memory: RuntimeMemorySnapshot;
    /** 可选的结构化诊断快照。 */
    readonly diagnostics: RuntimeDiagnosticsSnapshot | null;
    /** 查询到的日志。 */
    readonly logs: readonly FLLogEntry[];
    /** 日志摘要。 */
    readonly logSummary: RuntimeProfilerLogSummary;
    /** 查询到的时间线事件。 */
    readonly timeline: readonly RuntimeProfilerTimelineEvent[];
    /** 时间线摘要。 */
    readonly timelineSummary: RuntimeProfilerTimelineSummary;
    /** 查询到的资源归因记录。 */
    readonly resources: readonly RuntimeProfilerResourceAttribution[];
    /** 资源归因摘要。 */
    readonly resourceSummary: RuntimeProfilerResourceSummary;
    /** 趋势采样。 */
    readonly trends: readonly RuntimeProfilerTrendSample[];
    /** 健康摘要。 */
    readonly health: RuntimeProfilerHealthSummary;
}
