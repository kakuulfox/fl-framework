import { cclegacy, director, profiler, sys } from "cc";
import {
    IRuntimeProfilerHostAdapter,
    IRuntimeProfilerMemorySampler,
    IRuntimeProfilerRenderSampler,
    RuntimeProfilerMemorySamplerContext,
    RuntimeProfilerCounter,
    RuntimeProfilerEnvironmentInfo,
    RuntimeProfilerRenderStats
} from "../../../src/diagnostics/runtime-profiler-types";
import { RuntimeMemorySnapshot } from "../../../src/diagnostics/runtime-diagnostics-types";

type CocosDeviceLike = {
    readonly numDrawCalls?: number;
    readonly numInstances?: number;
    readonly numTris?: number;
    readonly memoryStatus?: {
        readonly bufferSize?: number;
        readonly textureSize?: number;
    };
    readonly renderer?: string;
    readonly vendor?: string;
    readonly gfxAPI?: string | number;
};

type CocosProfilerCounterLike = {
    readonly value?: number;
    human?: () => number;
};

type CocosProfilerCounterOptionLike = {
    readonly counter?: CocosProfilerCounterLike;
};

type CocosProfilerStatsLike = Readonly<Record<string, CocosProfilerCounterOptionLike | undefined>> & {
    readonly batch?: CocosProfilerCounterOptionLike;
    readonly batches?: CocosProfilerCounterOptionLike;
    readonly cpu?: CocosProfilerCounterOptionLike;
    readonly draws?: CocosProfilerCounterOptionLike;
    readonly fps?: CocosProfilerCounterOptionLike;
    readonly frame?: CocosProfilerCounterOptionLike;
    readonly game?: CocosProfilerCounterOptionLike;
    readonly gpu?: CocosProfilerCounterOptionLike;
    readonly instances?: CocosProfilerCounterOptionLike;
    readonly logic?: CocosProfilerCounterOptionLike;
    readonly material?: CocosProfilerCounterOptionLike;
    readonly materials?: CocosProfilerCounterOptionLike;
    readonly nodes?: CocosProfilerCounterOptionLike;
    readonly physics?: CocosProfilerCounterOptionLike;
    readonly render?: CocosProfilerCounterOptionLike;
    readonly shader?: CocosProfilerCounterOptionLike;
    readonly shaders?: CocosProfilerCounterOptionLike;
    readonly tricount?: CocosProfilerCounterOptionLike;
    readonly textureMemory?: CocosProfilerCounterOptionLike;
    readonly bufferMemory?: CocosProfilerCounterOptionLike;
};

type CocosNodeLike = {
    readonly children?: readonly CocosNodeLike[];
};

type CocosSysLike = {
    readonly isBrowser?: boolean;
    readonly isNative?: boolean;
    readonly language?: string;
    readonly os?: string;
    readonly platform?: string | number;
};

/**
 * Cocos 渲染统计采样器。
 * 优先读取 Cocos Profiler 计数器，回退到 GFX device 暴露的渲染计数。
 */
export class CocosRuntimeProfilerRenderSampler implements IRuntimeProfilerHostAdapter, IRuntimeProfilerRenderSampler, IRuntimeProfilerMemorySampler {
    captureEnvironmentInfo(): RuntimeProfilerEnvironmentInfo {
        const root = director.root;
        const device = root?.device as CocosDeviceLike | null | undefined;
        const sysInfo = sys as unknown as CocosSysLike;
        const legacy = cclegacy as unknown as { readonly ENGINE_VERSION?: string };
        const globalScope = globalThis as unknown as {
            readonly navigator?: {
                readonly language?: string;
                readonly platform?: string;
                readonly userAgent?: string;
            };
        };

        return {
            engine: "cocos",
            engineVersion: this.readText(legacy.ENGINE_VERSION),
            gfxAPI: device?.gfxAPI,
            language: this.readText(sysInfo.language) ?? this.readText(globalScope.navigator?.language),
            notes: ["Cocos environment info is sampled from cc.sys, cclegacy and director.root.device."],
            os: this.readText(sysInfo.os),
            platform: this.readText(sysInfo.platform) ?? this.readText(globalScope.navigator?.platform),
            renderer: this.readText(device?.renderer),
            runtime: sysInfo.isNative ? "native" : sysInfo.isBrowser ? "browser" : undefined,
            userAgent: this.readText(globalScope.navigator?.userAgent),
            vendor: this.readText(device?.vendor)
        };
    }

