import {
    IRuntimeProfilerDiagnosticBundleSink,
    RuntimeProfilerDiagnosticBundle,
    RuntimeProfilerDiagnosticBundleDispatchResult,
    RuntimeProfilerDiagnosticBundleSinkKind,
    RuntimeProfilerMetadataValue
} from "./runtime-profiler-types";

const DEFAULT_MEMORY_SINK_ID = "profiler.memory";
const DEFAULT_FILE_SINK_ID = "profiler.file";
const DEFAULT_REMOTE_QUEUE_SINK_ID = "profiler.remoteQueue";
const DEFAULT_MAX_MEMORY_BUNDLES = 8;
const DEFAULT_MAX_FILE_PAYLOADS = 8;
const DEFAULT_MAX_REMOTE_QUEUE_SIZE = 20;
const DEFAULT_FILE_PREFIX = "fl-profiler";
const DEFAULT_FILE_EXTENSION = "json";
const DEFAULT_JSON_MIME_TYPE = "application/json";

/** Runtime Profiler 内存诊断包 sink 配置。 */
export interface RuntimeProfilerMemoryDiagnosticBundleSinkOptions {
    /** sink 稳定 id。 */
    readonly id?: string;
    /** 是否启用该 sink。 */
    readonly enabled?: boolean;
    /** 最多保留的诊断包数量。 */
    readonly maxBundles?: number;
}

/** Runtime Profiler 文件载荷诊断包 sink 配置。 */
export interface RuntimeProfilerFileDiagnosticBundleSinkOptions {
    /** sink 稳定 id。 */
    readonly id?: string;
    /** 是否启用该 sink。 */
    readonly enabled?: boolean;
    /** 最多保留的文件载荷数量。 */
    readonly maxPayloads?: number;
    /** 建议文件名前缀。 */
    readonly filenamePrefix?: string;
    /** 建议文件扩展名。 */
    readonly extension?: string;
    /** 文件 MIME 类型。 */
    readonly mimeType?: string;
    /** 是否输出缩进后的 JSON。 */
    readonly prettyJson?: boolean;
    /** 自定义时钟，主要用于测试。 */
    readonly clock?: () => number;
    /** 自定义文件名生成器。 */
    readonly filenameFactory?: (bundle: RuntimeProfilerDiagnosticBundle, createdAt: number) => string;
}

/** Runtime Profiler 诊断包文件载荷。 */
export interface RuntimeProfilerDiagnosticBundleFilePayload {
    /** 诊断包 id。 */
    readonly bundleId: string;
    /** 建议文件名。 */
    readonly filename: string;
    /** 文件 MIME 类型。 */
    readonly mimeType: string;
    /** 文件文本内容。 */
    readonly text: string;
    /** UTF-8 字节数。 */
    readonly sizeBytes: number;
    /** 创建时间戳，单位毫秒。 */
    readonly createdAt: number;
}

/** Runtime Profiler 远程队列诊断包 sink 配置。 */
export interface RuntimeProfilerRemoteQueuedDiagnosticBundleSinkOptions {
    /** sink 稳定 id。 */
    readonly id?: string;
    /** 是否启用该 sink。 */
    readonly enabled?: boolean;
    /** 远程上报端点或业务通道名。 */
    readonly endpoint?: string;
    /** 最多保留的待上传诊断包数量。 */
    readonly maxQueueSize?: number;
    /** 是否输出缩进后的 JSON。 */
    readonly prettyJson?: boolean;
    /** 自定义时钟，主要用于测试。 */
    readonly clock?: () => number;
    /** 队列项附带的业务元数据。 */
    readonly metadata?: Readonly<Record<string, RuntimeProfilerMetadataValue>>;
}

