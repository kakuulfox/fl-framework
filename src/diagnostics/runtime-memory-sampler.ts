import { RuntimeMemorySnapshot } from "./runtime-diagnostics-types";

type BrowserMemoryInfo = {
    readonly jsHeapSizeLimit?: number;
    readonly totalJSHeapSize?: number;
    readonly usedJSHeapSize?: number;
};

type PerformanceWithMemory = Performance & {
    readonly memory?: BrowserMemoryInfo;
};

type ProcessMemoryUsage = {
    readonly arrayBuffers?: number;
    readonly external?: number;
    readonly heapTotal: number;
    readonly heapUsed: number;
    readonly rss: number;
};

type ProcessWithMemoryUsage = {
    readonly memoryUsage?: () => ProcessMemoryUsage;
};

type GlobalWithProcess = typeof globalThis & {
    readonly process?: ProcessWithMemoryUsage;
};

export function captureRuntimeMemorySnapshot(): RuntimeMemorySnapshot {
    const performanceWithMemory = globalThis.performance as PerformanceWithMemory | undefined;
    const browserMemory = performanceWithMemory?.memory;
    if (browserMemory) {
        return {
            jsHeapSizeLimit: browserMemory.jsHeapSizeLimit,
            source: "performance.memory",
            supported: true,
            totalJSHeapSize: browserMemory.totalJSHeapSize,
            usedJSHeapSize: browserMemory.usedJSHeapSize
        };
    }

    const processLike = (globalThis as GlobalWithProcess).process;
    const memoryUsage = processLike?.memoryUsage;
    if (typeof memoryUsage === "function") {
        const memory = memoryUsage();
        return {
            arrayBuffers: memory.arrayBuffers,
            external: memory.external,
            heapTotal: memory.heapTotal,
            heapUsed: memory.heapUsed,
            rss: memory.rss,
            source: "process.memoryUsage",
            supported: true
        };
    }

    return {
        source: "unsupported",
        supported: false
    };
}