    captureRenderStats(): RuntimeProfilerRenderStats {
        const root = director.root;
        const device = root?.device as CocosDeviceLike | null | undefined;
        const stats = profiler.stats as unknown as CocosProfilerStatsLike | null;
        if (!device && !stats) {
            return {
                supported: false,
                source: "cocos-profiler",
                notes: ["Cocos profiler stats and director.root.device are not ready."]
            };
        }

        const notes: string[] = [];
        const triangles = this.readCounter(stats?.tricount) ?? this.readFiniteNumber(device?.numTris);
        const vertices = triangles == null ? undefined : triangles * 3;
        const nodeCount = this.countSceneNodes();
        if (stats) {
            notes.push("Render counters are read from cc.profiler.stats, matching Cocos built-in Profiler.");
        } else {
            notes.push("cc.profiler.stats is not active; render counters are read from director.root.device.");
        }
        if (vertices != null) {
            notes.push("Cocos built-in Profiler exposes triangles but not vertices; vertices are estimated as triangles * 3.");
        }
        if (nodeCount != null) {
            notes.push("Node count is sampled by walking the active Cocos scene tree.");
        }

        const counters = this.collectProfilerCounters(stats);
        const counterMap = this.createCounterMap(counters);
        if (counters.length > 0) {
            notes.push(`Cocos profiler counters exported: ${counters.length}.`);
        }

        return {
            batches: this.readNamedCounter(stats, ["batches", "batch"]),
            bufferMemoryBytes: this.readProfilerMemoryBytes(stats?.bufferMemory) ?? this.readFiniteNumber(device?.memoryStatus?.bufferSize),
            counterMap,
            counters,
            cpuFrameMs: this.readNamedCounter(stats, ["cpu", "frame", "game", "logic"]),
            drawCalls: this.readCounter(stats?.draws) ?? this.readFiniteNumber(device?.numDrawCalls),
            gfxAPI: device?.gfxAPI,
            gpuFrameMs: this.readNamedCounter(stats, ["gpu"]),
            instances: this.readCounter(stats?.instances) ?? this.readFiniteNumber(device?.numInstances),
            materialCount: this.readNamedCounter(stats, ["materials", "material"]),
            nodeCount: this.readNamedCounter(stats, ["nodes"]) ?? nodeCount,
            renderer: this.readText(device?.renderer),
            shaderCount: this.readNamedCounter(stats, ["shaders", "shader"]),
            source: stats ? "cocos-profiler-stats" : "cocos-gfx-device",
            supported: true,
            textureMemoryBytes: this.readProfilerMemoryBytes(stats?.textureMemory) ?? this.readFiniteNumber(device?.memoryStatus?.textureSize),
            triangles,
            vendor: this.readText(device?.vendor),
            vertices,
            notes
        };
    }

    captureMemoryStats(context: RuntimeProfilerMemorySamplerContext): RuntimeMemorySnapshot {
        const root = director.root;
        const device = root?.device as CocosDeviceLike | null | undefined;
        const stats = profiler.stats as unknown as CocosProfilerStatsLike | null;
        const textureMemoryBytes =
            context.render.textureMemoryBytes
            ?? this.readProfilerMemoryBytes(stats?.textureMemory)
            ?? this.readFiniteNumber(device?.memoryStatus?.textureSize);
        const bufferMemoryBytes =
            context.render.bufferMemoryBytes
            ?? this.readProfilerMemoryBytes(stats?.bufferMemory)
            ?? this.readFiniteNumber(device?.memoryStatus?.bufferSize);
        const gpuMemoryBytes = this.sumOptionalNumbers(textureMemoryBytes, bufferMemoryBytes);
        const jsMemoryBytes =
            context.baseMemory.usedJSHeapSize
            ?? context.baseMemory.heapUsed
            ?? context.baseMemory.rss;
        const usedMemoryBytes = this.sumOptionalNumbers(jsMemoryBytes, gpuMemoryBytes);
        const totalMemoryBytes = this.sumOptionalNumbers(context.baseMemory.jsHeapSizeLimit, gpuMemoryBytes);
        const notes: string[] = [
            "Cocos memory sampler merges JS heap/process memory with texture and buffer memory.",
            stats
                ? "Texture/Buffer memory is read from cc.profiler.stats."
                : "Texture/Buffer memory is read from director.root.device.memoryStatus when available."
        ];

        return {
            bufferMemoryBytes,
            freeMemoryBytes: totalMemoryBytes != null && usedMemoryBytes != null ? Math.max(0, totalMemoryBytes - usedMemoryBytes) : undefined,
            gpuMemoryBytes,
            metrics: [
                {
                    name: "textureMemoryBytes",
                    label: "Texture Memory",
                    value: textureMemoryBytes ?? null,
                    unit: "bytes"
                },
                {
                    name: "bufferMemoryBytes",
                    label: "Buffer Memory",
                    value: bufferMemoryBytes ?? null,
                    unit: "bytes"
                }
            ],
            notes,
            source: stats ? "cocos-profiler-memory" : "cocos-gfx-device-memory",
            supported: textureMemoryBytes != null || bufferMemoryBytes != null,
            textureMemoryBytes,
            totalMemoryBytes,
            usedMemoryBytes
        };
    }

