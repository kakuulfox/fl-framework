import { Control, Engine, Label, Node, OS, Performance, RenderingServer, ResourceLoader } from "godot";
import type {
    GodotAssetBridge,
    GodotResolvedAssetAddress
} from "fl-framework";
import type { RuntimeMemorySnapshot } from "src/diagnostics/runtime-diagnostics-types";
import type {
    IRuntimeProfilerHostAdapter,
    RuntimeProfilerEnvironmentInfo,
    RuntimeProfilerMemorySamplerContext,
    RuntimeProfilerRenderStats
} from "src/diagnostics/runtime-profiler-types";
import type {
    GodotTemplateRuntimeNode,
    GodotTemplateRuntimeRoots
} from "../app/host/godot-template-host.js";

type GodotNodeLike = {
    name: string;
    visible?: boolean;
    z_index?: number;
    text?: string;
    disabled?: boolean;
    pressed?: {
        connect?(callback: () => void): void;
        disconnect?(callback: () => void): void;
        is_connected?(callback: () => void): boolean;
    };
    add_child?(child: GodotNodeLike): void;
    remove_child?(child: GodotNodeLike): void;
    get_parent?(): GodotNodeLike | null;
    get_child_count?(): number;
    get_child?(index: number): GodotNodeLike;
    queue_free?(): void;
};

type GodotResourceLike = {
    instantiate?(): GodotNodeLike;
};

type GodotResourceLoadResult = {
    resource: GodotResourceLike;
    path: string;
};

type GodotConstructor<T> = new (...args: any[]) => T;

const GODOT_RESOURCE_ROOT = "res://";
const runtimeHandles = new Set<GodotRuntimeNodeHandle>();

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
        return this.node.name;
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
        const pressed = node?.pressed;
        if (!pressed?.connect) {
            return false;
        }

        try {
            if (pressed.is_connected?.(callback)) {
                return true;
            }
            pressed.connect(callback);
            return true;
        } catch {
            return false;
        }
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
            this.node.queue_free?.();
            runtimeHandles.delete(this);
        }
    }

    dumpTree(indent = 0): string[] {
        const prefix = " ".repeat(indent);
        const ownLine = `${prefix}- ${this.node.name} visible=${this.node.visible !== false} depth=${this.node.z_index ?? 0}`;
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
        node.name = node.name || basename(this.resourceKey);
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
        } as T;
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
        } as T;
    }

    async loadRemote<T>(url: string, ext?: Object): Promise<T> {
        this._loadedKeys.push(url);
        return {
            url,
            ext,
            loaded: true
        } as T;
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

function createGodotNode(name: string, className: "Node" | "Control" | "Label"): GodotNodeLike {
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
        Label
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
        && typeof (value as { name?: unknown }).name === "string";
}

function findChildByName(node: GodotNodeLike, childName: string): GodotNodeLike | null {
    const childCount = node.get_child_count?.() ?? 0;
    for (let index = 0; index < childCount; index += 1) {
        const child = node.get_child?.(index);
        if (!child) {
            continue;
        }
        if (child.name === childName) {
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
