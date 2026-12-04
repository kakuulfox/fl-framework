import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";

declare const require: ((moduleId: string) => unknown) | undefined;

/**
 * 纯 TypeScript 结构化的 Godot 整数兼容类型（同时兼容 GodotJS `number` 与 Godot 4 GDExtension `number | bigint`）。
 */
export type GodotHostIntLike = number | bigint;

/**
 * 纯 TypeScript 结构化的 Godot 节点最小契约（同时兼容官方 GodotJS `Node`、GDExtension `JsBradge` 绑定与纯单元测试对象）。
 */
export interface GodotHostNodeLike {
    /** 节点名称（兼容 `string` 与 `StringName` 对象）。 */
    name?: string | Object;
    /** 节点可见性。 */
    visible?: boolean;
    /** 下划线风格 2D 渲染深度。 */
    z_index?: GodotHostIntLike;
    /** 驼峰风格 2D 渲染深度。 */
    zIndex?: GodotHostIntLike;
    /** 节点位置。 */
    position?: Object;
    /** 节点旋转。 */
    rotation?: number | Object;
    /** 节点缩放。 */
    scale?: Object;
    /** 节点变换矩阵。 */
    transform?: Object;
    /** 节点调制颜色。 */
    modulate?: Object;
    /**
     * 添加子节点（下划线风格）。
     * @param node 子节点。
     * @param args 可选宿主扩展参数。
     */
    add_child?(node: any, ...args: any[]): void;
    /**
     * 添加子节点（驼峰风格）。
     * @param node 子节点。
     * @param args 可选宿主扩展参数。
     */
    addChild?(node: any, ...args: any[]): void;
    /**
     * 移除子节点（下划线风格）。
     * @param node 子节点。
     */
    remove_child?(node: any): void;
    /**
     * 移除子节点（驼峰风格）。
     * @param node 子节点。
     */
    removeChild?(node: any): void;
    /**
     * 调整子节点顺序（下划线风格）。
     * @param node 子节点。
     * @param toIndex 目标索引。
     */
    move_child?(node: any, toIndex: number): void;
    /**
     * 调整子节点顺序（驼峰风格）。
     * @param node 子节点。
     * @param toIndex 目标索引。
     */
    moveChild?(node: any, toIndex: number): void;
    /**
     * 获取父节点（下划线风格）。
     * @returns 父节点或 `null`。
     */
    get_parent?(): GodotHostNodeLike | null;
    /**
     * 获取父节点（驼峰风格）。
     * @returns 父节点或 `null`。
     */
    getParent?(): GodotHostNodeLike | null;
    /**
     * 获取子节点数量（下划线风格）。
     * @param includeInternal 是否包含内部节点。
     * @returns 子节点数。
     */
    get_child_count?(includeInternal?: boolean): GodotHostIntLike;
    /**
     * 获取子节点数量（驼峰风格）。
     * @param includeInternal 是否包含内部节点。
     * @returns 子节点数。
     */
    getChildCount?(includeInternal?: boolean): GodotHostIntLike;
    /**
     * 按索引获取子节点（下划线风格）。
     * @param index 子节点索引。
     * @param includeInternal 是否包含内部节点。
     * @returns 子节点或 `null`。
     */
    get_child?(index: number, includeInternal?: boolean): GodotHostNodeLike | null;
    /**
     * 按索引获取子节点（驼峰风格）。
     * @param index 子节点索引。
     * @param includeInternal 是否包含内部节点。
     * @returns 子节点或 `null`。
     */
    getChild?(index: number, includeInternal?: boolean): GodotHostNodeLike | null;
    /**
     * 按路径安全获取节点（下划线风格）。
     * @param path 节点路径。
     * @returns 节点或 `null`。
     */
    get_node_or_null?(path: any): GodotHostNodeLike | null;
    /**
     * 按路径安全获取节点（驼峰风格）。
     * @param path 节点路径。
     * @returns 节点或 `null`。
     */
    getNodeOrNull?(path: any): GodotHostNodeLike | null;
    /**
     * 查找匹配名称的子节点（下划线风格）。
     * @param pattern 匹配模式。
     * @param recursive 是否递归查找。
     * @param owned 是否仅限拥有节点。
     * @returns 匹配节点或 `null`。
     */
    find_child?(pattern: string, recursive?: boolean, owned?: boolean): GodotHostNodeLike | null;
    /**
     * 查找匹配名称的子节点（驼峰风格）。
     * @param pattern 匹配模式。
     * @param recursive 是否递归查找。
     * @param owned 是否仅限拥有节点。
     * @returns 匹配节点或 `null`。
     */
    findChild?(pattern: string, recursive?: boolean, owned?: boolean): GodotHostNodeLike | null;
    /**
     * 派发 Godot 信号（下划线风格）。
     * @param signal 信号名。
     * @param args 信号参数。
     * @returns 派发状态或返回值。
     */
    emit_signal?(signal: any, ...args: any[]): unknown;
    /**
     * 派发 Godot 信号（驼峰风格）。
     * @param signal 信号名。
     * @param args 信号参数。
     * @returns 派发状态或返回值。
     */
    emitSignal?(signal: any, ...args: any[]): unknown;
    /**
     * 连接信号监听器。
     * @param signal 信号名。
     * @param listener 回调函数。
     * @param args 可选标志参数。
     * @returns 连接状态或返回值。
     */
    connect?(signal: any, listener: any, ...args: any[]): unknown;
    /**
     * 断开信号监听器。
     * @param signal 信号名。
     * @param listener 回调函数。
     * @returns 断开状态或返回值。
     */
    disconnect?(signal: any, listener: any): unknown;
    /**
     * 将节点加入帧末安全销毁队列（下划线风格）。
     */
    queue_free?(): void;
    /**
     * 将节点加入帧末安全销毁队列（驼峰风格）。
     */
    queueFree?(): void;
    /**
     * 判断节点是否已处于待销毁状态（下划线风格）。
     * @returns 已标记销毁时返回 `true`。
     */
    is_queued_for_deletion?(): boolean;
    /**
     * 判断节点是否已处于待销毁状态（驼峰风格）。
     * @returns 已标记销毁时返回 `true`。
     */
    isQueuedForDeletion?(): boolean;
}

