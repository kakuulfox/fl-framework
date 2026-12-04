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
    readonly buffer?: CocosProfilerCounterOptionLike;
    readonly bufferSize?: CocosProfilerCounterOptionLike;
    readonly cpu?: CocosProfilerCounterOptionLike;
    readonly drawcall?: CocosProfilerCounterOptionLike;
    readonly drawcalls?: CocosProfilerCounterOptionLike;
    readonly drawCall?: CocosProfilerCounterOptionLike;
    readonly drawCalls?: CocosProfilerCounterOptionLike;
    readonly draws?: CocosProfilerCounterOptionLike;
    readonly fps?: CocosProfilerCounterOptionLike;
    readonly frame?: CocosProfilerCounterOptionLike;
    readonly game?: CocosProfilerCounterOptionLike;
    readonly gpu?: CocosProfilerCounterOptionLike;
    readonly gpuMemory?: CocosProfilerCounterOptionLike;
    readonly instances?: CocosProfilerCounterOptionLike;
    readonly logic?: CocosProfilerCounterOptionLike;
    readonly material?: CocosProfilerCounterOptionLike;
    readonly materials?: CocosProfilerCounterOptionLike;
    readonly nodes?: CocosProfilerCounterOptionLike;
    readonly physics?: CocosProfilerCounterOptionLike;
    readonly render?: CocosProfilerCounterOptionLike;
    readonly shader?: CocosProfilerCounterOptionLike;
    readonly shaders?: CocosProfilerCounterOptionLike;
    readonly texture?: CocosProfilerCounterOptionLike;
    readonly textureSize?: CocosProfilerCounterOptionLike;
    readonly tricount?: CocosProfilerCounterOptionLike;
    readonly triangle?: CocosProfilerCounterOptionLike;
    readonly triangles?: CocosProfilerCounterOptionLike;
    readonly vertex?: CocosProfilerCounterOptionLike;
    readonly vertices?: CocosProfilerCounterOptionLike;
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