/** Runtime Profiler 远程队列项。 */
export interface RuntimeProfilerRemoteQueuedDiagnosticBundle {
    /** 队列内递增序号。 */
    readonly sequence: number;
    /** 入队时间戳，单位毫秒。 */
    readonly queuedAt: number;
    /** 远程上报端点或业务通道名。 */
    readonly endpoint?: string;
    /** 诊断包。 */
    readonly bundle: RuntimeProfilerDiagnosticBundle;
    /** 可直接上传的 JSON 文本。 */
    readonly text: string;
    /** UTF-8 字节数。 */
    readonly sizeBytes: number;
    /** 队列项附带的业务元数据。 */
    readonly metadata: Readonly<Record<string, RuntimeProfilerMetadataValue>>;
}

/** 默认诊断包 sink 套件配置。 */
export interface RuntimeProfilerDefaultDiagnosticBundleSinksOptions {
    /** 内存 sink 配置；传 false 可禁用创建。 */
    readonly memory?: RuntimeProfilerMemoryDiagnosticBundleSinkOptions | false;
    /** 文件载荷 sink 配置；传 false 可禁用创建。 */
    readonly file?: RuntimeProfilerFileDiagnosticBundleSinkOptions | false;
    /** 远程队列 sink 配置；传 false 可禁用创建。 */
    readonly remoteQueue?: RuntimeProfilerRemoteQueuedDiagnosticBundleSinkOptions | false;
}

/** 默认诊断包 sink 套件。 */
export interface RuntimeProfilerDefaultDiagnosticBundleSinks {
    /** 内存 sink。 */
    readonly memory?: RuntimeProfilerMemoryDiagnosticBundleSink;
    /** 文件载荷 sink。 */
    readonly file?: RuntimeProfilerFileDiagnosticBundleSink;
    /** 远程队列 sink。 */
    readonly remoteQueue?: RuntimeProfilerRemoteQueuedDiagnosticBundleSink;
    /** 所有已创建 sink。 */
    readonly all: readonly IRuntimeProfilerDiagnosticBundleSink[];
}

/** 可注册诊断包 sink 的对象。 */
export interface IRuntimeProfilerDiagnosticBundleSinkRegistry {
    /**
     * 注册诊断包 sink。
     * @param sink 诊断包 sink。
     */
    addDiagnosticBundleSink(sink: IRuntimeProfilerDiagnosticBundleSink): void;
}

/** Runtime Profiler 内存诊断包 sink。 */
export class RuntimeProfilerMemoryDiagnosticBundleSink implements IRuntimeProfilerDiagnosticBundleSink {
    public readonly id: string;
    public readonly kind: RuntimeProfilerDiagnosticBundleSinkKind = "memory";
    public readonly enabled: boolean;
    private readonly _maxBundles: number;
    private readonly _bundles: RuntimeProfilerDiagnosticBundle[] = [];

    public constructor(options?: RuntimeProfilerMemoryDiagnosticBundleSinkOptions) {
        this.id = normalizeText(options?.id, DEFAULT_MEMORY_SINK_ID);
        this.enabled = options?.enabled ?? true;
        this._maxBundles = normalizePositiveInteger(options?.maxBundles, DEFAULT_MAX_MEMORY_BUNDLES);
    }

    public dispatchDiagnosticBundle(bundle: RuntimeProfilerDiagnosticBundle): RuntimeProfilerDiagnosticBundleDispatchResult {
        this._bundles.push(bundle);
        trimArrayHead(this._bundles, this._maxBundles);
        return {
            handled: true,
            kind: this.kind,
            message: "Stored diagnostic bundle in memory.",
            metadata: {
                maxBundles: this._maxBundles,
                storedCount: this._bundles.length
            },
            sinkId: this.id,
            success: true,
            text: bundle.bundleId
        };
    }

    public getBundles(): readonly RuntimeProfilerDiagnosticBundle[] {
        return [...this._bundles];
    }

    public getLatestBundle(): RuntimeProfilerDiagnosticBundle | null {
        return this._bundles[this._bundles.length - 1] ?? null;
    }

    public getBundle(bundleId: string): RuntimeProfilerDiagnosticBundle | null {
        return this._bundles.find((bundle) => bundle.bundleId === bundleId) ?? null;
    }