/**
 * 纯 TypeScript 结构化的 Godot `Control` 契约。
 */
export interface GodotHostControlLike extends GodotHostNodeLike {
    /** 控件尺寸对象。 */
    size?: Object;
    /** 下划线风格鼠标事件过滤模式。 */
    mouse_filter?: GodotHostIntLike;
    /** 驼峰风格鼠标事件过滤模式。 */
    mouseFilter?: GodotHostIntLike;
    /** 左锚点（下划线）。 */
    anchor_left?: number;
    /** 上锚点（下划线）。 */
    anchor_top?: number;
    /** 右锚点（下划线）。 */
    anchor_right?: number;
    /** 下锚点（下划线）。 */
    anchor_bottom?: number;
    /** 左偏移（下划线）。 */
    offset_left?: number;
    /** 上偏移（下划线）。 */
    offset_top?: number;
    /** 右偏移（下划线）。 */
    offset_right?: number;
    /** 下偏移（下划线）。 */
    offset_bottom?: number;
    /** 水平扩展方向（下划线）。 */
    grow_horizontal?: GodotHostIntLike;
    /** 垂直扩展方向（下划线）。 */
    grow_vertical?: GodotHostIntLike;
    /** 水平扩展方向（驼峰）。 */
    growHorizontal?: GodotHostIntLike;
    /** 垂直扩展方向（驼峰）。 */
    growVertical?: GodotHostIntLike;
}

/**
 * 纯 TypeScript 结构化的 Godot `ColorRect` 契约。
 */
export interface GodotHostColorRectLike extends GodotHostControlLike {
    /** 矩形填充颜色。 */
    color?: Object;
}

/**
 * 纯 TypeScript 结构化的 Godot `PackedScene` 契约。
 */
export interface GodotHostPackedSceneLike {
    /**
     * 检查场景资源是否可实例化（下划线风格）。
     * @returns 可实例化时返回 `true`。
     */
    can_instantiate?(): boolean;
    /**
     * 检查场景资源是否可实例化（驼峰风格）。
     * @returns 可实例化时返回 `true`。
     */
    canInstantiate?(): boolean;
    /**
     * 实例化场景根节点。
     * @returns 新节点实例。
     */
    instantiate?(): unknown;
}

/**
 * Godot `ResourceLoader` 多线程加载状态常量（对应 Godot 4 `ResourceLoader.ThreadLoadStatus`）。
 */
