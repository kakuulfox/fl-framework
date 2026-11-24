import { Control, Engine, Label, Node, OS, Performance, RenderingServer, ResourceLoader, VBoxContainer, Vector2 } from "godot";
import type {
    diagnostics,
    GodotAssetBridge,
    GodotResolvedAssetAddress
} from "fl-framework";
import { VirtualListController } from "fl-framework";
import type {
    IRuntimeProfilerHostAdapter,
    RuntimeProfilerEnvironmentInfo,
    RuntimeProfilerMemorySamplerContext,
    RuntimeProfilerRenderStats
} from "fl-framework/profiler";

type RuntimeMemorySnapshot = diagnostics.RuntimeMemorySnapshot;
import type {
    GodotTemplateRuntimeNode,
    GodotTemplateRuntimeRoots
} from "../app/host/godot-template-host.js";

type GodotNodeLike = {
    name: string | { toString(): string };
    visible?: boolean;
    z_index?: number;
    text?: string;
    layout_mode?: number;
    disabled?: boolean;
    mouse_filter?: number;
    scroll_vertical?: number;
    custom_minimum_size?: unknown;
    offset_left?: number;
    offset_top?: number;
    offset_right?: number;
    offset_bottom?: number;
    clip_text?: boolean;
    autowrap_mode?: number;
    add_theme_font_size_override?(name: string, value: number): void;
    add_theme_color_override?(name: string, value: unknown): void;
    pressed?: {
        connect?(callback: () => void): void;
        disconnect?(callback: () => void): void;
        is_connected?(callback: () => void): boolean;
    };
    item_selected?: {
        connect?(callback: (index: number) => void): void;
        is_connected?(callback: (index: number) => void): boolean;
    };
    gui_input?: {
        connect?(callback: (event: unknown) => void): void;
        is_connected?(callback: (event: unknown) => void): boolean;
    };
    connect?(signalName: string, callback: (...args: unknown[]) => void): void;
    add_child?(child: GodotNodeLike): void;
    remove_child?(child: GodotNodeLike): void;
    get_parent?(): GodotNodeLike | null;
    get_child_count?(): number;
    get_child?(index: number): GodotNodeLike;
    find_child?(pattern: string, recursive?: boolean, owned?: boolean): GodotNodeLike | null;
    get_global_rect?(): GodotRectLike;
    clear?(): void;
    add_item?(text: string, icon?: unknown, selectable?: boolean): void;
    select?(index: number, single?: boolean): void;
    deselect_all?(): void;
    get_item_at_position?(position: GodotPointLike, exact?: boolean): number;
    get_v_scroll_bar?(): GodotScrollBarLike | null;
    queue_free?(): void;
};

type GodotScrollBarLike = GodotNodeLike & {
    value?: number;
    get_value?: () => unknown;
    set_value_no_signal?: (value: number) => void;
    value_changed?: {
        connect?(callback: (value: number) => void): void;
        is_connected?(callback: (value: number) => void): boolean;
    };
    scrolling?: {
        connect?(callback: () => void): void;
        is_connected?(callback: () => void): boolean;
    };
};

type GodotPointLike = {
    x?: number;
    y?: number;
};

type GodotRectLike = {
    position?: GodotPointLike;
    size?: GodotPointLike;
    has_point?(point: GodotPointLike): boolean;
};

type GodotResourceLike = {
    instantiate?(): GodotNodeLike;
};

type GodotResourceLoadResult = {
    resource: GodotResourceLike;
    path: string;
};

type GodotConstructor<T> = new (...args: any[]) => T;

type NativeScrollListState = {
    rows: GodotNodeLike[];
    lastItemsKey: string;
    guiInputBinding?: (event: unknown) => void;
    dragStartY?: number;
    dragStartScroll?: number;
    dragging?: boolean;
};

type NativeScrollDragState = {
    node: GodotNodeLike;
    startY: number;
    lastY: number;
    startScroll: number;
    dragging: boolean;
};

const GODOT_RESOURCE_ROOT = "res://";
const GODOT_MOUSE_BUTTON_LEFT = 1;
const GODOT_MOUSE_BUTTON_MASK_LEFT = 1;
const GODOT_MOUSE_BUTTON_WHEEL_UP = 4;
const GODOT_MOUSE_BUTTON_WHEEL_DOWN = 5;
const GODOT_MOUSE_FILTER_STOP = 0;
const GODOT_MOUSE_FILTER_IGNORE = 2;
const ITEM_LIST_FALLBACK_ROW_HEIGHT = 22;
const VIRTUAL_LIST_SCROLL_STEP = 54;
const VIRTUAL_LIST_SCROLLBAR_HIT_WIDTH = 24;
const VIRTUAL_LIST_SCROLLBAR_MIN_THUMB_HEIGHT = 28;
const runtimeHandles = new Set<GodotRuntimeNodeHandle>();
const pressBindings = new Map<GodotNodeLike, Set<() => void>>();
const itemListBindings = new Map<GodotNodeLike, {
    callback?: (index: number) => void;
    itemCount: number;
    selectedIndex: number;
}>();
const virtualListStates = new Map<GodotNodeLike, {
    controller: VirtualListController<string>;
    rows: GodotNodeLike[];
    content: GodotNodeLike | null;
    items: readonly string[];
    itemHeight: number;
    viewportHeight: number;
    scrollOffset: number;
    totalSize: number;
    scrollValueBinding?: (value: number) => void;
    scrollDraggingBinding?: () => void;
    scrollGuiInputBinding?: (event: unknown) => void;
}>();
const nativeScrollListStates = new Map<GodotNodeLike, NativeScrollListState>();
let virtualListDragState: {
    node: GodotNodeLike;
    pointerOffsetY: number;
} | null = null;
let nativeScrollDragState: NativeScrollDragState | null = null;

export class GodotRuntimeNodeHandle implements GodotTemplateRuntimeNode {
    public readonly metadata: Record<string, unknown> = {};
    private _label: GodotNodeLike | null = null;

    constructor(
        public readonly node: GodotNodeLike,
        private readonly _ownsNode = true
    ) {
        if (this._ownsNode) {
            runtimeHandles.add(this);
        }
    }

    get name(): string {
        return nodeName(this.node);
    }

    setVisible(visible: boolean): void {
        this.node.visible = visible;
    }

    reparent(parent: Object | null): void {
        const newParent = unwrapGodotNode(parent);
        const currentParent = this.node.get_parent?.();
        if (currentParent && currentParent !== newParent) {
            currentParent.remove_child?.(this.node);
        }

        if (newParent && currentParent !== newParent) {
            newParent.add_child?.(this.node);
        }
    }

    setDepth(depth: number): void {
        this.node.z_index = depth;
    }

    setText(text: string): void {
        const label = this.ensureLabel();
        label.text = text;
        this.metadata.text = text;
    }

    setTextByName(nodeName: string, text: string): boolean {
        const node = findChildByName(this.node, nodeName);
        if (!node) {
            return false;
        }

        node.text = text;
        return true;
    }

    setVisibleByName(nodeName: string, visible: boolean): boolean {
        const node = findChildByName(this.node, nodeName);
        if (!node) {
            return false;
        }

        node.visible = visible;
        return true;
    }

    bindPressByName(nodeName: string, callback: () => void): boolean {
        const node = findChildByName(this.node, nodeName);
        if (!node) {
            return false;
        }

        registerPressBinding(node, callback);
        if (connectGodotButton(node, callback)) {
            return true;
        }

        return true;
    }

