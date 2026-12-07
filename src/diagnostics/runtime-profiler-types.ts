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

/** Runtime Profiler 元数据值。 */
export type RuntimeProfilerMetadataValue = string | number | boolean | null;

/**
 * Runtime Profiler 宿主环境信息。
 * 由 Cocos / Unity / Godot adapter 或业务项目补充，用于诊断包定位运行环境。
 */
export interface RuntimeProfilerEnvironmentInfo {
    /** 宿主引擎名称，例如 `cocos`、`godot`、`unity`。 */
    readonly engine?: string;
    /** 宿主引擎版本。 */
    readonly engineVersion?: string;
    /** 运行时名称，例如 `browser`、`native`、`node`。 */
    readonly runtime?: string;
    /** 平台标识，例如 `web-desktop`、`android`、`ios`。 */
    readonly platform?: string | number;
    /** 操作系统标识。 */
    readonly os?: string;
    /** 语言环境。 */
    readonly language?: string;
    /** 渲染器名称。 */
    readonly renderer?: string;
    /** GPU/驱动厂商。 */
    readonly vendor?: string;
    /** 图形 API。 */
    readonly gfxAPI?: string | number;
    /** 浏览器 userAgent；原生平台可为空。 */
    readonly userAgent?: string;
    /** 应用版本或业务版本。 */
    readonly appVersion?: string;
    /** 构建类型，例如 `development`、`release`。 */
    readonly buildType?: string;
    /** 宿主环境采样备注。 */
    readonly notes?: readonly string[];
    /** 项目自定义环境元数据。 */
    readonly metadata?: Readonly<Record<string, RuntimeProfilerMetadataValue>>;
}

/**
 * Runtime Profiler 宿主动作执行请求。
 * 由运行时 UI、远程调试面板或测试代码发起，核心模块和宿主 adapter 共同消费。
 */
export interface RuntimeProfilerActionExecutionRequest {
    /** 动作稳定 id。 */
    readonly actionId: string;
    /** 目标面板 id；没有时可由 actionId 反推。 */
    readonly panelId?: string;
    /** 目标控制项 key。 */
    readonly controlKey?: string;
    /** 动作输入值。 */
    readonly value?: RuntimeProfilerControlValue;
    /** 导出 / copy inspector 时可复用的 inspector 采集配置。 */
    readonly inspectorOptions?: RuntimeProfilerInspectorOptions;
    /** 导出 runtime report 时可复用的报告配置。 */
    readonly reportOptions?: RuntimeProfilerReportOptions;
    /** 导出诊断包时可复用的诊断包配置。 */
    readonly bundleOptions?: RuntimeProfilerDiagnosticBundleOptions;
    /** 分发诊断包时可复用的分发配置。 */
    readonly dispatchOptions?: RuntimeProfilerDiagnosticBundleDispatchOptions;
}

/**
 * Runtime Profiler 宿主动作执行上下文。
 * 核心模块会把当前 controls / inspector / settings 快照统一传给宿主 adapter。
 */
export interface RuntimeProfilerActionExecutionContext {
    /** 原始请求。 */
    readonly request: RuntimeProfilerActionExecutionRequest;
    /** 匹配到的动作声明。 */
    readonly action: RuntimeProfilerInspectorAction | null;
    /** 当前 controls 快照。 */
    readonly controls: RuntimeProfilerControlSnapshot;
    /** 当前 inspector 快照。 */
    readonly inspector: RuntimeProfilerInspectorSnapshot;
    /** 当前 profiler 配置。 */
    readonly settings: RuntimeProfilerSettings;
}

