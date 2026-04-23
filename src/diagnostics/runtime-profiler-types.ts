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
    /** 慢帧阈值，单位毫秒。 */
    readonly slowFrameThresholdMs?: number;
    /** 健康告警阈值。 */
    readonly healthThresholds?: RuntimeProfilerHealthThresholdOptions;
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
    /** 慢帧阈值，单位毫秒。 */
    readonly slowFrameThresholdMs: number;
    /** 健康告警阈值。 */
    readonly healthThresholds: RuntimeProfilerHealthThresholds;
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
    /** 三角形数量。 */
    readonly triangles?: number;
    /** 顶点数量；如果引擎不直接暴露，可由适配器估算。 */
    readonly vertices?: number;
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

/** Runtime Profiler 趋势采样。 */
export interface RuntimeProfilerTrendSample {
    /** 采样时间戳，单位毫秒。 */
    readonly timestamp: number;
    /** JavaScript/进程内存采样，单位字节。 */
    readonly jsMemoryBytes?: number;
    /** GPU/渲染资源内存估算，单位字节。 */
    readonly gpuMemoryBytes?: number;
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
    /** 趋势采样。 */
    readonly trends: readonly RuntimeProfilerTrendSample[];
    /** 健康摘要。 */
    readonly health: RuntimeProfilerHealthSummary;
}
