import type { Control } from "godot";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";

declare const require: ((moduleId: string) => unknown) | undefined;

/**
 * 纯 JS 层的 Godot 资源加载宿主契约（兼容官方 GodotJS 与自研类 GodotJS 运行时）。
 */
export interface GodotResourceLoaderHost {
    /**
     * 检查资源是否存在（可选；支持 `exists` 或 `has_cached` / `hasCached`）。
     * @param path 资源路径。
     * @param typeHint 可选资源类型提示。
     * @returns 是否存在。
     */
    exists?(path: string, typeHint?: string): boolean;

    /**
     * 检查资源是否已缓存（可选兼容方法）。
     * @param path 资源路径。
     * @returns 是否存在缓存。
     */
    has_cached?(path: string): boolean;

    /**
     * 驼峰风格的缓存检查兼容方法。
     * @param path 资源路径。
     * @returns 是否存在缓存。
     */
    hasCached?(path: string): boolean;

    /**
     * 同步或桥接加载 Godot 资源对象。
     * @param path 资源路径。
     * @param typeHint 可选资源类型提示。
     * @param cacheMode 可选缓存策略枚举值。
     * @returns 加载出的资源对象或 `null`。
     */
    load<T = Object>(path: string, typeHint?: string, cacheMode?: number): T | null;
}

/**
 * 纯 JS 层的 Godot UI 遮罩宿主能力契约。
 */
export interface GodotMaskHostBindings {
    /**
     * 创建遮罩节点工厂（未提供时回退使用 `ColorRect` 构造器）。
     */
    createMaskNode?: (nodeName: string) => Control;

    /**
     * 可选的 `ColorRect` 构造函数（用于复用已有遮罩节点判定与默认创建）。
     */
    ColorRect?: new (...args: any[]) => Control;

    /**
     * 创建颜色对象的工厂函数（未提供时回退使用 `Color` 构造器或 `{ r, g, b, a }` 纯对象）。
     */
    createColor?: (r: number, g: number, b: number, a: number) => Object;

    /**
     * 可选的 `Color` 构造函数。
     */
    Color?: new (r: number, g: number, b: number, a: number) => Object;

    /**
     * 拦截鼠标输入的枚举值（Godot `MOUSE_FILTER_STOP` 默认值为 `0`）。
     */
    mouseFilterStop?: number;

    /**
     * 忽略鼠标输入的枚举值（Godot `MOUSE_FILTER_IGNORE` 默认值为 `2`）。
     */
    mouseFilterIgnore?: number;
}

/**
 * Godot 适配层纯 JS 宿主全局绑定配置。
 * 允许项目在未知或自定义的 JS 暴露方式下（如 `globalThis`、自定义模块名、驼峰/下划线 API）一次性完成注入，
 * 框架包自身不包含任何顶层运行时 `import ... from "godot"`。
 */
export interface GodotHostBindings extends GodotMaskHostBindings {
    /**
     * 资源加载器宿主对象。
     */
    resourceLoader?: GodotResourceLoaderHost;

    /**
     * 可选的 `AudioStreamPlayer` 节点创建工厂（供 `GodotAudioBackend` 池化使用）。
     */
    createAudioPlayer?: (nodeName: string) => Object;

    /**
     * 可选的 `AudioStreamPlayer` 构造函数（供 `GodotAudioBackend` 池化使用）。
     */
    AudioStreamPlayer?: new () => Object;
}

let configuredHostBindings: GodotHostBindings | null = null;

/**
 * 配置全局 Godot JS 宿主绑定（传 `null` 清空显式配置）。
 * @param bindings 宿主绑定对象或 `null`。
 */
export function configureGodotHostBindings(bindings: GodotHostBindings | null): void {
    configuredHostBindings = bindings ? { ...bindings } : null;
}

/**
 * 读取当前显式配置的 Godot JS 宿主绑定。
 * @returns 当前宿主绑定快照或 `null`。
 */
export function getGodotHostBindings(): GodotHostBindings | null {
    return configuredHostBindings ? { ...configuredHostBindings } : null;
}

/**
 * 按“显式参数 > configureGodotHostBindings > globalThis > 动态 CJS require('godot')”顺序惰性解析 ResourceLoader。
 * @param explicit 显式传入的资源加载器。
 * @returns 可用的 `GodotResourceLoaderHost`。
 */
export function resolveGodotResourceLoader(explicit?: GodotResourceLoaderHost): GodotResourceLoaderHost {
    if (explicit && typeof explicit.load === "function") {
        return explicit;
    }

    if (configuredHostBindings?.resourceLoader && typeof configuredHostBindings.resourceLoader.load === "function") {
        return configuredHostBindings.resourceLoader;
    }

    const ambient = resolveAmbientGodotNamespace();
    const candidate = (ambient?.ResourceLoader ?? (globalThis as Record<string, unknown>).ResourceLoader) as GodotResourceLoaderHost | undefined;
    if (candidate && typeof candidate.load === "function") {
        return candidate;
    }

    throw new FlFrameworkException(
        "Godot ResourceLoader host is not configured. Pass resourceLoader in GodotResourceLoaderAssetBridgeOptions or call configureGodotHostBindings()."
    );
}

