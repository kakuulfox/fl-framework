import type {
    IRuntimeProfilerHostAdapter,
    RuntimeProfilerResourceAttributionInput,
    RuntimeProfilerTimelineEventInput
} from "../diagnostics/runtime-profiler-types";

/**
 * Runtime Profiler 运行时采集接收器。
 * 放在 base 层，避免业务模块反向依赖重型 diagnostics/profiler 实现。
 */
export interface RuntimeProfilerTraceSink {
    /**
     * 记录一条运行时 Timeline 事件。
     * @param input Timeline 事件输入。
     * @returns 接收器自定义返回值。
     */
    recordTimelineEvent(input: RuntimeProfilerTimelineEventInput): unknown;

    /**
     * 写入或更新一条资源归因记录。
     * @param input 资源归因输入。
     * @returns 接收器自定义返回值。
     */
    upsertResourceAttribution(input: RuntimeProfilerResourceAttributionInput): unknown;

    /**
     * 删除一条资源归因记录。
     * @param id 资源归因记录 id。
     * @returns 接收器自定义返回值。
     */
    removeResourceAttribution?(id: string): unknown;
}

/**
 * 供精简版引擎 bootstrap 按需挂载的轻量级 Runtime Profiler 接口。
 */
export interface IBootstrappedRuntimeProfiler {
    /**
     * 设置宿主侧渲染/内存/环境采样适配器。
     * @param adapter 宿主采样适配器。
     */
    setHostAdapter(adapter: IRuntimeProfilerHostAdapter | null): void;
}

/**
 * 默认 Runtime Profiler 启动解析器签名。
 */
export type RuntimeProfilerBootstrapResolver = () => IBootstrappedRuntimeProfiler | null;

const runtimeProfilerTraceSinks = new Set<RuntimeProfilerTraceSink>();
let defaultProfilerBootstrapResolver: RuntimeProfilerBootstrapResolver | null = null;

/**
 * 注册默认 Runtime Profiler 启动解析器（由 `fl-framework/profiler` 或全量入口按需安装）。
 * @param resolver 解析器函数，传 `null` 可清除。
 */
export function setDefaultRuntimeProfilerBootstrapResolver(
    resolver: RuntimeProfilerBootstrapResolver | null
): void {
    defaultProfilerBootstrapResolver = resolver;
}

/**
 * 获取当前已注册的默认 Runtime Profiler 启动解析器。
 * @returns 解析器或 `null`。
 */
export function getDefaultRuntimeProfilerBootstrapResolver(): RuntimeProfilerBootstrapResolver | null {
    return defaultProfilerBootstrapResolver;
}

/**
 * 在引擎 bootstrap 阶段解析可选的 Runtime Profiler 实例。
 * - 若显式传入 `null` 或 `false`，强制跳过创建（零开销）；
 * - 若传入函数或实例，直接使用；
 * - 若未传入，则尝试调用已安装的默认解析器（未加载 `fl-framework/profiler` 时返回 `null`）。
 * @param explicit 显式传入的实例、工厂或开关。
 * @returns 解析出的 Profiler 实例或 `null`。
 */
export function resolveBootstrappedRuntimeProfiler<T extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler>(
    explicit?: T | (() => T | null) | false | null
): T | null {
    if (explicit === null || explicit === false) {
        return null;
    }

    if (typeof explicit === "function") {
        return explicit() ?? null;
    }

    if (explicit && typeof explicit === "object") {
        return explicit;
    }

    return (defaultProfilerBootstrapResolver?.() as T | null) ?? null;
}

export function hasRuntimeProfilerTraceSinks(): boolean {
    return runtimeProfilerTraceSinks.size > 0;
}

export function addRuntimeProfilerTraceSink(sink: RuntimeProfilerTraceSink): void {
    if (!sink) {
        return;
    }

    runtimeProfilerTraceSinks.add(sink);
}

export function removeRuntimeProfilerTraceSink(sink: RuntimeProfilerTraceSink): void {
    runtimeProfilerTraceSinks.delete(sink);
}

export function recordRuntimeProfilerTimelineEvent(input: RuntimeProfilerTimelineEventInput): void {
    for (const sink of runtimeProfilerTraceSinks) {
        safeDispatch(() => sink.recordTimelineEvent(input));
    }
}

export function upsertRuntimeProfilerResourceAttribution(input: RuntimeProfilerResourceAttributionInput): void {
    for (const sink of runtimeProfilerTraceSinks) {
        safeDispatch(() => sink.upsertResourceAttribution(input));
    }
}

export function removeRuntimeProfilerResourceAttribution(id: string): void {
    if (!id) {
        return;
    }

    for (const sink of runtimeProfilerTraceSinks) {
        if (typeof sink.removeResourceAttribution !== "function") {
            continue;
        }
        safeDispatch(() => sink.removeResourceAttribution!(id));
    }
}

function safeDispatch(callback: () => unknown): void {
    try {
        callback();
    } catch {
        // Profiler 采集绝不能影响游戏逻辑或运行时流程。
    }
}