    public getBundleCount(): number {
        return this._bundles.length;
    }

    public clearBundles(): void {
        this._bundles.length = 0;
    }
}

/** Runtime Profiler 文件载荷诊断包 sink。 */
export class RuntimeProfilerFileDiagnosticBundleSink implements IRuntimeProfilerDiagnosticBundleSink {
    public readonly id: string;
    public readonly kind: RuntimeProfilerDiagnosticBundleSinkKind = "file";
    public readonly enabled: boolean;
    private readonly _maxPayloads: number;
    private readonly _filenamePrefix: string;
    private readonly _extension: string;
    private readonly _mimeType: string;
    private readonly _prettyJson: boolean;
    private readonly _clock: () => number;
    private readonly _filenameFactory?: (bundle: RuntimeProfilerDiagnosticBundle, createdAt: number) => string;
    private readonly _payloads: RuntimeProfilerDiagnosticBundleFilePayload[] = [];

    public constructor(options?: RuntimeProfilerFileDiagnosticBundleSinkOptions) {
        this.id = normalizeText(options?.id, DEFAULT_FILE_SINK_ID);
        this.enabled = options?.enabled ?? true;
        this._maxPayloads = normalizePositiveInteger(options?.maxPayloads, DEFAULT_MAX_FILE_PAYLOADS);
        this._filenamePrefix = normalizeText(options?.filenamePrefix, DEFAULT_FILE_PREFIX);
        this._extension = normalizeExtension(options?.extension, DEFAULT_FILE_EXTENSION);
        this._mimeType = normalizeText(options?.mimeType, DEFAULT_JSON_MIME_TYPE);
        this._prettyJson = options?.prettyJson ?? true;
        this._clock = options?.clock ?? Date.now;
        this._filenameFactory = options?.filenameFactory;
    }

    public dispatchDiagnosticBundle(bundle: RuntimeProfilerDiagnosticBundle): RuntimeProfilerDiagnosticBundleDispatchResult {
        const payload = this.createPayload(bundle);
        this._payloads.push(payload);
        trimArrayHead(this._payloads, this._maxPayloads);
        return {
            handled: true,
            kind: this.kind,
            message: "Prepared diagnostic bundle file payload.",
            metadata: {
                filename: payload.filename,
                maxPayloads: this._maxPayloads,
                mimeType: payload.mimeType,
                payloadCount: this._payloads.length,
                sizeBytes: payload.sizeBytes
            },
            sinkId: this.id,
            success: true,
            text: payload.text
        };
    }

    public createPayload(bundle: RuntimeProfilerDiagnosticBundle): RuntimeProfilerDiagnosticBundleFilePayload {
        const createdAt = this._clock();
        const text = stringifyBundle(bundle, this._prettyJson);
        const filename = sanitizeFilename(
            this._filenameFactory?.(bundle, createdAt) ?? this.createDefaultFilename(bundle, createdAt)
        );
        return {
            bundleId: bundle.bundleId,
            createdAt,
            filename,
            mimeType: this._mimeType,
            sizeBytes: getUtf8ByteLength(text),
            text
        };
    }

    public getPayloads(): readonly RuntimeProfilerDiagnosticBundleFilePayload[] {
        return [...this._payloads];
    }

    public getLatestPayload(): RuntimeProfilerDiagnosticBundleFilePayload | null {
        return this._payloads[this._payloads.length - 1] ?? null;
    }

    public getPayloadCount(): number {
        return this._payloads.length;
    }

    public clearPayloads(): void {
        this._payloads.length = 0;
    }

    private createDefaultFilename(bundle: RuntimeProfilerDiagnosticBundle, createdAt: number): string {
        const timestamp = new Date(createdAt).toISOString().replace(/[:.]/g, "-");
        return `${this._filenamePrefix}-${bundle.bundleId}-${timestamp}.${this._extension}`;
    }
}