    setItemListByName(nodeName: string, items: readonly string[], selectedIndex: number): boolean {
        const node = findChildByName(this.node, nodeName);
        if (!node?.clear || !node.add_item) {
            return false;
        }

        node.clear();
        for (const item of items) {
            node.add_item(item, undefined, true);
        }

        if (items.length > 0 && node.select) {
            node.deselect_all?.();
            node.select(Math.min(Math.max(selectedIndex, 0), items.length - 1), true);
        }
        const binding = getItemListBinding(node);
        binding.itemCount = items.length;
        binding.selectedIndex = Math.min(Math.max(selectedIndex, 0), Math.max(0, items.length - 1));
        return true;
    }

    bindItemSelectedByName(nodeName: string, callback: (index: number) => void): boolean {
        const node = findChildByName(this.node, nodeName);
        if (!node) {
            return false;
        }

        getItemListBinding(node).callback = callback;
        const signal = node.item_selected;
        if (signal?.connect) {
            try {
                if (signal.is_connected?.(callback)) {
                    return true;
                }
                signal.connect(callback);
                return true;
            } catch {
                // GodotJS 版本之间 Signal 暴露方式不完全一致，下面回退到 Node.connect。
            }
        }

        if (node.connect) {
            try {
                (node.connect as unknown as (signalName: string, callback: (index: number) => void) => void)("item_selected", callback);
                return true;
            } catch {
                return true;
            }
        }

        return true;
    }

    setVirtualListByName(nodeName: string, items: readonly string[], options?: { itemHeight?: number; viewportHeight?: number }): boolean {
        const viewport = findChildByName(this.node, nodeName);
        if (!viewport) {
            return false;
        }

        const content = findChildByName(viewport, "VirtualListContent") ?? viewport.get_child?.(0);
        if (!content?.add_child) {
            return false;
        }

        if (renderNativeScrollList(viewport, content, items, options?.itemHeight ?? 18)) {
            return true;
        }

        const itemHeight = Math.max(12, options?.itemHeight ?? 18);
        const viewportHeight = Math.max(1, options?.viewportHeight ?? readNodeHeight(viewport) ?? 160);
        const state = getVirtualListState(viewport);
        const nativeScrollOffset = readVirtualListScrollOffset(viewport, state.scrollOffset);
        state.content = content;
        state.items = items;
        state.itemHeight = itemHeight;
        state.viewportHeight = viewportHeight;
        state.scrollOffset = Math.max(0, nativeScrollOffset);
        bindVirtualListNativeScroll(viewport, state);
        renderVirtualListState(viewport, state);

        return true;
    }

    addChild(child: GodotTemplateRuntimeNode): void {
        const node = unwrapGodotNode(child);
        if (node) {
            this.node.add_child?.(node);
        }
    }

    removeChild(child: GodotTemplateRuntimeNode): void {
        const node = unwrapGodotNode(child);
        if (node) {
            this.node.remove_child?.(node);
        }
    }

    dispose(): void {
        if (this._ownsNode) {
            const parent = this.node.get_parent?.();
            parent?.remove_child?.(this.node);
            unregisterPressBindings(this.node);
            this.node.queue_free?.();
            runtimeHandles.delete(this);
        }
    }

    dumpTree(indent = 0): string[] {
        const prefix = " ".repeat(indent);
        const ownLine = `${prefix}- ${nodeName(this.node)} visible=${this.node.visible !== false} depth=${this.node.z_index ?? 0}`;
        const lines = [ownLine];
        const childCount = this.node.get_child_count?.() ?? 0;
        for (let index = 0; index < childCount; index += 1) {
            const child = this.node.get_child?.(index);
            if (!child) {
                continue;
            }
            lines.push(...new GodotRuntimeNodeHandle(child, false).dumpTree(indent + 2));
        }
        return lines;
    }

    private ensureLabel(): GodotNodeLike {
        if (this._label) {
            return this._label;
        }

        const label = findChildByName(this.node, "BodyLabel") ?? createGodotNode("BodyLabel", "Label");
        label.text = "";
        if (!label.get_parent?.()) {
            stretchControl(label);
            this.node.add_child?.(label);
        }
        this._label = label;
        return label;
    }
}

export class GodotRuntimePackedScene {
    constructor(
        public readonly resourceKey: string,
        private readonly _loadResult: GodotResourceLoadResult | null = null
    ) {
    }

    instantiate(): GodotRuntimeNodeHandle {
        const node = this._loadResult?.resource.instantiate?.() ?? createCommercialFallbackNode(this.resourceKey);
        node.name = nodeName(node) || basename(this.resourceKey);
        const handle = new GodotRuntimeNodeHandle(node);
        handle.metadata.resourceKey = this.resourceKey;
        handle.metadata.resourcePath = this._loadResult?.path ?? "fallback";
        return handle;
    }
}

export class GodotRuntimeAssetBridge implements GodotAssetBridge {
    private readonly _loadedKeys: string[] = [];

    async loadAsset<T>(address: GodotResolvedAssetAddress, assetType: new (...args: any[]) => T): Promise<T> {
        this._loadedKeys.push(address.resourceKey);
        const loaded = tryLoadGodotResource(address);
        if (loaded) {
            return loaded.resource as T;
        }

        return {
            resourceKey: address.resourceKey,
            assetType: assetType?.name ?? "Object"
        } as unknown as T;
    }

    async loadPrefab(address: GodotResolvedAssetAddress): Promise<Object> {
        this._loadedKeys.push(address.resourceKey);
        return new GodotRuntimePackedScene(address.resourceKey, tryLoadGodotResource(address));
    }

    async loadBundle<T>(address: GodotResolvedAssetAddress): Promise<T> {
        this._loadedKeys.push(address.resourceKey);
        return {
            resourceKey: address.resourceKey,
            loaded: true
        } as unknown as T;
    }

    async loadRemote<T>(url: string, ext?: Object): Promise<T> {
        this._loadedKeys.push(url);
        return {
            url,
            ext,
            loaded: true
        } as unknown as T;
    }

    dumpLoadedKeys(): readonly string[] {
        return [...this._loadedKeys];
    }
}

export class GodotRuntimeProfilerHostAdapter implements IRuntimeProfilerHostAdapter {
    constructor(private readonly _roots: GodotTemplateRuntimeRoots) {
    }

    captureEnvironmentInfo(): RuntimeProfilerEnvironmentInfo {
        const version = this.readVersionString();
        return {
            appVersion: version,
            buildType: "development",
            engine: "godot",
            engineVersion: version,
            gfxAPI: this.safeString(() => RenderingServer.get_video_adapter_api_version()),
            language: this.safeString(() => OS.get_locale()),
            os: this.safeString(() => OS.get_name()),
            platform: this.safeString(() => OS.get_distribution_name()),
            renderer: this.safeString(() => RenderingServer.get_video_adapter_name()),
            runtime: "GodotJS",
            vendor: this.safeString(() => RenderingServer.get_video_adapter_vendor()),
            metadata: {
                deviceModel: this.safeString(() => OS.get_model_name()) ?? null,
                rootNodeCount: this.countRuntimeNodes()
            },
            notes: [
                "GodotJS host adapter samples Godot Performance, OS and RenderingServer counters."
            ]
        };
    }

