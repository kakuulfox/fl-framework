import type {
    GodotAssetBridge,
    GodotEntityHandle,
    GodotResolvedAssetAddress,
    GodotUIHandle
} from "fl-framework";

export interface GodotTemplateRuntimeNode extends GodotUIHandle, GodotEntityHandle {
    readonly name: string;
    readonly metadata?: Record<string, unknown>;
    setText?(text: string): void;
    setTextByName?(nodeName: string, text: string): boolean;
    setVisibleByName?(nodeName: string, visible: boolean): boolean;
    bindPressByName?(nodeName: string, callback: () => void): boolean;
    setItemListByName?(nodeName: string, items: readonly string[], selectedIndex: number): boolean;
    bindItemSelectedByName?(nodeName: string, callback: (index: number) => void): boolean;
    setVirtualListByName?(nodeName: string, items: readonly string[], options?: { itemHeight?: number; viewportHeight?: number }): boolean;
    dumpTree?(indent?: number): string[];
    dispose?(): void;
}

export interface GodotTemplateHostNode {
    readonly name: string;
    addChild?(child: GodotTemplateRuntimeNode): void;
    removeChild?(child: GodotTemplateRuntimeNode): void;
}

export class GodotTemplateNodeHandle implements GodotTemplateRuntimeNode, GodotTemplateHostNode {
    public readonly children: GodotTemplateRuntimeNode[] = [];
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

    addChild(child: GodotTemplateRuntimeNode): void {
        if (!this.children.includes(child)) {
            this.children.push(child);
        }
        if (child instanceof GodotTemplateNodeHandle) {
            child.parent = this;
        }
    }

    removeChild(child: GodotTemplateRuntimeNode): void {
        const index = this.children.indexOf(child);
        if (index >= 0) {
            this.children.splice(index, 1);
        }
        if (child instanceof GodotTemplateNodeHandle && child.parent === this) {
            child.parent = null;
        }
    }

    dumpTree(indent = 0): string[] {
        const prefix = " ".repeat(indent);
        const ownLine = `${prefix}- ${this.name} visible=${this.visible} depth=${this.depth}${this.text ? ` text=${this.text}` : ""}`;
        return [ownLine, ...this.children.flatMap((child) => child.dumpTree?.(indent + 2) ?? [`${prefix}  - ${child.name}`])];
    }

    dispose(): void {
        for (const child of [...this.children]) {
            child.dispose?.();
        }
        this.children.length = 0;
        this.parent = null;
    }
}

export interface GodotTemplateRuntimeRoots {
    readonly runtimeRoot: GodotTemplateRuntimeNode;
    readonly pageRoot: GodotTemplateRuntimeNode;
    readonly hudRoot: GodotTemplateRuntimeNode;
    readonly popupRoot: GodotTemplateRuntimeNode;
    readonly overlayRoot: GodotTemplateRuntimeNode;
    readonly toastRoot: GodotTemplateRuntimeNode;
    readonly entityRoot: GodotTemplateRuntimeNode;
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
        } as unknown as T;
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
