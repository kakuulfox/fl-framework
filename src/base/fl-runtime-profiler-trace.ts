import type {
    RuntimeProfilerResourceAttributionInput,
    RuntimeProfilerTimelineEventInput
} from "../diagnostics/runtime-profiler-types";

/**
 * Runtime Profiler 运行时采集接收器。
 * 放在 base 层，避免业务模块反向依赖 diagnostics。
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

const runtimeProfilerTraceSinks = new Set<RuntimeProfilerTraceSink>();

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
        // Profiler collection must never affect gameplay/runtime flow.
    }
}