    captureRenderStats(): RuntimeProfilerRenderStats {
        const drawCalls = this.monitor(Performance.Monitor.RENDER_TOTAL_DRAW_CALLS_IN_FRAME);
        const primitives = this.monitor(Performance.Monitor.RENDER_TOTAL_PRIMITIVES_IN_FRAME);
        const objectCount = this.monitor(Performance.Monitor.RENDER_TOTAL_OBJECTS_IN_FRAME);
        const textureBytes = this.monitor(Performance.Monitor.RENDER_TEXTURE_MEM_USED);
        const bufferBytes = this.monitor(Performance.Monitor.RENDER_BUFFER_MEM_USED);
        const counters = [
            this.counter("godot.fps", "Godot FPS", this.monitor(Performance.Monitor.TIME_FPS)),
            this.counter("godot.process", "Process", this.monitorSecondsAsMs(Performance.Monitor.TIME_PROCESS), "ms"),
            this.counter("godot.physics", "Physics", this.monitorSecondsAsMs(Performance.Monitor.TIME_PHYSICS_PROCESS), "ms"),
            this.counter("godot.render.objects", "Render Objects", objectCount),
            this.counter("godot.render.drawCalls", "Draw Calls", drawCalls),
            this.counter("godot.render.primitives", "Primitives", primitives),
            this.counter("godot.render.textureBytes", "Texture Memory", textureBytes, "bytes"),
            this.counter("godot.render.bufferBytes", "Buffer Memory", bufferBytes, "bytes")
        ].filter((counter): counter is Exclude<typeof counter, null> => counter !== null);

        return {
            bufferMemoryBytes: bufferBytes,
            counters,
            drawCalls,
            nodeCount: this.monitor(Performance.Monitor.OBJECT_NODE_COUNT) ?? this.countRuntimeNodes(),
            renderer: this.safeString(() => RenderingServer.get_video_adapter_name()),
            source: "godot-performance",
            supported: true,
            textureMemoryBytes: textureBytes,
            triangles: primitives,
            vendor: this.safeString(() => RenderingServer.get_video_adapter_vendor()),
            vertices: typeof primitives === "number" ? primitives * 3 : undefined,
            gfxAPI: this.safeString(() => RenderingServer.get_video_adapter_api_version()),
            notes: [
                "Godot RENDER_TOTAL_PRIMITIVES_IN_FRAME is mapped to triangles; vertices are estimated as primitives * 3."
            ]
        };
    }

    captureMemoryStats(context: RuntimeProfilerMemorySamplerContext): RuntimeMemorySnapshot {
        const staticBytes = this.monitor(Performance.Monitor.MEMORY_STATIC) ?? this.safeNumber(() => OS.get_static_memory_usage());
        const staticMaxBytes = this.monitor(Performance.Monitor.MEMORY_STATIC_MAX) ?? this.safeNumber(() => OS.get_static_memory_peak_usage());
        const gpuBytes = this.monitor(Performance.Monitor.RENDER_VIDEO_MEM_USED)
            ?? this.sum(context.render.textureMemoryBytes, context.render.bufferMemoryBytes);
        const textureBytes = this.monitor(Performance.Monitor.RENDER_TEXTURE_MEM_USED) ?? context.render.textureMemoryBytes;
        const bufferBytes = this.monitor(Performance.Monitor.RENDER_BUFFER_MEM_USED) ?? context.render.bufferMemoryBytes;
        const info = this.safeRecord(() => OS.get_memory_info());
        const totalMemoryBytes = this.readDictNumber(info, ["physical", "total", "mem_total"]);
        const freeMemoryBytes = this.readDictNumber(info, ["free", "available", "mem_free"]);
        const usedMemoryBytes = staticBytes ?? context.baseMemory.usedMemoryBytes ?? context.baseMemory.heapUsed;

        return {
            ...context.baseMemory,
            bufferMemoryBytes: bufferBytes,
            freeMemoryBytes: freeMemoryBytes ?? context.baseMemory.freeMemoryBytes,
            gpuMemoryBytes: gpuBytes,
            managedMemoryBytes: context.baseMemory.usedJSHeapSize ?? context.baseMemory.heapUsed,
            metrics: [
                this.memoryMetric("godot.static", "Godot Static", staticBytes),
                this.memoryMetric("godot.staticPeak", "Godot Static Peak", staticMaxBytes),
                this.memoryMetric("godot.gpu", "Godot GPU", gpuBytes),
                this.memoryMetric("godot.texture", "Texture", textureBytes),
                this.memoryMetric("godot.buffer", "Buffer", bufferBytes),
                this.memoryMetric("godot.nodes", "Nodes", this.monitor(Performance.Monitor.OBJECT_NODE_COUNT), "count"),
                this.memoryMetric("godot.resources", "Resources", this.monitor(Performance.Monitor.OBJECT_RESOURCE_COUNT), "count")
            ].filter((metric): metric is Exclude<typeof metric, null> => metric !== null),
            nativeMemoryBytes: staticBytes ?? context.baseMemory.nativeMemoryBytes,
            notes: [
                "Godot OS memory info may be platform dependent; static memory is unavailable in some release builds."
            ],
            source: "godot-performance",
            supported: true,
            textureMemoryBytes: textureBytes,
            totalMemoryBytes: totalMemoryBytes ?? staticMaxBytes ?? context.baseMemory.totalMemoryBytes,
            usedMemoryBytes
        };
    }

    private monitor(monitor: Performance.Monitor): number | undefined {
        return this.safeNumber(() => Performance.get_monitor(monitor));
    }

    private monitorSecondsAsMs(monitor: Performance.Monitor): number | undefined {
        const seconds = this.monitor(monitor);
        return typeof seconds === "number" ? seconds * 1000 : undefined;
    }

    private counter(name: string, label: string, value: number | undefined, unit?: string) {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            return null;
        }

        return {
            label,
            name,
            source: "godot-performance",
            unit,
            value
        };
    }

    private memoryMetric(name: string, label: string, value: number | undefined, unit = "bytes") {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            return null;
        }

        return {
            label,
            name,
            tags: {
                source: "godot-performance"
            },
            unit,
            value
        };
    }

    private countRuntimeNodes(): number {
        const root = (this._roots.runtimeRoot as { node?: GodotNodeLike }).node;
        return root ? countGodotNodeTree(root) : 0;
    }

    private readVersionString(): string | undefined {
        const version = this.safeRecord(() => Engine.get_version_info());
        if (!version) {
            return undefined;
        }

        const text = this.readDictString(version, ["string"]);
        if (text) {
            return text;
        }

        const major = this.readDictNumber(version, ["major"]);
        const minor = this.readDictNumber(version, ["minor"]);
        const patch = this.readDictNumber(version, ["patch"]);
        if (typeof major === "number" && typeof minor === "number") {
            return [major, minor, patch].filter((value) => typeof value === "number").join(".");
        }
        return undefined;
    }

    private readDictNumber(record: unknown, keys: readonly string[]): number | undefined {
        for (const key of keys) {
            const value = this.readDictValue(record, key);
            if (typeof value === "number" && Number.isFinite(value)) {
                return value;
            }
        }
        return undefined;
    }

    private readDictString(record: unknown, keys: readonly string[]): string | undefined {
        for (const key of keys) {
            const value = this.readDictValue(record, key);
            if (typeof value === "string" && value.length > 0) {
                return value;
            }
        }
        return undefined;
    }

    private readDictValue(record: unknown, key: string): unknown {
        const object = record as { get?: (name: string) => unknown; [name: string]: unknown } | null | undefined;
        if (!object) {
            return undefined;
        }
        return object.get?.(key) ?? object[key];
    }

    private safeRecord(read: () => Record<string, unknown>): Record<string, unknown> | null {
        try {
            return read();
        } catch {
            return null;
        }
    }

    private safeNumber(read: () => number): number | undefined {
        try {
            const value = read();
            return typeof value === "number" && Number.isFinite(value) ? value : undefined;
        } catch {
            return undefined;
        }
    }

    private safeString(read: () => string): string | undefined {
        try {
            const value = read();
            return typeof value === "string" && value.length > 0 ? value : undefined;
        } catch {
            return undefined;
        }
    }

    private sum(...values: readonly (number | undefined)[]): number | undefined {
        let total = 0;
        let hasValue = false;
        for (const value of values) {
            if (typeof value !== "number" || !Number.isFinite(value)) {
                continue;
            }
            total += value;
            hasValue = true;
        }
        return hasValue ? total : undefined;
    }
}

