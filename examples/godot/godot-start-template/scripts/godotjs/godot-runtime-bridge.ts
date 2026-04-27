import { Control, Label, Node, ResourceLoader } from "godot";
import type { GodotAssetBridge, GodotResolvedAssetAddress } from "fl-framework";
import type {
    GodotTemplateRuntimeNode,
    GodotTemplateRuntimeRoots
} from "../app/host/godot-template-host.js";

type GodotNodeLike = {
    name: string;
    visible?: boolean;
    z_index?: number;
    text?: string;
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
