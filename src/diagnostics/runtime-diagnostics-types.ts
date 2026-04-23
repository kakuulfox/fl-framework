import { FLFrameworkDiagnosticsSnapshot } from "../base/fl-framework-launch";

/**
 * 运行时诊断问题级别。
 */
export type RuntimeDiagnosticsSeverity = "info" | "warning" | "error";

/**
 * 运行时诊断指标。
 */
export interface RuntimeDiagnosticsMetric {
    /**
     * 指标名称。
     */
    readonly name: string;

    /**
     * 指标展示名称。
     */
    readonly label?: string;

    /**
     * 指标值。
     */
    readonly value: number | string | boolean | null;

    /**
     * 指标单位。
     */
    readonly unit?: string;

    /**
     * 指标标签。
     */
    readonly tags?: Readonly<Record<string, string>>;
}

/**
 * 运行时诊断问题。
 */
export interface RuntimeDiagnosticsIssue {
    /**
     * 问题编号。
     */
    readonly id: string;

    /**
     * 问题来源。
     */
    readonly source: string;

    /**
     * 问题级别。
     */
    readonly severity: RuntimeDiagnosticsSeverity;

    /**
     * 问题描述。
     */
    readonly message: string;

    /**
     * 捕获时间戳。
     */
    readonly timestamp: number;

    /**
     * 问题附加数据。
     */
    readonly details?: unknown;
}

/**
 * 运行时诊断区块。
 */
export interface RuntimeDiagnosticsSection<TData = unknown> {
    /**
     * 区块编号。
     */
    readonly id: string;

    /**
     * 区块标题。
     */
    readonly title: string;

    /**
     * 捕获时间戳。
     */
    readonly capturedAt: number;

    /**
     * 区块指标列表。
     */
    readonly metrics?: RuntimeDiagnosticsMetric[];

    /**
     * 区块详细数据。
     */
    readonly data?: TData;

    /**
     * 区块问题列表。
     */
    readonly issues?: RuntimeDiagnosticsIssue[];
}

/**
 * 运行时内存诊断快照。
 */
export interface RuntimeMemorySnapshot {
    /**
     * 当前运行时是否支持内存采样。
     */
    readonly supported: boolean;

    /**
     * 内存数据来源。
     */
    readonly source: "performance.memory" | "process.memoryUsage" | "unsupported" | string;

    /**
     * 已使用 JavaScript 堆内存字节数。
     */
    readonly usedJSHeapSize?: number;

    /**
     * JavaScript 堆总字节数。
     */
    readonly totalJSHeapSize?: number;

    /**
     * JavaScript 堆上限字节数。
     */
    readonly jsHeapSizeLimit?: number;

    /**
     * Node 进程 RSS 字节数。
     */
    readonly rss?: number;

    /**
     * Node 堆总字节数。
     */
    readonly heapTotal?: number;

    /**
     * Node 堆已使用字节数。
     */
    readonly heapUsed?: number;

    /**
     * Node external 字节数。
     */
    readonly external?: number;

    /**
     * Node ArrayBuffer 字节数。
     */
    readonly arrayBuffers?: number;

    /**
     * 宿主环境总内存字节数。
     */
    readonly totalMemoryBytes?: number;

    /**
     * 宿主环境已用内存字节数。
     */
    readonly usedMemoryBytes?: number;

    /**
     * 宿主环境可用内存字节数。
     */
    readonly freeMemoryBytes?: number;

    /**
     * 原生侧内存字节数，例如引擎或平台 native heap。
     */
    readonly nativeMemoryBytes?: number;

    /**
     * 托管运行时内存字节数，例如 Unity managed heap 或脚本 VM heap。
     */
    readonly managedMemoryBytes?: number;

    /**
     * GPU 或渲染资源内存字节数。
     */
    readonly gpuMemoryBytes?: number;

    /**
     * 贴图内存字节数。
     */
    readonly textureMemoryBytes?: number;

    /**
     * Buffer 内存字节数。
     */
    readonly bufferMemoryBytes?: number;

    /**
     * 音频资源内存字节数。
     */
    readonly audioMemoryBytes?: number;

    /**
     * 宿主或适配器补充的内存指标。
     */
    readonly metrics?: readonly RuntimeDiagnosticsMetric[];

    /**
     * 内存采样备注。
     */
    readonly notes?: readonly string[];
}

/**
 * 运行时诊断采集选项。
 */
export interface RuntimeDiagnosticsCaptureOptions {
    /**
     * 资源区块是否只采集当前活跃记录。
     */
    readonly activeAssetsOnly?: boolean;

    /**
     * 资源区块是否包含已释放历史记录。
     */
    readonly includeAssetHistory?: boolean;
}

/**
 * 运行时诊断采集上下文。
 */
export interface RuntimeDiagnosticsCaptureContext {
    /**
     * 当前快照序号。
     */
    readonly sequence: number;

    /**
     * 当前捕获时间戳。
     */
    readonly capturedAt: number;

    /**
     * 诊断模块运行时长，单位毫秒。
     */
    readonly uptimeMs: number;

    /**
     * 归一化后的采集选项。
     */
    readonly options: Required<RuntimeDiagnosticsCaptureOptions>;
}

/**
 * 运行时诊断总快照。
 */
export interface RuntimeDiagnosticsSnapshot {
    /**
     * 当前快照序号。
     */
    readonly sequence: number;

    /**
     * 捕获时间戳。
     */
    readonly capturedAt: number;

    /**
     * 诊断模块运行时长，单位毫秒。
     */
    readonly uptimeMs: number;

    /**
     * 框架模块链快照。
     */
    readonly framework: FLFrameworkDiagnosticsSnapshot;

    /**
     * 内存诊断快照。
     */
    readonly memory: RuntimeMemorySnapshot;

    /**
     * 各 provider 输出的诊断区块。
     */
    readonly sections: RuntimeDiagnosticsSection[];

    /**
     * 全局问题列表。
     */
    readonly issues: RuntimeDiagnosticsIssue[];
}