export function createGodotRuntimeRoots(owner: GodotNodeLike): GodotTemplateRuntimeRoots {
    const runtimeRoot = new GodotRuntimeNodeHandle(createLayerNode("FrameworkRuntimeRoot", 0));
    owner.add_child?.(runtimeRoot.node);

    const pageRoot = createRootChild(runtimeRoot, "PageRoot", 0);
    const hudRoot = createRootChild(runtimeRoot, "HUDRoot", 100);
    const popupRoot = createRootChild(runtimeRoot, "PopupRoot", 200);
    const overlayRoot = createRootChild(runtimeRoot, "OverlayRoot", 300);
    const toastRoot = createRootChild(runtimeRoot, "ToastRoot", 400);
    const entityRoot = createRootChild(runtimeRoot, "EntityRoot", -10);

    return {
        runtimeRoot,
        pageRoot,
        hudRoot,
        popupRoot,
        overlayRoot,
        toastRoot,
        entityRoot
    };
}

export function instantiateGodotRuntimeNode(asset: Object): GodotRuntimeNodeHandle {
    if (asset instanceof GodotRuntimePackedScene) {
        return asset.instantiate();
    }

    const maybeScene = asset as GodotResourceLike;
    if (typeof maybeScene.instantiate === "function") {
        return new GodotRuntimeNodeHandle(maybeScene.instantiate());
    }

    return new GodotRuntimeNodeHandle(createCommercialFallbackNode("runtime-node"));
}

export function disposeGodotRuntimeHandles(): void {
    const handles = Array.from(runtimeHandles).reverse();
    runtimeHandles.clear();
    for (const handle of handles) {
        handle.dispose();
    }
    pressBindings.clear();
    itemListBindings.clear();
    virtualListStates.clear();
    nativeScrollListStates.clear();
    virtualListDragState = null;
    nativeScrollDragState = null;
}

export function dispatchGodotRuntimePointerPress(event: unknown): boolean {
    if (dispatchGodotRuntimeNativeScrollDrag(event)) {
        return true;
    }

    if (dispatchGodotRuntimeVirtualListDrag(event)) {
        return true;
    }

    if (dispatchGodotRuntimeScroll(event)) {
        return true;
    }

    const position = readPointerPressPosition(event);
    if (!position) {
        return false;
    }

    for (const [node, callbacks] of Array.from(pressBindings.entries()).reverse()) {
        if (!isNodeHit(node, position)) {
            continue;
        }

        for (const callback of callbacks) {
            callback();
        }
        return true;
    }

    return dispatchGodotRuntimeItemListPress(position);
}

function createRootChild(parent: GodotRuntimeNodeHandle, name: string, depth: number): GodotRuntimeNodeHandle {
    const child = new GodotRuntimeNodeHandle(createLayerNode(name, depth));
    parent.addChild(child);
    return child;
}

function createLayerNode(name: string, depth: number): GodotNodeLike {
    const node = createGodotNode(name, "Control");
    node.z_index = depth;
    stretchControl(node);
    return node;
}

function createCommercialFallbackNode(resourceKey: string): GodotNodeLike {
    const root = createGodotNode(basename(resourceKey), "Control");
    stretchControl(root);

    const label = createGodotNode("BodyLabel", "Label");
    label.text = `${titleFromResourceKey(resourceKey)}\nresource=${resourceKey}`;
    stretchControl(label);
    root.add_child?.(label);
    return root;
}

function createGodotNode(name: string, className: "Node" | "Control" | "Label" | "VBoxContainer"): GodotNodeLike {
    const ctor = resolveGodotConstructor<GodotNodeLike>(className);
    const node = new ctor();
    node.name = name;
    node.visible = true;
    return node;
}

function resolveGodotConstructor<T>(className: string): GodotConstructor<T> {
    const registry: Record<string, GodotConstructor<unknown>> = {
        Node,
        Control,
        Label,
        VBoxContainer
    };
    return (registry[className] ?? Control) as GodotConstructor<T>;
}

function stretchControl(node: GodotNodeLike): void {
    const control = node as Record<string, unknown>;
    control.layout_mode = 1;
    control.anchors_preset = 15;
    control.anchor_left = 0;
    control.anchor_top = 0;
    control.anchor_right = 1;
    control.anchor_bottom = 1;
    control.grow_horizontal = 2;
    control.grow_vertical = 2;
}

function tryLoadGodotResource(address: GodotResolvedAssetAddress | string): GodotResourceLoadResult | null {
    const loader = ResourceLoader as unknown as { exists?(path: string): boolean; load?(path: string): GodotResourceLike | null };
    if (!loader.load) {
        return null;
    }

    for (const candidate of resourceCandidates(address)) {
        try {
            if (loader.exists && !loader.exists(candidate)) {
                continue;
            }
            const resource = loader.load(candidate);
            if (resource) {
                return {
                    resource,
                    path: candidate
                };
            }
        } catch {
            continue;
        }
    }
    return null;
}

function resourceCandidates(address: GodotResolvedAssetAddress | string): string[] {
    const keys = typeof address === "string"
        ? [address]
        : [
            address.resourceKey,
            address.logicalAddress,
            address.assetPath,
            address.sourceAssetName,
            stripDuplicatedPackagePrefix(address)
        ];
    const candidates: string[] = [];
    const seen = new Set<string>();
    for (const key of keys) {
        for (const candidate of createResourcePathCandidates(key)) {
            if (!seen.has(candidate)) {
                seen.add(candidate);
                candidates.push(candidate);
            }
        }
    }

    return candidates;
}

function createResourcePathCandidates(resourceKey: string): string[] {
    if (!resourceKey) {
        return [];
    }

    if (resourceKey.startsWith(GODOT_RESOURCE_ROOT)) {
        return [resourceKey];
    }

    const normalized = resourceKey.replace(/\\/g, "/").replace(/^\/+/, "");
    const withSceneExt = normalized.endsWith(".tscn") ? normalized : `${normalized}.tscn`;
    return [
        `${GODOT_RESOURCE_ROOT}${withSceneExt}`,
        `${GODOT_RESOURCE_ROOT}resources/${withSceneExt}`,
        `${GODOT_RESOURCE_ROOT}scenes/${withSceneExt}`
    ];
}

function stripDuplicatedPackagePrefix(address: GodotResolvedAssetAddress): string {
    const prefix = `${address.packageName}/`;
    return address.assetPath.startsWith(prefix)
        ? address.assetPath.slice(prefix.length)
        : "";
}

function unwrapGodotNode(value: unknown): GodotNodeLike | null {
    if (value instanceof GodotRuntimeNodeHandle) {
        return value.node;
    }
    if (isGodotNodeLike(value)) {
        return value;
    }
    return null;
}

function isGodotNodeLike(value: unknown): value is GodotNodeLike {
    return typeof value === "object"
        && value != null
        && (typeof (value as { name?: unknown }).name === "string"
            || typeof (value as { name?: { toString?: unknown } }).name?.toString === "function");
}