type CocosLegacyLike = {
    readonly ENGINE_VERSION?: string;
    readonly DEBUG?: boolean;
    readonly DEV?: boolean;
    readonly EDITOR?: boolean;
    readonly PREVIEW?: boolean;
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
        const legacy = cclegacy as unknown as CocosLegacyLike;
        const globalScope = globalThis as unknown as {
            readonly CC_DEBUG?: boolean;
            readonly CC_DEV?: boolean;
            readonly CC_EDITOR?: boolean;
            readonly CC_PREVIEW?: boolean;
            readonly navigator?: {
                readonly language?: string;
                readonly platform?: string;
                readonly userAgent?: string;
            };
        };

        return {
            buildType: this.resolveBuildType(legacy, globalScope),
            engine: "cocos",
            engineVersion: this.readText(legacy.ENGINE_VERSION),
            gfxAPI: device?.gfxAPI,
            language: this.readText(sysInfo.language) ?? this.readText(globalScope.navigator?.language),
            notes: ["Cocos 环境信息来自 cc.sys、cclegacy 和 director.root.device。"],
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
        const triangles = this.readNamedCounter(stats, ["tricount", "triangles", "triangle"]) ?? this.readFiniteNumber(device?.numTris);
        const vertices = this.readNamedCounter(stats, ["vertices", "vertex"]) ?? (triangles == null ? undefined : triangles * 3);
        const textureMemoryBytes = this.readNamedProfilerMemoryBytes(stats, ["textureMemory", "textureSize"])
            ?? this.readFiniteNumber(device?.memoryStatus?.textureSize);
        const bufferMemoryBytes = this.readNamedProfilerMemoryBytes(stats, ["bufferMemory", "bufferSize"])
            ?? this.readFiniteNumber(device?.memoryStatus?.bufferSize);
        const statsNodeCount = this.readNamedCounter(stats, ["nodes"]);
        const sampledSceneNodeCount = statsNodeCount == null ? this.countSceneNodes() : undefined;
        if (stats) {
            notes.push("渲染计数来自 cc.profiler.stats，与 Cocos 内置 Profiler 口径保持一致。");
        } else {
            notes.push("cc.profiler.stats 暂未激活，渲染计数回退到 director.root.device。");
        }
        if (vertices != null && this.readNamedCounter(stats, ["vertices", "vertex"]) == null) {
            notes.push("当前 Cocos Profiler 只暴露三角面时，顶点数按 triangles * 3 估算。");
        }
        if (sampledSceneNodeCount != null) {
            notes.push("节点数量通过遍历当前 Cocos 场景树采样。");
        }

        const counters = this.collectProfilerCounters(stats);
        const counterMap = this.createCounterMap(counters);
        if (counters.length > 0) {
            notes.push(`已导出 Cocos profiler 原始计数器：${counters.length} 个。`);
        }

        return {
            batches: this.readNamedCounter(stats, ["batches", "batch"]),
            bufferMemoryBytes,
            counterMap,
            counters,
            cpuFrameMs: this.readNamedCounter(stats, ["cpu", "frame", "game", "logic"]),
            drawCalls: this.readNamedCounter(stats, ["draws", "drawCalls", "drawCall", "drawcalls", "drawcall"]) ?? this.readFiniteNumber(device?.numDrawCalls),
            gfxAPI: device?.gfxAPI,
            gpuFrameMs: this.readNamedCounter(stats, ["gpu"]),
            instances: this.readCounter(stats?.instances) ?? this.readFiniteNumber(device?.numInstances),
            materialCount: this.readNamedCounter(stats, ["materials", "material"]),
            nodeCount: statsNodeCount ?? sampledSceneNodeCount,
            renderer: this.readText(device?.renderer),
            shaderCount: this.readNamedCounter(stats, ["shaders", "shader"]),
            source: stats ? "cocos-profiler-stats" : "cocos-gfx-device",
            supported: true,
            textureMemoryBytes,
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
            ?? this.readNamedProfilerMemoryBytes(stats, ["textureMemory", "textureSize"])
            ?? this.readFiniteNumber(device?.memoryStatus?.textureSize);
        const bufferMemoryBytes =
            context.render.bufferMemoryBytes
            ?? this.readNamedProfilerMemoryBytes(stats, ["bufferMemory", "bufferSize"])
            ?? this.readFiniteNumber(device?.memoryStatus?.bufferSize);
        const gpuMemoryBytes = this.sumOptionalNumbers(textureMemoryBytes, bufferMemoryBytes);
        const jsMemoryBytes =
            context.baseMemory.usedJSHeapSize
            ?? context.baseMemory.heapUsed
            ?? context.baseMemory.rss;
        const usedMemoryBytes = this.sumOptionalNumbers(jsMemoryBytes, gpuMemoryBytes);
        const totalMemoryBytes = this.sumOptionalNumbers(context.baseMemory.jsHeapSizeLimit, gpuMemoryBytes);
        const notes: string[] = [
            "Cocos 内存采样会合并 JS 堆/进程内存与 Texture、Buffer 渲染内存。",
            stats
                ? "Texture/Buffer 内存来自 cc.profiler.stats。"
                : "Texture/Buffer 内存来自 director.root.device.memoryStatus，取不到时保持为空。"
        ];

        return {
            bufferMemoryBytes,
            freeMemoryBytes: totalMemoryBytes != null && usedMemoryBytes != null ? Math.max(0, totalMemoryBytes - usedMemoryBytes) : undefined,
            gpuMemoryBytes,
            metrics: [
                {
                    name: "jsOrProcessMemoryBytes",
                    label: "JS / Process Memory",
                    value: jsMemoryBytes ?? null,
                    unit: "bytes"
                },
                {
                    name: "gpuMemoryBytes",
                    label: "GPU Memory",
                    value: gpuMemoryBytes ?? null,
                    unit: "bytes"
                },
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

    private readNamedProfilerMemoryBytes(stats: CocosProfilerStatsLike | null, names: readonly string[]): number | undefined {
        if (!stats) {
            return undefined;
        }

        for (const name of names) {
            const value = this.readProfilerMemoryBytes(stats[name]);
            if (value != null) {
                return value;
            }
        }
        return undefined;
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

    private resolveBuildType(
        legacy: CocosLegacyLike,
        globalScope: {
            readonly CC_DEBUG?: boolean;
            readonly CC_DEV?: boolean;
            readonly CC_EDITOR?: boolean;
            readonly CC_PREVIEW?: boolean;
        }
    ): string | undefined {
        const isEditor = this.readBoolean(globalScope.CC_EDITOR) ?? this.readBoolean(legacy.EDITOR);
        if (isEditor === true) {
            return "editor";
        }

        const isPreview = this.readBoolean(globalScope.CC_PREVIEW) ?? this.readBoolean(legacy.PREVIEW);
        if (isPreview === true) {
            return "preview";
        }

        const isDebug = this.readBoolean(globalScope.CC_DEBUG) ?? this.readBoolean(legacy.DEBUG);
        const isDev = this.readBoolean(globalScope.CC_DEV) ?? this.readBoolean(legacy.DEV);
        if (isDebug === true || isDev === true) {
            return "development";
        }
        if (isDebug === false || isDev === false) {
            return "release";
        }
        return undefined;
    }

    private readBoolean(value: unknown): boolean | undefined {
        return typeof value === "boolean" ? value : undefined;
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