/** Runtime Profiler 动作执行结果。 */
export interface RuntimeProfilerActionExecutionResult {
    /** 动作稳定 id。 */
    readonly actionId: string;
    /** 是否已被核心模块或宿主 adapter 接管。 */
    readonly handled: boolean;
    /** 是否执行成功。 */
    readonly success: boolean;
    /** 动作类型。 */
    readonly kind?: RuntimeProfilerInspectorActionKind;
    /** 目标控制项 key。 */
    readonly controlKey?: string;
    /** 动作执行后返回的值。 */
    readonly value?: RuntimeProfilerControlValue;
    /** 动作返回的文本，例如 copy report。 */
    readonly text?: string;
    /** 动作执行消息。 */
    readonly message?: string;
    /** 执行后配置快照。 */
    readonly settings?: RuntimeProfilerSettings;
    /** 执行后 controls 快照。 */
    readonly controls?: RuntimeProfilerControlSnapshot;
    /** 执行后 inspector 快照。 */
    readonly inspector?: RuntimeProfilerInspectorSnapshot;
    /** 执行后生成的诊断包。 */
    readonly bundle?: RuntimeProfilerDiagnosticBundle;
    /** 执行后生成的诊断包分发摘要。 */
    readonly dispatch?: RuntimeProfilerDiagnosticBundleDispatchSummary;
}

/**
 * Runtime Profiler 跨引擎宿主 adapter。
 * 用一套协议承接 render / memory sampling 以及宿主特有 profiler 动作。
 */