function findChildByName(node: GodotNodeLike, childName: string): GodotNodeLike | null {
    const matched = node.find_child?.(childName, true, false);
    if (matched) {
        return matched;
    }

    const childCount = node.get_child_count?.() ?? 0;
    for (let index = 0; index < childCount; index += 1) {
        const child = node.get_child?.(index);
        if (!child) {
            continue;
        }
        if (nodeName(child) === childName) {
            return child;
        }

        const nested = findChildByName(child, childName);
        if (nested) {
            return nested;
        }
    }
    return null;
}

function countGodotNodeTree(node: GodotNodeLike): number {
    let total = 1;
    const childCount = node.get_child_count?.() ?? 0;
    for (let index = 0; index < childCount; index += 1) {
        const child = node.get_child?.(index);
        if (child) {
            total += countGodotNodeTree(child);
        }
    }
    return total;
}

function connectGodotButton(node: GodotNodeLike, callback: () => void): boolean {
    const pressed = node.pressed;
    if (pressed?.connect) {
        try {
            if (pressed.is_connected?.(callback)) {
                return true;
            }
            pressed.connect(callback);
            return true;
        } catch {
            // GodotJS 版本之间 Signal 暴露方式不完全一致，下面回退到 Node.connect。
        }
    }

    if (node.connect) {
        try {
            node.connect("pressed", callback);
            return true;
        } catch {
            return false;
        }
    }

    return false;
}

function getItemListBinding(node: GodotNodeLike): { callback?: (index: number) => void; itemCount: number; selectedIndex: number } {
    const existing = itemListBindings.get(node);
    if (existing) {
        return existing;
    }

    const binding = {
        itemCount: 0,
        selectedIndex: 0
    };
    itemListBindings.set(node, binding);
    return binding;
}

function getVirtualListState(node: GodotNodeLike): {
    controller: VirtualListController<string>;
    rows: GodotNodeLike[];
    content: GodotNodeLike | null;
    items: readonly string[];
    itemHeight: number;
    viewportHeight: number;
    scrollOffset: number;
    totalSize: number;
    scrollValueBinding?: (value: number) => void;
    scrollDraggingBinding?: () => void;
    scrollGuiInputBinding?: (event: unknown) => void;
} {
    const existing = virtualListStates.get(node);
    if (existing) {
        return existing;
    }

    const state = {
        controller: new VirtualListController<string>(),
        rows: [],
        content: null,
        items: [],
        itemHeight: 18,
        viewportHeight: 160,
        scrollOffset: 0,
        totalSize: 0,
        scrollValueBinding: undefined,
        scrollDraggingBinding: undefined,
        scrollGuiInputBinding: undefined
    };
    virtualListStates.set(node, state);
    return state;
}

function renderNativeScrollList(viewport: GodotNodeLike, content: GodotNodeLike, items: readonly string[], itemHeight: number): boolean {
    viewport.mouse_filter = GODOT_MOUSE_FILTER_STOP;
    const scrollBar = viewport.get_v_scroll_bar?.();
    if (scrollBar) {
        scrollBar.mouse_filter = GODOT_MOUSE_FILTER_STOP;
        scrollBar.custom_minimum_size = new Vector2(24, 0);
    }

    const itemsKey = items.join("\n");
    let state = nativeScrollListStates.get(viewport);
    if (!state) {
        state = {
            rows: [],
            lastItemsKey: "",
            guiInputBinding: undefined,
            dragStartY: undefined,
            dragStartScroll: undefined,
            dragging: false
        };
        nativeScrollListStates.set(viewport, state);
    }
    bindNativeScrollListInput(viewport, state);

    if (state.lastItemsKey === itemsKey && state.rows.length === items.length) {
        return true;
    }

    state.lastItemsKey = itemsKey;
    content.mouse_filter = GODOT_MOUSE_FILTER_IGNORE;
    content.custom_minimum_size = new Vector2(1, Math.max(readNodeHeight(viewport) ?? 160, items.length * itemHeight));
    const rowWidth = Math.max(200, (readNodeWidth(viewport) ?? 780) - 28);
    while (state.rows.length < items.length) {
        const row = createGodotNode(`NativeScrollRow${state.rows.length}`, "Label");
        row.mouse_filter = GODOT_MOUSE_FILTER_IGNORE;
        row.clip_text = true;
        row.autowrap_mode = 0;
        row.add_theme_font_size_override?.("font_size", 12);
        content.add_child?.(row);
        state.rows.push(row);
    }

    for (let index = 0; index < state.rows.length; index += 1) {
        const row = state.rows[index];
        const text = items[index];
        row.visible = typeof text === "string";
        if (typeof text !== "string") {
            continue;
        }

        row.layout_mode = 0;
        row.name = `NativeScrollRow${index}`;
        row.text = text;
        row.offset_left = 8;
        row.offset_top = index * itemHeight;
        row.offset_right = rowWidth;
        row.offset_bottom = (index + 1) * itemHeight;
        row.custom_minimum_size = new Vector2(rowWidth, itemHeight);
    }

    return true;
}

function bindNativeScrollListInput(
    viewport: GodotNodeLike,
    state: NativeScrollListState
): void {
    if (state.guiInputBinding) {
        return;
    }

    const applyWheel = (direction: number): void => {
        const current = readFiniteNumber(viewport.scroll_vertical) ?? 0;
        viewport.scroll_vertical = Math.max(0, current + direction * VIRTUAL_LIST_SCROLL_STEP);
    };

    state.guiInputBinding = (event: unknown): void => {
        const scroll = readPointerScroll(event);
        if (scroll && isNodeHit(viewport, scroll.position)) {
            applyWheel(scroll.direction);
            return;
        }

        const record = event as {
            pressed?: unknown;
            button_index?: unknown;
            button_mask?: unknown;
            position?: unknown;
            global_position?: unknown;
            get_position?: () => unknown;
            get_global_position?: () => unknown;
            is_pressed?: () => unknown;
            get_button_index?: () => unknown;
            get_button_mask?: () => unknown;
        } | null | undefined;
        if (!record) {
            return;
        }

        const position = readPointerPosition(record);
        if (!position || !isNodeHit(viewport, position)) {
            if (readPressed(record) === false) {
                state.dragging = false;
            }
            return;
        }

        const pressed = readPressed(record);
        const buttonIndex = readButtonIndex(record);
        const buttonMask = readButtonMask(record);
        if (buttonIndex === GODOT_MOUSE_BUTTON_LEFT) {
            if (pressed === true && !isPointerOverNativeScrollbar(viewport, position)) {
                state.dragStartY = position.y;
                state.dragStartScroll = readFiniteNumber(viewport.scroll_vertical) ?? 0;
                state.dragging = false;
                return;
            }
            if (pressed === false) {
                state.dragging = false;
                return;
            }
        }

        const leftHeld = typeof buttonMask === "number" && (buttonMask & GODOT_MOUSE_BUTTON_MASK_LEFT) !== 0;
        if (!leftHeld || typeof state.dragStartY !== "number" || typeof state.dragStartScroll !== "number") {
            return;
        }

        if (typeof position.y !== "number") {
            return;
        }

        const deltaY = position.y - state.dragStartY;
        if (!state.dragging && Math.abs(deltaY) >= 4) {
            state.dragging = true;
        }
        if (!state.dragging) {
            return;
        }

        viewport.scroll_vertical = Math.max(0, state.dragStartScroll - deltaY);
    };

    try {
        if (viewport.gui_input?.connect && !viewport.gui_input.is_connected?.(state.guiInputBinding)) {
            viewport.gui_input.connect(state.guiInputBinding);
            return;
        }
        if (viewport.connect) {
            viewport.connect("gui_input", state.guiInputBinding as (...args: unknown[]) => void);
        }
    } catch {
        // Best effort: if signal binding is unavailable in the current GodotJS build,
        // the global _input fallback still remains.
    }
}