/** Runtime Profiler 远程队列诊断包 sink。 */
export class RuntimeProfilerRemoteQueuedDiagnosticBundleSink implements IRuntimeProfilerDiagnosticBundleSink {
    public readonly id: string;
    public readonly kind: RuntimeProfilerDiagnosticBundleSinkKind = "remote";
    public readonly enabled: boolean;
    private readonly _endpoint?: string;
    private readonly _maxQueueSize: number;
    private readonly _prettyJson: boolean;
    private readonly _clock: () => number;
    private readonly _metadata: Readonly<Record<string, RuntimeProfilerMetadataValue>>;
    private readonly _queue: RuntimeProfilerRemoteQueuedDiagnosticBundle[] = [];
    private _sequence = 0;

    public constructor(options?: RuntimeProfilerRemoteQueuedDiagnosticBundleSinkOptions) {
        this.id = normalizeText(options?.id, DEFAULT_REMOTE_QUEUE_SINK_ID);
        this.enabled = options?.enabled ?? true;
        this._endpoint = normalizeOptionalText(options?.endpoint);
        this._maxQueueSize = normalizePositiveInteger(options?.maxQueueSize, DEFAULT_MAX_REMOTE_QUEUE_SIZE);
        this._prettyJson = options?.prettyJson ?? false;
        this._clock = options?.clock ?? Date.now;
        this._metadata = cloneMetadata(options?.metadata);
    }

    public dispatchDiagnosticBundle(bundle: RuntimeProfilerDiagnosticBundle): RuntimeProfilerDiagnosticBundleDispatchResult {
        const text = stringifyBundle(bundle, this._prettyJson);
        const item: RuntimeProfilerRemoteQueuedDiagnosticBundle = {
            bundle,
            endpoint: this._endpoint,
            metadata: this._metadata,
            queuedAt: this._clock(),
            sequence: ++this._sequence,
            sizeBytes: getUtf8ByteLength(text),
            text
        };
        this._queue.push(item);
        trimArrayHead(this._queue, this._maxQueueSize);
        return {
            handled: true,
            kind: this.kind,
            message: "Queued diagnostic bundle for remote upload.",
            metadata: {
                endpoint: this._endpoint ?? null,
                maxQueueSize: this._maxQueueSize,
                queueLength: this._queue.length,
                sequence: item.sequence,
                sizeBytes: item.sizeBytes
            },
            sinkId: this.id,
            success: true,
            text: bundle.bundleId,
            url: this._endpoint
        };
    }

    public getQueue(): readonly RuntimeProfilerRemoteQueuedDiagnosticBundle[] {
        return this._queue.map((item) => cloneQueuedBundle(item));
    }

    public peekQueue(): RuntimeProfilerRemoteQueuedDiagnosticBundle | null {
        const item = this._queue[0];
        return item ? cloneQueuedBundle(item) : null;
    }

    public dequeue(): RuntimeProfilerRemoteQueuedDiagnosticBundle | null {
        const item = this._queue.shift();
        return item ? cloneQueuedBundle(item) : null;
    }

    public removeQueuedItem(sequence: number): boolean {
        const index = this._queue.findIndex((item) => item.sequence === sequence);
        if (index < 0) {
            return false;
        }
        this._queue.splice(index, 1);
        return true;
    }

    public getQueueLength(): number {
        return this._queue.length;
    }

    public clearQueue(): void {
        this._queue.length = 0;
    }
}

/**
 * 创建默认诊断包 sink 套件。
 * @param options 默认 sink 套件配置。
 * @returns 默认诊断包 sink 套件。
 */