export interface IRuntimeProfilerHostAdapter {
    /**
     * 采集宿主环境信息。
     * @returns 运行环境信息；取不到的字段应保持为空，不伪造数据。
     */
    captureEnvironmentInfo?(): RuntimeProfilerEnvironmentInfo;
    /**
     * 采集当前引擎渲染统计快照。
     * @returns 渲染统计快照。
     */
    captureRenderStats?(): RuntimeProfilerRenderStats;
    /**
     * 采集当前宿主内存统计快照。
     * @param context 内存采样上下文。
     * @returns 内存统计快照。
     */
    captureMemoryStats?(context: RuntimeProfilerMemorySamplerContext): RuntimeMemorySnapshot;
    /**
     * 执行宿主特有 profiler 动作。
     * @param request 动作执行请求。
     * @param context 动作执行上下文。
     * @returns 宿主动作执行结果；返回 null / undefined 表示未处理。
     */
    executeProfilerAction?(
        request: RuntimeProfilerActionExecutionRequest,
        context: RuntimeProfilerActionExecutionContext
    ): RuntimeProfilerActionExecutionResult | null | undefined;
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
    /** warning 级内存持续增长阈值，单位字节。 */
    readonly warnSustainedMemoryGrowthBytes?: number;
    /** error 级内存持续增长阈值，单位字节。 */
    readonly errorSustainedMemoryGrowthBytes?: number;
    /** warning 级资源数量持续增长阈值。 */
    readonly warnSustainedResourceGrowthCount?: number;
    /** error 级资源数量持续增长阈值。 */
    readonly errorSustainedResourceGrowthCount?: number;
    /** warning 级资源 CPU 内存持续增长阈值，单位字节。 */
    readonly warnSustainedResourceMemoryGrowthBytes?: number;
    /** error 级资源 CPU 内存持续增长阈值，单位字节。 */
    readonly errorSustainedResourceMemoryGrowthBytes?: number;
    /** warning 级资源 GPU 内存持续增长阈值，单位字节。 */
    readonly warnSustainedResourceGpuMemoryGrowthBytes?: number;
    /** error 级资源 GPU 内存持续增长阈值，单位字节。 */
    readonly errorSustainedResourceGpuMemoryGrowthBytes?: number;
    /** warning 级 UI 活跃数量持续增长阈值。 */
    readonly warnSustainedActiveUiGrowthCount?: number;
    /** error 级 UI 活跃数量持续增长阈值。 */
    readonly errorSustainedActiveUiGrowthCount?: number;
    /** warning 级实体活跃数量持续增长阈值。 */
    readonly warnSustainedActiveEntityGrowthCount?: number;
    /** error 级实体活跃数量持续增长阈值。 */
    readonly errorSustainedActiveEntityGrowthCount?: number;
    /** warning 级对象池活跃数量持续增长阈值。 */
    readonly warnSustainedActiveObjectPoolGrowthCount?: number;
    /** error 级对象池活跃数量持续增长阈值。 */
    readonly errorSustainedActiveObjectPoolGrowthCount?: number;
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
    /** warning 级内存持续增长阈值，单位字节。 */
    readonly warnSustainedMemoryGrowthBytes: number;
    /** error 级内存持续增长阈值，单位字节。 */
    readonly errorSustainedMemoryGrowthBytes: number;
    /** warning 级资源数量持续增长阈值。 */
    readonly warnSustainedResourceGrowthCount: number;
    /** error 级资源数量持续增长阈值。 */
    readonly errorSustainedResourceGrowthCount: number;
    /** warning 级资源 CPU 内存持续增长阈值，单位字节。 */
    readonly warnSustainedResourceMemoryGrowthBytes: number;
    /** error 级资源 CPU 内存持续增长阈值，单位字节。 */
    readonly errorSustainedResourceMemoryGrowthBytes: number;
    /** warning 级资源 GPU 内存持续增长阈值，单位字节。 */
    readonly warnSustainedResourceGpuMemoryGrowthBytes: number;
    /** error 级资源 GPU 内存持续增长阈值，单位字节。 */
    readonly errorSustainedResourceGpuMemoryGrowthBytes: number;
    /** warning 级 UI 活跃数量持续增长阈值。 */
    readonly warnSustainedActiveUiGrowthCount: number;
    /** error 级 UI 活跃数量持续增长阈值。 */
    readonly errorSustainedActiveUiGrowthCount: number;
    /** warning 级实体活跃数量持续增长阈值。 */
    readonly warnSustainedActiveEntityGrowthCount: number;
    /** error 级实体活跃数量持续增长阈值。 */
    readonly errorSustainedActiveEntityGrowthCount: number;
    /** warning 级对象池活跃数量持续增长阈值。 */
    readonly warnSustainedActiveObjectPoolGrowthCount: number;
    /** error 级对象池活跃数量持续增长阈值。 */
    readonly errorSustainedActiveObjectPoolGrowthCount: number;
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
    /** 当前构建类型；传入 `release`/`production` 时会触发 release 保护。 */
    readonly buildType?: string;
    /** 建议采样间隔，单位毫秒。 */
    readonly samplingIntervalMs?: number;
    /** 建议面板刷新间隔，单位毫秒。 */
    readonly panelRefreshIntervalMs?: number;
    /** 持续趋势规则最小观察窗口，单位毫秒；用于避免冷启动阶段误判为泄漏。 */
    readonly minSustainedTrendWindowMs?: number;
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
    /** 当前构建类型；未显式配置时由宿主环境采样。 */
    readonly buildType?: string;
    /** 建议采样间隔，单位毫秒。 */
    readonly samplingIntervalMs: number;
    /** 建议面板刷新间隔，单位毫秒。 */
    readonly panelRefreshIntervalMs: number;
    /** 持续趋势规则最小观察窗口，单位毫秒；用于避免冷启动阶段误判为泄漏。 */
    readonly minSustainedTrendWindowMs: number;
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

/** Runtime Profiler 控制项值。 */
export type RuntimeProfilerControlValue = string | number | boolean | null;

/** Runtime Profiler 控制项类型。 */
export type RuntimeProfilerControlItemType = "boolean" | "number" | "text" | "readonly";

/** Runtime Profiler 控制项。 */
export interface RuntimeProfilerControlItem {
    /** 控制项稳定 key。 */
    readonly key: string;
    /** 控制项展示名称。 */
    readonly label: string;
    /** 控制项分类。 */
    readonly category?: string;
    /** 当前值。 */
    readonly value: RuntimeProfilerControlValue;
    /** 默认值或建议值。 */
    readonly defaultValue?: RuntimeProfilerControlValue;
    /** 控制项类型。 */
    readonly type: RuntimeProfilerControlItemType;
    /** 数值单位。 */
    readonly unit?: string;
    /** UI 是否允许直接编辑。 */
    readonly editable: boolean;
    /** 控制项说明。 */
    readonly description?: string;
}

/** Runtime Profiler 控制面板快照。 */
export interface RuntimeProfilerControlSnapshot {
    /** 采集时间戳，单位毫秒。 */
    readonly capturedAt: number;
    /** 当前 profiler 设置快照。 */
    readonly settings: RuntimeProfilerSettings;
    /** 控制项列表。 */
    readonly items: readonly RuntimeProfilerControlItem[];
    /** 控制面板可用动作。 */
    readonly actions: readonly RuntimeProfilerInspectorAction[];
    /** 当前生效规则阈值。 */
    readonly ruleThresholds: RuntimeProfilerRuleThresholds;
}

/** Runtime Profiler 规则趋势证据。 */
export interface RuntimeProfilerRuleTrendEvidence {
    /** 趋势窗口首个有效值。 */
    readonly baseline: number;
    /** 趋势窗口最新值。 */
    readonly current: number;
    /** 首尾差值，负数会被规则视为 0 增长。 */
    readonly delta: number;
    /** 趋势窗口有效采样数。 */
    readonly sampleCount: number;
    /** 趋势窗口跨度，单位毫秒。 */
    readonly windowMs: number;
    /** 数值单位。 */
    readonly unit?: string;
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
    /** 规则趋势证据。 */
    readonly trend?: RuntimeProfilerRuleTrendEvidence;
}

/** Runtime Profiler 诊断归因类型。 */
export type RuntimeProfilerIncidentKind =
    | "performance"
    | "memory"
    | "resources"
    | "logs"
    | "framework"
    | "ui"
    | "entity"
    | "procedure"
    | "network"
    | "objectPool"
    | "diagnostics"
    | "unknown";

export type RuntimeProfilerIncidentStatus = "new" | "acknowledged" | "muted" | "resolved" | "exported";

/**
 * Runtime Profiler 诊断事件生命周期状态。
 */
export interface RuntimeProfilerIncidentLifecycleState {
    /**
     * 诊断事件稳定编号。
     */
    readonly id: string;
    /**
     * 当前生命周期状态。
     */
    readonly status: RuntimeProfilerIncidentStatus;
    /**
     * 首次出现时间戳，单位毫秒。
     */
    readonly firstSeenAt: number;
    /**
     * 最近一次出现时间戳，单位毫秒。
     */
    readonly lastSeenAt: number;
    /**
     * 最近一次状态更新时间戳，单位毫秒。
     */
    readonly updatedAt: number;
    /**
     * 人工确认、静默或解决时记录的备注。
     */
    readonly note?: string;
    /**
     * 最近一次导出时间戳，单位毫秒。
     */
    readonly exportedAt?: number;
    /**
     * 已包含该事件的诊断包编号列表。
     */
    readonly exportedBundleIds?: readonly string[];
}

/** Runtime Profiler 诊断归因。 */
export interface RuntimeProfilerIncident {
    /** 归因稳定编号。 */
    readonly id: string;
    /** 归因类型。 */
    readonly kind: RuntimeProfilerIncidentKind;
    /** 归因级别。 */
    readonly severity: Exclude<RuntimeProfilerHealthSeverity, "ok">;
    /** 面向 UI 展示的标题。 */
    readonly title: string;
    /** 问题摘要。 */
    readonly summary: string;
    /** 归因来源。 */
    readonly source: string;
    /** 证据链，通常包含规则值、阈值、趋势和诊断来源。 */
    readonly evidence: readonly string[];
    /** 建议处理动作。 */
    readonly recommendedActions: readonly string[];
    /** 建议跳转查看的 profiler panel id。 */
    readonly panelIds: readonly string[];
    /** 归因生成时间戳，单位毫秒。 */
    readonly timestamp: number;
    /** 当前生命周期状态。 */
    readonly status: RuntimeProfilerIncidentStatus;
    /** 首次出现时间戳，单位毫秒。 */
    readonly firstSeenAt: number;
    /** 最近一次出现时间戳，单位毫秒。 */
    readonly lastSeenAt: number;
    /** 最近一次状态更新时间戳，单位毫秒。 */
    readonly updatedAt: number;
    /** 人工处理备注。 */
    readonly note?: string;
    /** 最近一次导出时间戳，单位毫秒。 */
    readonly exportedAt?: number;
    /** 已包含该事件的诊断包编号列表。 */
    readonly exportedBundleIds?: readonly string[];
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

/** Runtime Profiler Inspector 可视化图例项。 */
export interface RuntimeProfilerInspectorVisualLegendItem {
    /** 图例稳定名称。 */
    readonly name: string;
    /** 图例显示名。 */
    readonly label: string;
    /** 推荐展示颜色，使用十六进制 RGB，例如 `#66e793`。 */
    readonly color?: string;
    /** 图例说明。 */
    readonly description?: string;
}

/** Runtime Profiler Inspector 动作类型。 */
export type RuntimeProfilerInspectorActionKind =
    | "filter"
    | "search"
    | "page"
    | "copyReport"
    | "copyBundle"
    | "dispatchBundle"
    | "clearLogs"
    | "toggle"
    | "configure"
    | "remoteUpload"
    | "command";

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
    /** 动作关联的控制项 key。 */
    readonly targetKey?: string;
    /** 动作是否需要外部提供 value。 */
    readonly requiresValue?: boolean;
    /** 动作补充说明。 */
    readonly description?: string;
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
    /** 可视化说明，用于移动端或窄屏 UI 解释曲线、节点和颜色含义。 */
    readonly description?: string;
    /** 可视化图例；UI 应优先展示该字段，避免用户误读曲线和节点颜色。 */
    readonly legend?: readonly RuntimeProfilerInspectorVisualLegendItem[];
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
    /** 当前资源归因记录数量。 */
    readonly resourceCount?: number;
    /** 当前资源 CPU/运行时内存估算，单位字节。 */
    readonly resourceSizeBytes?: number;
    /** 当前资源 GPU 内存估算，单位字节。 */
    readonly resourceGpuMemoryBytes?: number;
    /** 当前活跃 UI 数量。 */
    readonly activeUiCount?: number;
    /** 当前活跃实体数量。 */
    readonly activeEntityCount?: number;
    /** 当前对象池活跃对象数量。 */
    readonly activeObjectPoolCount?: number;
    /** 当前网络诊断问题数量。 */
    readonly networkIssueCount?: number;
    /** 当前诊断问题数量。 */
    readonly diagnosticsIssueCount?: number;
    /** 当前 warning 日志数量。 */
    readonly warnLogCount?: number;
    /** 当前 error 日志数量。 */
    readonly errorLogCount?: number;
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
    /** 诊断归因列表。*/
    readonly incidents: readonly RuntimeProfilerIncident[];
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

/** Runtime Profiler 自身开销与采样策略统计。 */
export interface RuntimeProfilerSelfMetrics {
    /** 统计采集时间戳，单位毫秒。 */
    readonly capturedAt: number;
    /** 已生成 profiler 快照次数。 */
    readonly snapshotCaptureCount: number;
    /** 上一次快照采集耗时，单位毫秒。 */
    readonly lastSnapshotCaptureMs: number;
    /** 平均快照采集耗时，单位毫秒。 */
    readonly averageSnapshotCaptureMs: number;
    /** 最大快照采集耗时，单位毫秒。 */
    readonly maxSnapshotCaptureMs: number;
    /** 已生成诊断包次数。 */
    readonly bundleBuildCount: number;
    /** 上一次诊断包生成耗时，单位毫秒。 */
    readonly lastBundleBuildMs: number;
    /** 平均诊断包生成耗时，单位毫秒。 */
    readonly averageBundleBuildMs: number;
    /** 最大诊断包生成耗时，单位毫秒。 */
    readonly maxBundleBuildMs: number;
    /** 已触发诊断包分发次数。 */
    readonly bundleDispatchCount: number;
    /** 上一次诊断包分发耗时，单位毫秒。 */
    readonly lastBundleDispatchMs: number;
    /** 平均诊断包分发耗时，单位毫秒。 */
    readonly averageBundleDispatchMs: number;
    /** 最大诊断包分发耗时，单位毫秒。 */
    readonly maxBundleDispatchMs: number;
    /** 实际写入的帧采样数。 */
    readonly frameSamplesRecorded: number;
    /** 被监控策略阻断的帧采样数。 */
    readonly frameSamplesSkipped: number;
    /** 被采样间隔节流的帧采样数。 */
    readonly frameSamplesThrottled: number;
    /** 被监控策略阻断的日志条目数。 */
    readonly logEntriesSkipped: number;
    /** 被监控策略阻断的 timeline 事件数。 */
    readonly timelineEventsSkipped: number;
    /** 被监控策略阻断的资源归因记录数。 */
    readonly resourceAttributionsSkipped: number;
    /** 被策略阻断的诊断包分发次数。 */
    readonly dispatchesBlocked: number;
    /** 最近一次策略阻断原因。 */
    readonly lastPolicyReason?: string;
}

/** Runtime Profiler 诊断包导出模式。 */
export type RuntimeProfilerDiagnosticBundleExportMode = "safe" | "full";

/**
 * Runtime Profiler 诊断包导出选项。
 * 诊断包用于玩家反馈、QA 附件、远程上报和自动化压测留档。
 */
export interface RuntimeProfilerDiagnosticBundleOptions extends RuntimeProfilerInspectorOptions {
    /** 导出模式；`safe` 会脱敏路径、URL、账号、token、资源 key 等高风险字段，默认 `safe`。 */
    readonly exportMode?: RuntimeProfilerDiagnosticBundleExportMode;
    /** 诊断包稳定 id；未传入时由核心生成。 */
    readonly bundleId?: string;
    /** 会话 id，例如一次启动或一次压测 run。 */
    readonly sessionId?: string;
    /** 构建 id 或 CI 产物 id。 */
    readonly buildId?: string;
    /** 业务侧运行时 id，可用于关联服务器会话或匿名玩家反馈。 */
    readonly runtimeId?: string;
    /** 标签，例如 `qa`、`mobile`、`boss-fight`。 */
    readonly tags?: readonly string[];
    /** 业务自定义元数据；不要放明文账号、token 或隐私信息。 */
    readonly metadata?: Readonly<Record<string, RuntimeProfilerMetadataValue>>;
}

/** Runtime Profiler 诊断包。 */
export interface RuntimeProfilerDiagnosticBundle {
    /** 诊断包协议版本。 */
    readonly schemaVersion: "fl.profiler.bundle.v1";
    /** 诊断包导出模式。 */
    readonly exportMode: RuntimeProfilerDiagnosticBundleExportMode;
    /** 诊断包稳定 id。 */
    readonly bundleId: string;
    /** 诊断包标题。 */
    readonly title: string;
    /** 生成时间戳，单位毫秒。 */
    readonly generatedAt: number;
    /** 可选会话 id。 */
    readonly sessionId?: string;
    /** 可选构建 id。 */
    readonly buildId?: string;
    /** 可选运行时 id。 */
    readonly runtimeId?: string;
    /** 标签。 */
    readonly tags: readonly string[];
    /** 业务自定义元数据。 */
    readonly metadata: Readonly<Record<string, RuntimeProfilerMetadataValue>>;
    /** 宿主环境信息。 */
    readonly environment: RuntimeProfilerEnvironmentInfo;
    /** 控制面板快照。 */
    readonly controls: RuntimeProfilerControlSnapshot;
    /** Inspector 快照。 */
    readonly inspector: RuntimeProfilerInspectorSnapshot;
    /** Profiler 自身开销与采样策略统计。 */
    readonly self: RuntimeProfilerSelfMetrics;
    /** 文本报告和结构化报告。 */
    readonly report: RuntimeProfilerReport;
    /** 诊断包摘要行。 */
    readonly summaryLines: readonly string[];
    /** 适合复制、粘贴或附件预览的文本摘要。 */
    readonly text: string;
}

/** Runtime Profiler 诊断包分发目标类型。 */
export type RuntimeProfilerDiagnosticBundleSinkKind = "memory" | "file" | "remote" | "custom";

/** Runtime Profiler 诊断包分发结果。 */
export interface RuntimeProfilerDiagnosticBundleDispatchResult {
    /** 接收诊断包的 sink id。 */
    readonly sinkId: string;
    /** sink 类型。 */
    readonly kind?: RuntimeProfilerDiagnosticBundleSinkKind | string;
    /** sink 是否接管了本次分发。 */
    readonly handled: boolean;
    /** sink 是否成功完成或成功入队。 */
    readonly success: boolean;
    /** 分发消息。 */
    readonly message?: string;
    /** 远程上报地址。 */
    readonly url?: string;
    /** 本地或沙盒落盘路径。 */
    readonly path?: string;
    /** 适合 UI 展示或复制的返回文本。 */
    readonly text?: string;
    /** sink 返回的结构化元数据。 */
    readonly metadata?: Readonly<Record<string, RuntimeProfilerMetadataValue>>;
}

/**
 * Runtime Profiler 诊断包 sink。
 * 远程上传如果需要异步重试，建议在 sink 内部入队并同步返回 queued 结果。
 */
export interface IRuntimeProfilerDiagnosticBundleSink {
    /** 稳定 sink id。 */
    readonly id: string;
    /** sink 类型。 */
    readonly kind?: RuntimeProfilerDiagnosticBundleSinkKind | string;
    /** 是否启用；显式 false 时不会被默认分发选中。 */
    readonly enabled?: boolean;
    /**
     * 分发诊断包。
     * @param bundle 已生成的诊断包。
     * @returns 分发结果；返回 null / undefined 表示未处理。
     */
    dispatchDiagnosticBundle(bundle: RuntimeProfilerDiagnosticBundle): RuntimeProfilerDiagnosticBundleDispatchResult | null | undefined;
}

/** Runtime Profiler 诊断包分发配置。 */
export interface RuntimeProfilerDiagnosticBundleDispatchOptions extends RuntimeProfilerDiagnosticBundleOptions {
    /** 指定 sink id；为空时分发到全部启用 sink。 */
    readonly sinkIds?: readonly string[];
    /** 是否要求至少一个 sink 成功；默认 true。 */
    readonly requireSuccess?: boolean;
}

/** Runtime Profiler 诊断包分发摘要。 */
export interface RuntimeProfilerDiagnosticBundleDispatchSummary {
    /** 本次生成并分发的诊断包。 */
    readonly bundle: RuntimeProfilerDiagnosticBundle;
    /** 每个 sink 的分发结果。 */
    readonly results: readonly RuntimeProfilerDiagnosticBundleDispatchResult[];
    /** 接管本次分发的 sink 数量。 */
    readonly handledCount: number;
    /** 成功完成或成功入队的 sink 数量。 */
    readonly successCount: number;
    /** 失败或未处理的 sink 数量。 */
    readonly failureCount: number;
    /** 适合复制、日志或 UI 展示的分发摘要。 */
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
    /** Profiler 自身开销与采样策略统计。 */
    readonly self: RuntimeProfilerSelfMetrics;
}