/**
 * 惰性解析 UI 遮罩所需的节点构造、颜色构造与鼠标过滤常量。
 * @param explicit 显式传入的遮罩宿主配置。
 * @returns 归一化后的遮罩宿主能力集。
 */
export function resolveGodotMaskHost(explicit?: GodotMaskHostBindings): Required<Pick<GodotMaskHostBindings, "mouseFilterStop" | "mouseFilterIgnore">> & GodotMaskHostBindings {
    const ambient = resolveAmbientGodotNamespace();
    const globalObj = globalThis as Record<string, unknown>;

    const ColorRectCtor = explicit?.ColorRect
        ?? configuredHostBindings?.ColorRect
        ?? (ambient?.ColorRect as (new (...args: any[]) => Control) | undefined)
        ?? (globalObj.ColorRect as (new (...args: any[]) => Control) | undefined);

    const ColorCtor = explicit?.Color
        ?? configuredHostBindings?.Color
        ?? (ambient?.Color as (new (r: number, g: number, b: number, a: number) => Object) | undefined)
        ?? (globalObj.Color as (new (r: number, g: number, b: number, a: number) => Object) | undefined);

    const ambientControl = (ambient?.Control ?? globalObj.Control) as {
        MouseFilter?: {
            MOUSE_FILTER_STOP?: number;
            MOUSE_FILTER_IGNORE?: number;
            STOP?: number;
            IGNORE?: number;
        };
    } | undefined;

    const mouseFilterStop = explicit?.mouseFilterStop
        ?? configuredHostBindings?.mouseFilterStop
        ?? ambientControl?.MouseFilter?.MOUSE_FILTER_STOP
        ?? ambientControl?.MouseFilter?.STOP
        ?? 0;

    const mouseFilterIgnore = explicit?.mouseFilterIgnore
        ?? configuredHostBindings?.mouseFilterIgnore
        ?? ambientControl?.MouseFilter?.MOUSE_FILTER_IGNORE
        ?? ambientControl?.MouseFilter?.IGNORE
        ?? 2;

    const createMaskNode = explicit?.createMaskNode
        ?? configuredHostBindings?.createMaskNode
        ?? (ColorRectCtor ? ((nodeName: string) => {
            const rect = new ColorRectCtor();
            (rect as unknown as { name?: string }).name = nodeName;
            return rect;
        }) : undefined);

    const createColor = explicit?.createColor
        ?? configuredHostBindings?.createColor
        ?? (ColorCtor
            ? ((r: number, g: number, b: number, a: number) => new ColorCtor(r, g, b, a))
            : ((r: number, g: number, b: number, a: number) => ({ r, g, b, a })));

    return {
        ColorRect: ColorRectCtor,
        Color: ColorCtor,
        createMaskNode,
        createColor,
        mouseFilterStop,
        mouseFilterIgnore
    };
}

/**
 * 按“显式参数 > configureGodotHostBindings > globalThis > 动态 CJS require('godot')”顺序惰性解析 `AudioStreamPlayer` 创建工厂。
 * @param explicit 显式传入的播放器工厂或构造函数配置。
 * @returns 可用的播放器节点创建函数。
 */
export function resolveGodotAudioPlayerFactory<TPlayer extends { name?: string } = { name?: string }>(explicit?: {
    createPlayer?: (nodeName: string) => TPlayer;
    AudioStreamPlayer?: new () => TPlayer;
}): (nodeName: string) => TPlayer {
    if (explicit?.createPlayer) {
        return explicit.createPlayer;
    }

    if (configuredHostBindings?.createAudioPlayer) {
        return configuredHostBindings.createAudioPlayer as (nodeName: string) => TPlayer;
    }

    const ambient = resolveAmbientGodotNamespace();
    const globalObj = globalThis as Record<string, unknown>;
    const PlayerCtor = (explicit?.AudioStreamPlayer
        ?? configuredHostBindings?.AudioStreamPlayer
        ?? ambient?.AudioStreamPlayer
        ?? globalObj.AudioStreamPlayer) as (new () => TPlayer) | undefined;

    if (typeof PlayerCtor === "function") {
        return (nodeName: string) => {
            const player = new PlayerCtor();
            player.name = nodeName;
            return player;
        };
    }

    throw new FlFrameworkException(
        "Godot AudioStreamPlayer host is not configured. Pass createPlayer / AudioStreamPlayer in GodotAudioBackend options or call configureGodotHostBindings()."
    );
}

function resolveAmbientGodotNamespace(): Record<string, unknown> | null {
    const globalObj = globalThis as Record<string, unknown>;
    if (globalObj.godot && typeof globalObj.godot === "object") {
        return globalObj.godot as Record<string, unknown>;
    }

    const godotModuleId = "godot";
    if (typeof require === "function") {
        try {
            const loaded = require(godotModuleId);
            if (loaded && typeof loaded === "object") {
                return loaded as Record<string, unknown>;
            }
        } catch {
            // Ignore when "godot" module is absent in pure ESM / custom JS VMs.
        }
    }

    return null;
}