export function createRuntimeProfilerDefaultDiagnosticBundleSinks(
    options?: RuntimeProfilerDefaultDiagnosticBundleSinksOptions
): RuntimeProfilerDefaultDiagnosticBundleSinks {
    const all: IRuntimeProfilerDiagnosticBundleSink[] = [];
    const memory = options?.memory === false ? undefined : new RuntimeProfilerMemoryDiagnosticBundleSink(options?.memory);
    const file = options?.file === false ? undefined : new RuntimeProfilerFileDiagnosticBundleSink(options?.file);
    const remoteQueue = options?.remoteQueue === false ? undefined : new RuntimeProfilerRemoteQueuedDiagnosticBundleSink(options?.remoteQueue);

    if (memory) {
        all.push(memory);
    }
    if (file) {
        all.push(file);
    }
    if (remoteQueue) {
        all.push(remoteQueue);
    }

    return {
        all,
        file,
        memory,
        remoteQueue
    };
}

/**
 * 创建并注册默认诊断包 sink 套件。
 * @param registry 可注册诊断包 sink 的对象，通常是 RuntimeProfilerModule。
 * @param options 默认 sink 套件配置。
 * @returns 已创建并注册的默认诊断包 sink 套件。
 */
export function registerRuntimeProfilerDefaultDiagnosticBundleSinks(
    registry: IRuntimeProfilerDiagnosticBundleSinkRegistry,
    options?: RuntimeProfilerDefaultDiagnosticBundleSinksOptions
): RuntimeProfilerDefaultDiagnosticBundleSinks {
    const sinks = createRuntimeProfilerDefaultDiagnosticBundleSinks(options);
    for (const sink of sinks.all) {
        registry.addDiagnosticBundleSink(sink);
    }
    return sinks;
}

function stringifyBundle(bundle: RuntimeProfilerDiagnosticBundle, prettyJson: boolean): string {
    return JSON.stringify(bundle, null, prettyJson ? 2 : 0);
}

function normalizeText(value: string | undefined, fallback: string): string {
    const normalized = value?.trim();
    return normalized && normalized.length > 0 ? normalized : fallback;
}

function normalizeOptionalText(value: string | undefined): string | undefined {
    const normalized = value?.trim();
    return normalized && normalized.length > 0 ? normalized : undefined;
}

function normalizePositiveInteger(value: number | undefined, fallback: number): number {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
        return fallback;
    }
    return Math.max(1, Math.floor(value));
}

function normalizeExtension(value: string | undefined, fallback: string): string {
    const normalized = normalizeText(value, fallback).replace(/^\.+/, "");
    return normalized.length > 0 ? normalized : fallback;
}

function sanitizeFilename(value: string): string {
    const sanitized = value.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_");
    return sanitized.length > 0 ? sanitized : `${DEFAULT_FILE_PREFIX}.${DEFAULT_FILE_EXTENSION}`;
}

function getUtf8ByteLength(text: string): number {
    const encoderConstructor = (globalThis as {
        readonly TextEncoder?: new () => { encode(value: string): { readonly length: number } };
    }).TextEncoder;
    if (encoderConstructor) {
        return new encoderConstructor().encode(text).length;
    }
    return unescape(encodeURIComponent(text)).length;
}

function trimArrayHead<T>(items: T[], maxLength: number): void {
    const overflow = items.length - maxLength;
    if (overflow > 0) {
        items.splice(0, overflow);
    }
}

function cloneMetadata(
    metadata: Readonly<Record<string, RuntimeProfilerMetadataValue>> | undefined
): Readonly<Record<string, RuntimeProfilerMetadataValue>> {
    if (!metadata) {
        return {};
    }
    const result: Record<string, RuntimeProfilerMetadataValue> = {};
    for (const [key, value] of Object.entries(metadata)) {
        if (!key) {
            continue;
        }
        if (value == null || typeof value === "string" || typeof value === "boolean") {
            result[key] = value;
            continue;
        }
        if (typeof value === "number" && Number.isFinite(value)) {
            result[key] = value;
        }
    }
    return result;
}

function cloneQueuedBundle(item: RuntimeProfilerRemoteQueuedDiagnosticBundle): RuntimeProfilerRemoteQueuedDiagnosticBundle {
    return {
        ...item,
        metadata: { ...item.metadata }
    };
}
