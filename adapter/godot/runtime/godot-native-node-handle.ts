import { Node, PackedScene } from "godot";
import { GodotEntityHandle } from "../entity/godot-entity";
import { GodotUIHandle } from "../ui/godot-ui-ctrl";

const GODOT_NATIVE_NODE_HANDLE_FLAG = "__flFrameworkGodotNativeNodeHandle";

type GodotNodeLike = Node & {
    visible?: boolean;
    z_index?: number;
    add_child?: (node: Node) => void;
    remove_child?: (node: Node) => void;
    get_parent?: () => Node | null;
    queue_free?: () => void;
    is_queued_for_deletion?: () => boolean;
};

type GodotPackedSceneLike = PackedScene & {
    can_instantiate?: () => boolean;
    instantiate?: () => unknown;
};

/**
 * Godot 原生节点句柄配置。
 */
export interface GodotNativeNodeHandleOptions {
    /**
     * `dispose` 调用时的释放策略。
     */
    disposeMode?: "queue_free" | "detach";
}

/**
 * Default handle that lets framework UI and Entity helpers manipulate Godot Nodes.
 */
export class GodotNativeNodeHandle implements GodotUIHandle, GodotEntityHandle {
    private readonly [GODOT_NATIVE_NODE_HANDLE_FLAG] = true;

    /**
     * Creates a native Godot node handle.
     * @param node The Godot node controlled by the framework.
     * @param _options Handle behavior options.
     */
    constructor(
        public readonly node: Node,
        private readonly _options: GodotNativeNodeHandleOptions = {}
    ) {
    }

    /**
     * Raw Godot node alias for host code that prefers explicit naming.
     */
    get rawNode(): Node {
        return this.node;
    }

    setVisible(visible: boolean): void {
        (this.node as GodotNodeLike).visible = visible;
    }

    reparent(parent: Object | null): void {
        reparentGodotNode(this.node, resolveGodotNode(parent));
    }

    setDepth(depth: number): void {
        const node = this.node as GodotNodeLike;
        try {
            node.z_index = depth;
        } catch {
            // Some Godot node types are not CanvasItems; depth is best-effort.
        }
    }

    dispose(): void {
        reparentGodotNode(this.node, null);
        if (this._options.disposeMode === "detach") {
            this.setVisible(false);
            return;
        }

        const node = this.node as GodotNodeLike;
        if (node.is_queued_for_deletion?.()) {
            return;
        }
        node.queue_free?.();
    }
}

/**
 * Checks whether an object is the default native Godot handle.
 * @param value Object to check.
 * @returns Whether the object is a `GodotNativeNodeHandle`.
 */
export function isGodotNativeNodeHandle(value: unknown): value is GodotNativeNodeHandle {
    return value instanceof GodotNativeNodeHandle
        || (value as { [GODOT_NATIVE_NODE_HANDLE_FLAG]?: boolean } | null | undefined)?.[GODOT_NATIVE_NODE_HANDLE_FLAG] === true;
}

/**
 * Checks whether an object behaves like a Godot Node.
 * @param value Object to check.
 * @returns Whether the object exposes the minimal Node API used by the adapter.
 */
export function isGodotNodeLike(value: unknown): value is Node {
    const candidate = value as GodotNodeLike | null | undefined;
    return typeof candidate?.add_child === "function"
        && typeof candidate.remove_child === "function";
}

/**
 * Resolves a Godot Node from a raw node, native handle, or custom wrapper.
 * @param value Value to resolve.
 * @returns The resolved Godot Node, or `null` when none is available.
 */
export function resolveGodotNode(value: Object | null | undefined): Node | null {
    if (!value) {
        return null;
    }

    if (isGodotNodeLike(value)) {
        return value;
    }

    const candidate = value as { node?: unknown; rawNode?: unknown };
    if (isGodotNodeLike(candidate.node)) {
        return candidate.node;
    }

    if (isGodotNodeLike(candidate.rawNode)) {
        return candidate.rawNode;
    }

    return null;
}

/**
 * Reparents a Godot Node using the engine's parent-child API.
 * @param node Node to move.
 * @param parent Target parent, or `null` to detach.
 */
export function reparentGodotNode(node: Node, parent: Node | null): void {
    const nodeLike = node as GodotNodeLike;
    const currentParent = nodeLike.get_parent?.() ?? null;
    if (currentParent === parent) {
        return;
    }

    currentParent?.remove_child?.(node);
    parent?.add_child?.(node);
}

/**
 * Instantiates a Godot PackedScene or wraps an existing Godot Node.
 * @param asset PackedScene, Node, or wrapper with a resolvable node.
 * @returns A framework handle for the instantiated Godot node.
 */
export function instantiateGodotNativeNode(asset: Object): GodotNativeNodeHandle {
    return new GodotNativeNodeHandle(createGodotNodeFromAsset(asset));
}

/**
 * Releases either the default Godot handle or a raw Godot Node.
 * @param value Handle or node to release.
 * @returns Whether a native Godot node was released.
 */
export function disposeGodotNativeNodeLike(value: Object | null | undefined): boolean {
    const disposable = value as { dispose?: () => void } | null | undefined;
    if (typeof disposable?.dispose === "function") {
        disposable.dispose();
        return true;
    }

    const node = resolveGodotNode(value);
    if (!node) {
        return false;
    }

    reparentGodotNode(node, null);
    const nodeLike = node as GodotNodeLike;
    if (!nodeLike.is_queued_for_deletion?.()) {
        nodeLike.queue_free?.();
    }
    return true;
}

function createGodotNodeFromAsset(asset: Object): Node {
    const resolvedNode = resolveGodotNode(asset);
    if (resolvedNode) {
        return resolvedNode;
    }

    if (isGodotPackedSceneLike(asset)) {
        if (asset.can_instantiate && !asset.can_instantiate()) {
            throw new Error("Godot PackedScene cannot be instantiated.");
        }

        const instance = asset.instantiate?.();
        if (!isGodotNodeLike(instance)) {
            throw new Error("Godot PackedScene.instantiate() did not return a Node.");
        }
        return instance;
    }

    throw new Error("Godot asset must be a PackedScene, Node, or wrapper exposing node/rawNode.");
}

function isGodotPackedSceneLike(value: unknown): value is GodotPackedSceneLike {
    const candidate = value as GodotPackedSceneLike | null | undefined;
    return typeof candidate?.instantiate === "function";
}
