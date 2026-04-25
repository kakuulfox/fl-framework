import type {
    GodotAssetBridge,
    GodotEntityHandle,
    GodotResolvedAssetAddress,
    GodotUIHandle
} from "fl-framework";

export interface GodotTemplateHostNode {
    readonly name: string;
    addChild?(child: GodotTemplateNodeHandle): void;
    removeChild?(child: GodotTemplateNodeHandle): void;
}

export class GodotTemplateNodeHandle implements GodotUIHandle, GodotEntityHandle, GodotTemplateHostNode {
    public readonly children: GodotTemplateNodeHandle[] = [];
    public parent: GodotTemplateHostNode | null = null;
    public visible = false;
    public depth = 0;
    public text = "";
    public metadata: Record<string, unknown> = {};

    constructor(public readonly name: string) {
    }

    setVisible(visible: boolean): void {
        this.visible = visible;
    }

    reparent(parent: Object | null): void {
        if (this.parent?.removeChild) {
            this.parent.removeChild(this);
        }

        this.parent = isGodotTemplateHostNode(parent) ? parent : null;
        this.parent?.addChild?.(this);
    }

    setDepth(depth: number): void {
        this.depth = depth;
    }

    setText(text: string): void {
        this.text = text;
    }

    addChild(child: GodotTemplateNodeHandle): void {
        if (!this.children.includes(child)) {
            this.children.push(child);
        }
        child.parent = this;
    }

    removeChild(child: GodotTemplateNodeHandle): void {
        const index = this.children.indexOf(child);
        if (index >= 0) {
            this.children.splice(index, 1);
        }
        if (child.parent === this) {
            child.parent = null;
        }
    }

    dumpTree(indent = 0): string[] {
        const prefix = " ".repeat(indent);
        const ownLine = `${prefix}- ${this.name} visible=${this.visible} depth=${this.depth}${this.text ? ` text=${this.text}` : ""}`;
        return [ownLine, ...this.children.flatMap((child) => child.dumpTree(indent + 2))];
    }
}

export interface GodotTemplateRuntimeRoots {
    readonly runtimeRoot: GodotTemplateNodeHandle;
    readonly pageRoot: GodotTemplateNodeHandle;
    readonly hudRoot: GodotTemplateNodeHandle;
    readonly popupRoot: GodotTemplateNodeHandle;
    readonly overlayRoot: GodotTemplateNodeHandle;
    readonly toastRoot: GodotTemplateNodeHandle;
    readonly entityRoot: GodotTemplateNodeHandle;
}

export class GodotTemplatePackedScene {
    constructor(
        public readonly resourceKey: string,
        public readonly kind: "ui" | "entity" | "asset" = "asset"
    ) {
    }

    instantiate(): GodotTemplateNodeHandle {
        const name = this.resourceKey.split("/").pop() || this.resourceKey;
        const handle = new GodotTemplateNodeHandle(name);
        handle.metadata.resourceKey = this.resourceKey;
        handle.metadata.kind = this.kind;
        return handle;
    }
}

export class GodotTemplateAssetBridge implements GodotAssetBridge {
    private readonly _loadedKeys: string[] = [];

    async loadAsset<T>(address: GodotResolvedAssetAddress, assetType: new (...args: any[]) => T): Promise<T> {
        this._loadedKeys.push(address.resourceKey);
        return {
            resourceKey: address.resourceKey,
            assetType: assetType?.name ?? "Object"
        } as T;
    }

    async loadPrefab(address: GodotResolvedAssetAddress): Promise<Object> {
        this._loadedKeys.push(address.resourceKey);
        const kind = address.resourceKey.includes("entity") ? "entity" : "ui";
        return new GodotTemplatePackedScene(address.resourceKey, kind);
    }

    async loadBundle<T>(address: GodotResolvedAssetAddress): Promise<T> {
        this._loadedKeys.push(address.resourceKey);
        return {
            resourceKey: address.resourceKey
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

export function createGodotTemplateRuntimeRoots(): GodotTemplateRuntimeRoots {
    const runtimeRoot = new GodotTemplateNodeHandle("FrameworkRuntimeRoot");
    const pageRoot = new GodotTemplateNodeHandle("PageRoot");
    const hudRoot = new GodotTemplateNodeHandle("HUDRoot");
    const popupRoot = new GodotTemplateNodeHandle("PopupRoot");
    const overlayRoot = new GodotTemplateNodeHandle("OverlayRoot");
    const toastRoot = new GodotTemplateNodeHandle("ToastRoot");
    const entityRoot = new GodotTemplateNodeHandle("EntityRoot");

    runtimeRoot.addChild(pageRoot);
    runtimeRoot.addChild(hudRoot);
    runtimeRoot.addChild(popupRoot);
    runtimeRoot.addChild(overlayRoot);
    runtimeRoot.addChild(toastRoot);
    runtimeRoot.addChild(entityRoot);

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

export function instantiateGodotTemplateNode(asset: Object): GodotTemplateNodeHandle {
    if (asset instanceof GodotTemplatePackedScene) {
        return asset.instantiate();
    }

    return new GodotTemplateNodeHandle("runtime-node");
}

function isGodotTemplateHostNode(value: unknown): value is GodotTemplateHostNode {
    return typeof value === "object"
        && value != null
        && typeof (value as { name?: unknown }).name === "string";
}