function bindVirtualListNativeScroll(
    viewport: GodotNodeLike,
    state: {
        controller: VirtualListController<string>;
        rows: GodotNodeLike[];
        content: GodotNodeLike | null;
        items: readonly string[];
        itemHeight: number;
        viewportHeight: number;
        scrollOffset: number;
        totalSize: number;
        scrollValueBinding?: (value: number) => void;
        scrollDraggingBinding?: () => void;
        scrollGuiInputBinding?: (event: unknown) => void;
    }
): void {
    if (state.scrollValueBinding || state.scrollDraggingBinding || state.scrollGuiInputBinding) {
        return;
    }

    const scrollBar = viewport.get_v_scroll_bar?.();
    if (!scrollBar?.value_changed?.connect && !scrollBar?.scrolling?.connect) {
        return;
    }

    const syncFromNative = (value?: number): void => {
        const maxScrollOffset = Math.max(0, state.totalSize - state.viewportHeight);
        state.scrollOffset = clamp(readVirtualListScrollOffset(viewport, state.scrollOffset, value), 0, maxScrollOffset);
        renderVirtualListState(viewport, state);
    };

    try {
        state.scrollValueBinding = (value: number): void => syncFromNative(value);
        state.scrollDraggingBinding = (): void => syncFromNative();
        state.scrollGuiInputBinding = (): void => syncFromNative(readFiniteNumber(scrollBar.value) ?? readFiniteNumber(scrollBar.get_value?.()));
        if (scrollBar.value_changed?.connect && !scrollBar.value_changed.is_connected?.(state.scrollValueBinding)) {
            scrollBar.value_changed.connect(state.scrollValueBinding);
        } else if (scrollBar.connect) {
            scrollBar.connect("value_changed", state.scrollValueBinding as (...args: unknown[]) => void);
        }
        if (scrollBar.scrolling?.connect && !scrollBar.scrolling.is_connected?.(state.scrollDraggingBinding)) {
            scrollBar.scrolling.connect(state.scrollDraggingBinding);
        } else if (scrollBar.connect) {
            scrollBar.connect("scrolling", state.scrollDraggingBinding);
        }
        if (scrollBar.gui_input?.connect && !scrollBar.gui_input.is_connected?.(state.scrollGuiInputBinding)) {
            scrollBar.gui_input.connect(state.scrollGuiInputBinding);
        } else if (scrollBar.connect) {
            scrollBar.connect("gui_input", state.scrollGuiInputBinding as (...args: unknown[]) => void);
        }
    } catch {
        state.scrollValueBinding = (value: number): void => syncFromNative(value);
        state.scrollDraggingBinding = (): void => syncFromNative();
        state.scrollGuiInputBinding = (): void => syncFromNative(readFiniteNumber(scrollBar.value) ?? readFiniteNumber(scrollBar.get_value?.()));
    }
}

function readVirtualListScrollOffset(viewport: GodotNodeLike, fallback: number, scrollbarSignalValue?: unknown): number {
    const signalValue = readFiniteNumber(scrollbarSignalValue);
    if (typeof signalValue === "number") {
        return signalValue;
    }

    const viewportValue = readFiniteNumber(viewport.scroll_vertical);
    if (typeof viewportValue === "number") {
        return viewportValue;
    }

    return fallback;
}

function writeVirtualListScrollOffset(viewport: GodotNodeLike, value: number): void {
    viewport.scroll_vertical = value;
}

function renderVirtualListState(
    viewport: GodotNodeLike,
    state: {
        controller: VirtualListController<string>;
        rows: GodotNodeLike[];
        content: GodotNodeLike | null;
        items: readonly string[];
        itemHeight: number;
        viewportHeight: number;
        scrollOffset: number;
        totalSize: number;
    }
): void {
    if (!state.content) {
        return;
    }

    state.controller.setDataSource({
        items: state.items,
        getKey: (_, index) => index
    });
    const maxScrollOffset = Math.max(0, state.items.length * state.itemHeight - state.viewportHeight);
    state.scrollOffset = clamp(state.scrollOffset, 0, maxScrollOffset);
    writeVirtualListScrollOffset(viewport, state.scrollOffset);

    const frame = state.controller.render({
        itemSize: state.itemHeight,
        overscan: 2,
        scrollOffset: state.scrollOffset,
        viewportSize: state.viewportHeight
    });
    state.totalSize = frame.range.totalSize;

    state.content.mouse_filter = GODOT_MOUSE_FILTER_IGNORE;
    state.content.custom_minimum_size = new Vector2(1, Math.max(state.viewportHeight, frame.range.totalSize));
    ensureVirtualRows(state.content, state.rows, frame.items.length);
    const rowWidth = Math.max(200, (readNodeWidth(viewport) ?? 780) - 18);
    for (let poolIndex = 0; poolIndex < state.rows.length; poolIndex += 1) {
        const row = state.rows[poolIndex];
        const item = frame.items[poolIndex];
        if (!item) {
            row.visible = false;
            continue;
        }

        row.visible = true;
        row.layout_mode = 0;
        row.mouse_filter = GODOT_MOUSE_FILTER_IGNORE;
        row.name = `VirtualRow${item.index}`;
        row.text = item.item;
        row.offset_left = 8;
        row.offset_top = item.offset;
        row.offset_right = rowWidth;
        row.offset_bottom = item.offset + state.itemHeight;
        row.clip_text = true;
        row.autowrap_mode = 0;
    }
}

function ensureVirtualRows(content: GodotNodeLike, rows: GodotNodeLike[], count: number): void {
    while (rows.length < count) {
        const row = createGodotNode(`VirtualRow${rows.length}`, "Label");
        row.layout_mode = 0;
        row.offset_left = 8;
        row.offset_right = 780;
        row.clip_text = true;
        row.autowrap_mode = 0;
        row.add_theme_font_size_override?.("font_size", 12);
        content.add_child?.(row);
        rows.push(row);
    }
}

function readNodeHeight(node: GodotNodeLike): number | undefined {
    const rect = node.get_global_rect?.();
    const height = rect?.size?.y;
    if (typeof height === "number" && Number.isFinite(height) && height > 0) {
        return height;
    }

    if (typeof node.offset_top === "number" && typeof node.offset_bottom === "number") {
        return Math.max(0, node.offset_bottom - node.offset_top);
    }
    return undefined;
}