    private collectProfilerCounters(stats: CocosProfilerStatsLike | null): RuntimeProfilerCounter[] {
        if (!stats) {
            return [];
        }

        return Object.keys(stats)
            .sort((a, b) => a.localeCompare(b))
            .reduce<RuntimeProfilerCounter[]>((result, name) => {
                const value = this.readCounter(stats[name]);
                if (value == null) {
                    return result;
                }

                result.push({
                    label: this.resolveCounterLabel(name),
                    name,
                    source: "cc.profiler.stats",
                    unit: this.resolveCounterUnit(name),
                    value: this.roundCounterValue(value)
                });
                return result;
            }, []);
    }

    private createCounterMap(counters: readonly RuntimeProfilerCounter[]): Record<string, RuntimeProfilerCounter> | undefined {
        if (counters.length === 0) {
            return undefined;
        }

        return counters.reduce<Record<string, RuntimeProfilerCounter>>((result, counter) => {
            result[counter.name] = counter;
            return result;
        }, {});
    }

    private readCounter(option: CocosProfilerCounterOptionLike | undefined): number | undefined {
        const counter = option?.counter;
        if (!counter) {
            return undefined;
        }

        const humanValue = typeof counter.human === "function" ? counter.human() : undefined;
        return this.readFiniteNumber(humanValue) ?? this.readFiniteNumber(counter.value);
    }

    private readNamedCounter(stats: CocosProfilerStatsLike | null, names: readonly string[]): number | undefined {
        if (!stats) {
            return undefined;
        }
        for (const name of names) {
            const value = this.readCounter(stats[name]);
            if (value != null) {
                return value;
            }
        }
        return undefined;
    }

    private readProfilerMemoryBytes(option: CocosProfilerCounterOptionLike | undefined): number | undefined {
        const megabytes = this.readCounter(option);
        return megabytes == null ? undefined : megabytes * 1024 * 1024;
    }

    private readFiniteNumber(value: unknown): number | undefined {
        return typeof value === "number" && Number.isFinite(value) ? value : undefined;
    }

    private sumOptionalNumbers(...values: readonly (number | undefined)[]): number | undefined {
        let total = 0;
        let hasValue = false;
        for (const value of values) {
            if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
                continue;
            }
            total += value;
            hasValue = true;
        }

        return hasValue ? total : undefined;
    }

    private readText(value: unknown): string | undefined {
        return typeof value === "string" && value.length > 0 ? value : undefined;
    }

    private countSceneNodes(): number | undefined {
        const getScene = (director as unknown as { getScene?: () => CocosNodeLike | null }).getScene;
        if (typeof getScene !== "function") {
            return undefined;
        }

        const scene = getScene.call(director);
        if (!scene) {
            return undefined;
        }

        let count = 0;
        const stack: CocosNodeLike[] = [scene];
        while (stack.length > 0 && count < 50000) {
            const node = stack.pop();
            if (!node) {
                continue;
            }
            count++;
            const children = node.children ?? [];
            for (let index = 0; index < children.length; index++) {
                stack.push(children[index]);
            }
        }
        return count;
    }

    private resolveCounterLabel(name: string): string {
        switch (name) {
            case "batch":
            case "batches":
                return "Batches";
            case "bufferMemory":
                return "Buffer Memory";
            case "cpu":
                return "CPU Frame";
            case "draws":
                return "Draw Calls";
            case "fps":
                return "FPS";
            case "frame":
                return "Frame";
            case "game":
                return "Game";
            case "gpu":
                return "GPU Frame";
            case "instances":
                return "Instances";
            case "logic":
                return "Logic";
            case "material":
            case "materials":
                return "Materials";
            case "nodes":
                return "Nodes";
            case "physics":
                return "Physics";
            case "render":
                return "Render";
            case "shader":
            case "shaders":
                return "Shaders";
            case "textureMemory":
                return "Texture Memory";
            case "tricount":
                return "Triangles";
            default:
                return name;
        }
    }

    private resolveCounterUnit(name: string): string | undefined {
        switch (name) {
            case "fps":
                return "fps";
            case "cpu":
            case "frame":
            case "game":
            case "gpu":
            case "logic":
            case "physics":
            case "render":
                return "ms";
            case "bufferMemory":
            case "textureMemory":
                return "MB";
            case "batch":
            case "batches":
            case "draws":
            case "instances":
            case "material":
            case "materials":
            case "nodes":
            case "shader":
            case "shaders":
            case "tricount":
                return "count";
            default:
                return undefined;
        }
    }

    private roundCounterValue(value: number): number {
        return Math.round(value * 100) / 100;
    }
}