export enum GodotThreadLoadStatus {
    InvalidResource = 0,
    InProgress = 1,
    Failed = 2,
    Loaded = 3
}

/**
 * 纯 JS 层的 Godot 资源加载宿主契约（兼容官方 GodotJS 与自研类 GodotJS 运行时，支持同步 `load` 与异步多线程 `load_threaded_*`）。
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

    /**
     * 发起后台多线程资源加载请求（Godot `ResourceLoader.load_threaded_request`）。
     * @param path 资源路径。
     * @param typeHint 可选资源类型提示。
     * @param useSubThreads 是否使用多子线程。
     * @param cacheMode 可选缓存策略枚举值。
     * @returns Godot 错误码（`0` 表示成功）。
     */
    load_threaded_request?(path: string, typeHint?: string, useSubThreads?: boolean, cacheMode?: number): number;

    /**
     * 驼峰风格的后台多线程资源加载请求方法。
     * @param path 资源路径。
     * @param typeHint 可选资源类型提示。
     * @param useSubThreads 是否使用多子线程。
     * @param cacheMode 可选缓存策略枚举值。
     * @returns Godot 错误码（`0` 表示成功）。
     */
    loadThreadedRequest?(path: string, typeHint?: string, useSubThreads?: boolean, cacheMode?: number): number;

    /**
     * 查询后台多线程资源加载状态与进度（Godot `ResourceLoader.load_threaded_get_status`）。
     * @param path 资源路径。
     * @param progress 可选单元素进度输出数组 `[0..1]`。
     * @returns 线程加载状态枚举值。
     */
    load_threaded_get_status?(path: string, progress?: number[]): number;

    /**
     * 驼峰风格的后台多线程资源加载状态查询方法。
     * @param path 资源路径。
     * @param progress 可选单元素进度输出数组 `[0..1]`。
     * @returns 线程加载状态枚举值。
     */
    loadThreadedGetStatus?(path: string, progress?: number[]): number;

    /**
     * 获取已完成后台加载的资源实例（Godot `ResourceLoader.load_threaded_get`）。
     * @param path 资源路径。
     * @returns 加载出的资源对象或 `null`。
     */
    load_threaded_get?<T = Object>(path: string): T | null;

    /**
     * 驼峰风格的后台加载结果提取方法。
     * @param path 资源路径。
     * @returns 加载出的资源对象或 `null`。
     */
    loadThreadedGet?<T = Object>(path: string): T | null;
}

/**
 * 纯 JS 层的 Godot UI 遮罩宿主能力契约。
 */
export interface GodotMaskHostBindings {
    /**
     * 创建遮罩节点工厂（未提供时回退使用 `ColorRect` 构造器）。
     */
    createMaskNode?: (nodeName: string) => GodotHostColorRectLike;

    /**
     * 可选的 `ColorRect` 构造函数（用于复用已有遮罩节点判定与默认创建）。
     */
    ColorRect?: new (...args: any[]) => GodotHostColorRectLike;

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
 * 框架包自身不包含任何顶层运行时或声明层 `import ... from "godot"`。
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
        ?? (ambient?.ColorRect as (new (...args: any[]) => GodotHostColorRectLike) | undefined)
        ?? (globalObj.ColorRect as (new (...args: any[]) => GodotHostColorRectLike) | undefined);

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
            rect.name = nodeName;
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
export function resolveGodotAudioPlayerFactory<TPlayer extends { name?: string | Object } = { name?: string | Object }>(explicit?: {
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

let cachedRequiredGodotNamespace: Record<string, unknown> | null | undefined;

function resolveAmbientGodotNamespace(): Record<string, unknown> | null {
    const globalObj = globalThis as Record<string, unknown>;
    if (globalObj.godot && typeof globalObj.godot === "object") {
        return globalObj.godot as Record<string, unknown>;
    }

    if (cachedRequiredGodotNamespace !== undefined) {
        return cachedRequiredGodotNamespace;
    }

    const godotModuleId = "godot";
    if (typeof require === "function") {
        try {
            const loaded = require(godotModuleId);
            if (loaded && typeof loaded === "object") {
                cachedRequiredGodotNamespace = loaded as Record<string, unknown>;
                return cachedRequiredGodotNamespace;
            }
        } catch {
            // Ignore when "godot" module is absent in pure ESM / custom JS VMs.
        }
    }

    cachedRequiredGodotNamespace = null;
    return null;
}