function readFiniteNumber(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function readNodeWidth(node: GodotNodeLike): number | undefined {
    const rect = node.get_global_rect?.();
    const width = rect?.size?.x;
    if (typeof width === "number" && Number.isFinite(width) && width > 0) {
        return width;
    }

    if (typeof node.offset_left === "number" && typeof node.offset_right === "number") {
        return Math.max(0, node.offset_right - node.offset_left);
    }
    return undefined;
}

function registerPressBinding(node: GodotNodeLike, callback: () => void): void {
    const callbacks = pressBindings.get(node) ?? new Set<() => void>();
    callbacks.add(callback);
    pressBindings.set(node, callbacks);
}

function unregisterPressBindings(node: GodotNodeLike): void {
    pressBindings.delete(node);
    itemListBindings.delete(node);
    virtualListStates.delete(node);
    nativeScrollListStates.delete(node);
    if (virtualListDragState?.node === node) {
        virtualListDragState = null;
    }
    if (nativeScrollDragState?.node === node) {
        nativeScrollDragState = null;
    }
    const childCount = node.get_child_count?.() ?? 0;
    for (let index = 0; index < childCount; index += 1) {
        const child = node.get_child?.(index);
        if (child) {
            unregisterPressBindings(child);
        }
    }
}

function dispatchGodotRuntimeItemListPress(position: GodotPointLike): boolean {
    for (const [node, binding] of Array.from(itemListBindings.entries()).reverse()) {
        if (!binding.callback || !isNodeHit(node, position)) {
            continue;
        }

        const index = resolveItemListIndex(node, position, binding.itemCount);
        if (index < 0 || index >= binding.itemCount) {
            continue;
        }

        binding.selectedIndex = index;
        node.deselect_all?.();
        node.select?.(index, true);
        binding.callback(index);
        return true;
    }
    return false;
}

function dispatchGodotRuntimeNativeScrollDrag(event: unknown): boolean {
    const record = event as {
        pressed?: unknown;
        button_index?: unknown;
        button_mask?: unknown;
        position?: unknown;
        global_position?: unknown;
        get_position?: () => unknown;
        get_global_position?: () => unknown;
        is_pressed?: () => unknown;
        get_button_index?: () => unknown;
        get_button_mask?: () => unknown;
    } | null | undefined;
    if (!record) {
        return false;
    }

    const position = readPointerPosition(record);
    if (!position || typeof position.y !== "number") {
        return false;
    }

    const pressed = readPressed(record);
    const buttonIndex = readButtonIndex(record);
    const buttonMask = readButtonMask(record);
    if (nativeScrollDragState) {
        const isLeftRelease = buttonIndex === GODOT_MOUSE_BUTTON_LEFT && pressed === false;
        const buttonStillHeld = typeof buttonMask !== "number" || (buttonMask & GODOT_MOUSE_BUTTON_MASK_LEFT) !== 0;
        if (isLeftRelease || !buttonStillHeld) {
            const handled = nativeScrollDragState.dragging;
            nativeScrollDragState = null;
            return handled;
        }

        const deltaFromStart = position.y - nativeScrollDragState.startY;
        if (!nativeScrollDragState.dragging && Math.abs(deltaFromStart) >= 4) {
            nativeScrollDragState.dragging = true;
        }
        if (!nativeScrollDragState.dragging) {
            return false;
        }

        const nextScroll = nativeScrollDragState.startScroll - deltaFromStart;
        nativeScrollDragState.node.scroll_vertical = Math.max(0, nextScroll);
        nativeScrollDragState.lastY = position.y;
        return true;
    }

    if (pressed !== true || (typeof buttonIndex === "number" && buttonIndex !== GODOT_MOUSE_BUTTON_LEFT)) {
        return false;
    }

    for (const node of Array.from(nativeScrollListStates.keys()).reverse()) {
        if (!isNodeHit(node, position) || isPointerOverNativeScrollbar(node, position)) {
            continue;
        }

        nativeScrollDragState = {
            dragging: false,
            lastY: position.y,
            node,
            startScroll: readFiniteNumber(node.scroll_vertical) ?? 0,
            startY: position.y
        };
        return false;
    }

    return false;
}

function dispatchGodotRuntimeVirtualListDrag(event: unknown): boolean {
    const record = event as {
        pressed?: unknown;
        button_index?: unknown;
        button_mask?: unknown;
        position?: unknown;
        global_position?: unknown;
        get_position?: () => unknown;
        get_global_position?: () => unknown;
        is_pressed?: () => unknown;
        get_button_index?: () => unknown;
        get_button_mask?: () => unknown;
    } | null | undefined;
    if (!record) {
        return false;
    }

    const position = readPointerPosition(record);
    if (!position) {
        return false;
    }

    const pressed = readPressed(record);
    const buttonIndex = readButtonIndex(record);
    const buttonMask = readButtonMask(record);
    if (virtualListDragState) {
        const state = virtualListStates.get(virtualListDragState.node);
        const isLeftRelease = buttonIndex === GODOT_MOUSE_BUTTON_LEFT && pressed === false;
        if (!state || isLeftRelease) {
            virtualListDragState = null;
            return true;
        }

        const buttonStillHeld = typeof buttonMask !== "number" || (buttonMask & GODOT_MOUSE_BUTTON_MASK_LEFT) !== 0;
        if (!buttonStillHeld) {
            virtualListDragState = null;
            return true;
        }

        applyVirtualListScrollbarDrag(virtualListDragState.node, state, position, virtualListDragState.pointerOffsetY);
        return true;
    }

    if (pressed !== true || (typeof buttonIndex === "number" && buttonIndex !== GODOT_MOUSE_BUTTON_LEFT)) {
        return false;
    }

    for (const [node, state] of Array.from(virtualListStates.entries()).reverse()) {
        const metrics = calculateVirtualListScrollbarMetrics(node, state);
        if (!metrics || !isPointInsideScrollbarTrack(position, metrics)) {
            continue;
        }

        const pointerOffsetY = position.y! >= metrics.thumbTop && position.y! <= metrics.thumbTop + metrics.thumbHeight
            ? position.y! - metrics.thumbTop
            : metrics.thumbHeight / 2;
        virtualListDragState = {
            node,
            pointerOffsetY
        };
        applyVirtualListScrollbarDrag(node, state, position, pointerOffsetY);
        return true;
    }

    return false;
}

function dispatchGodotRuntimeScroll(event: unknown): boolean {
    const scroll = readPointerScroll(event);
    if (!scroll) {
        return false;
    }

    for (const node of Array.from(nativeScrollListStates.keys()).reverse()) {
        if (!isNodeHit(node, scroll.position)) {
            continue;
        }

        const current = readFiniteNumber(node.scroll_vertical) ?? 0;
        node.scroll_vertical = Math.max(0, current + scroll.direction * VIRTUAL_LIST_SCROLL_STEP);
        return true;
    }

    for (const [node, state] of Array.from(virtualListStates.entries()).reverse()) {
        if (!isNodeHit(node, scroll.position)) {
            continue;
        }

        const maxScrollOffset = Math.max(0, state.totalSize - state.viewportHeight);
        state.scrollOffset = clamp(state.scrollOffset + scroll.direction * VIRTUAL_LIST_SCROLL_STEP, 0, maxScrollOffset);
        renderVirtualListState(node, state);
        return true;
    }
    return false;
}

function calculateVirtualListScrollbarMetrics(node: GodotNodeLike, state: {
    viewportHeight: number;
    scrollOffset: number;
    totalSize: number;
}): {
    trackLeft: number;
    trackRight: number;
    trackTop: number;
    trackHeight: number;
    thumbTop: number;
    thumbHeight: number;
    maxScrollOffset: number;
    maxThumbOffset: number;
} | null {
    const rect = node.get_global_rect?.();
    const left = rect?.position?.x;
    const top = rect?.position?.y;
    const width = rect?.size?.x;
    const height = rect?.size?.y;
    if (typeof left !== "number" || typeof top !== "number" || typeof width !== "number" || typeof height !== "number") {
        return null;
    }

    const maxScrollOffset = Math.max(0, state.totalSize - state.viewportHeight);
    if (maxScrollOffset <= 0 || height <= 0) {
        return null;
    }

    const trackHeight = height;
    const thumbHeight = clamp(
        trackHeight * (state.viewportHeight / Math.max(state.totalSize, state.viewportHeight)),
        VIRTUAL_LIST_SCROLLBAR_MIN_THUMB_HEIGHT,
        trackHeight
    );
    const maxThumbOffset = Math.max(1, trackHeight - thumbHeight);
    const thumbTop = top + (state.scrollOffset / maxScrollOffset) * maxThumbOffset;
    return {
        trackLeft: left + width - VIRTUAL_LIST_SCROLLBAR_HIT_WIDTH,
        trackRight: left + width,
        trackTop: top,
        trackHeight,
        thumbTop,
        thumbHeight,
        maxScrollOffset,
        maxThumbOffset
    };
}

function isPointInsideScrollbarTrack(position: GodotPointLike, metrics: {
    trackLeft: number;
    trackRight: number;
    trackTop: number;
    trackHeight: number;
}): boolean {
    return typeof position.x === "number"
        && typeof position.y === "number"
        && position.x >= metrics.trackLeft
        && position.x <= metrics.trackRight
        && position.y >= metrics.trackTop
        && position.y <= metrics.trackTop + metrics.trackHeight;
}

function isPointerOverNativeScrollbar(node: GodotNodeLike, position: GodotPointLike): boolean {
    const rect = node.get_global_rect?.();
    const left = rect?.position?.x;
    const width = rect?.size?.x;
    const top = rect?.position?.y;
    const height = rect?.size?.y;
    if (typeof left !== "number" || typeof width !== "number" || typeof top !== "number" || typeof height !== "number") {
        return false;
    }

    return typeof position.x === "number"
        && typeof position.y === "number"
        && position.x >= left + width - 32
        && position.x <= left + width
        && position.y >= top
        && position.y <= top + height;
}

function applyVirtualListScrollbarDrag(
    node: GodotNodeLike,
    state: {
        scrollOffset: number;
        totalSize: number;
        viewportHeight: number;
        controller: VirtualListController<string>;
        rows: GodotNodeLike[];
        content: GodotNodeLike | null;
        items: readonly string[];
        itemHeight: number;
    },
    position: GodotPointLike,
    pointerOffsetY: number
): void {
    const metrics = calculateVirtualListScrollbarMetrics(node, state);
    if (!metrics || typeof position.y !== "number") {
        return;
    }

    const thumbOffset = clamp(position.y - metrics.trackTop - pointerOffsetY, 0, metrics.maxThumbOffset);
    state.scrollOffset = clamp((thumbOffset / metrics.maxThumbOffset) * metrics.maxScrollOffset, 0, metrics.maxScrollOffset);
    renderVirtualListState(node, state);
}

function readPointerPressPosition(event: unknown): GodotPointLike | null {
    const record = event as {
        pressed?: unknown;
        button_index?: unknown;
        position?: unknown;
        global_position?: unknown;
        get_position?: () => unknown;
        get_global_position?: () => unknown;
        is_pressed?: () => unknown;
        get_button_index?: () => unknown;
    } | null | undefined;
    if (!record || readPressed(record) !== true) {
        return null;
    }

    const buttonIndex = readButtonIndex(record);
    if (typeof buttonIndex === "number" && buttonIndex !== GODOT_MOUSE_BUTTON_LEFT) {
        return null;
    }

    return readPointerPosition(record);
}

function readPointerScroll(event: unknown): { position: GodotPointLike; direction: number } | null {
    const record = event as {
        pressed?: unknown;
        button_index?: unknown;
        position?: unknown;
        global_position?: unknown;
        get_position?: () => unknown;
        get_global_position?: () => unknown;
        is_pressed?: () => unknown;
        get_button_index?: () => unknown;
    } | null | undefined;
    if (!record || readPressed(record) !== true) {
        return null;
    }

    const buttonIndex = readButtonIndex(record);
    if (buttonIndex !== GODOT_MOUSE_BUTTON_WHEEL_UP && buttonIndex !== GODOT_MOUSE_BUTTON_WHEEL_DOWN) {
        return null;
    }

    const position = readPointerPosition(record);
    if (!position) {
        return null;
    }

    return {
        position,
        direction: buttonIndex === GODOT_MOUSE_BUTTON_WHEEL_DOWN ? 1 : -1
    };
}

function readPointerPosition(record: {
    position?: unknown;
    global_position?: unknown;
    get_position?: () => unknown;
    get_global_position?: () => unknown;
}): GodotPointLike | null {
    return toPoint(record.global_position)
        ?? toPoint(record.get_global_position?.())
        ?? toPoint(record.position)
        ?? toPoint(record.get_position?.());
}

function readPressed(record: { pressed?: unknown; is_pressed?: () => unknown }): boolean | undefined {
    if (typeof record.pressed === "boolean") {
        return record.pressed;
    }
    const pressed = record.is_pressed?.();
    return typeof pressed === "boolean" ? pressed : undefined;
}

function readButtonIndex(record: { button_index?: unknown; get_button_index?: () => unknown }): number | undefined {
    if (typeof record.button_index === "number") {
        return record.button_index;
    }
    const buttonIndex = record.get_button_index?.();
    return typeof buttonIndex === "number" ? buttonIndex : undefined;
}

function readButtonMask(record: { button_mask?: unknown; get_button_mask?: () => unknown }): number | undefined {
    if (typeof record.button_mask === "number") {
        return record.button_mask;
    }
    const buttonMask = record.get_button_mask?.();
    return typeof buttonMask === "number" ? buttonMask : undefined;
}

function resolveItemListIndex(node: GodotNodeLike, position: GodotPointLike, itemCount: number): number {
    const localPosition = toLocalPosition(node, position);
    if (!localPosition) {
        return -1;
    }

    if (node.get_item_at_position) {
        try {
            const index = node.get_item_at_position(localPosition, false);
            if (typeof index === "number" && Number.isFinite(index)) {
                return index;
            }
        } catch {
            // Fallback below covers GodotJS builds that do not expose ItemList helpers.
        }
    }

    return typeof localPosition.y === "number"
        ? Math.floor(localPosition.y / ITEM_LIST_FALLBACK_ROW_HEIGHT)
        : -1;
}

function toLocalPosition(node: GodotNodeLike, position: GodotPointLike): GodotPointLike | null {
    const rect = node.get_global_rect?.();
    const left = rect?.position?.x;
    const top = rect?.position?.y;
    if (typeof left !== "number" || typeof top !== "number" || typeof position.x !== "number" || typeof position.y !== "number") {
        return null;
    }

    return {
        x: position.x - left,
        y: position.y - top
    };
}

function toPoint(value: unknown): GodotPointLike | null {
    const point = value as GodotPointLike | null | undefined;
    if (typeof point?.x === "number" && typeof point.y === "number") {
        return point;
    }
    return null;
}

function isNodeHit(node: GodotNodeLike, position: GodotPointLike): boolean {
    if (node.visible === false) {
        return false;
    }

    const rect = node.get_global_rect?.();
    if (!rect) {
        return false;
    }

    if (rect.has_point?.(position)) {
        return true;
    }

    const left = rect.position?.x;
    const top = rect.position?.y;
    const width = rect.size?.x;
    const height = rect.size?.y;
    if (typeof left !== "number" || typeof top !== "number" || typeof width !== "number" || typeof height !== "number") {
        return false;
    }

    return typeof position.x === "number"
        && typeof position.y === "number"
        && position.x >= left
        && position.x <= left + width
        && position.y >= top
        && position.y <= top + height;
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

function nodeName(node: GodotNodeLike): string {
    return typeof node.name === "string" ? node.name : node.name?.toString?.() ?? "";
}

function basename(path: string): string {
    return path.split(/[\\/]/).pop() || path;
}

function titleFromResourceKey(resourceKey: string): string {
    const name = basename(resourceKey).replace(/\.(tscn|scn|res)$/i, "");
    return name
        .split(/[-_]/g)
        .filter(Boolean)
        .map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
        .join(" ");
}
