import type { Node, PackedScene } from "godot";
import { GodotEntityHandle } from "../entity/godot-entity";
import { GodotUIHandle } from "../ui/godot-ui-ctrl";

const GODOT_NATIVE_NODE_HANDLE_FLAG = "__flFrameworkGodotNativeNodeHandle";

type GodotNodeLike = Node & {
    visible?: boolean;
    z_index?: number;
    zIndex?: number;
    position?: Object;
    rotation?: number | Object;
    scale?: Object;
    transform?: Object;
    modulate?: Object;
    add_child?: (node: Node) => void;
    addChild?: (node: Node) => void;
    remove_child?: (node: Node) => void;
    removeChild?: (node: Node) => void;
    get_parent?: () => Node | null;
    getParent?: () => Node | null;
    get_node_or_null?: (path: string) => Node | null;
    getNodeOrNull?: (path: string) => Node | null;
    emit_signal?: (signal: string, ...args: unknown[]) => void;
    emitSignal?: (signal: string, ...args: unknown[]) => void;
    play?: (animationName: string, customBlend?: number, customSpeed?: number, fromEnd?: boolean) => void;
    stop?: (reset?: boolean) => void;
    queue_free?: () => void;
    queueFree?: () => void;
    is_queued_for_deletion?: () => boolean;
    isQueuedForDeletion?: () => boolean;
};

type GodotPackedSceneLike = PackedScene & {
    can_instantiate?: () => boolean;
    canInstantiate?: () => boolean;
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
 * Supports both snake_case (GodotJS) and camelCase (custom JS bindings) node APIs without importing `"godot"` at runtime.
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
        const record = this.node as unknown as Record<string, unknown>;
        try {
            if ("zIndex" in record && !("z_index" in record)) {
                record.zIndex = depth;
            } else {
                record.z_index = depth;
            }
        } catch {
            // Some Godot node types are not CanvasItems; depth is best-effort.
        }
    }

    setPosition(position: Object): void {
        (this.node as GodotNodeLike).position = position;
    }

    setRotation(rotation: number | Object): void {
        (this.node as GodotNodeLike).rotation = rotation;
    }

    setScale(scale: Object): void {
        (this.node as GodotNodeLike).scale = scale;
    }

    setTransform(transform: Object): void {
        (this.node as GodotNodeLike).transform = transform;
    }

    setZIndex(zIndex: number): void {
        this.setDepth(zIndex);
    }

    setModulate(modulate: Object): void {
        (this.node as GodotNodeLike).modulate = modulate;
    }

    playAnimation(animationName: string, options?: Object): void {
        const player = this.resolveAnimationPlayer();
        const playOptions = options as { customBlend?: number; customSpeed?: number; fromEnd?: boolean } | undefined;
        player?.play?.(
            animationName,
            playOptions?.customBlend,
            playOptions?.customSpeed,
            playOptions?.fromEnd
        );
    }

    stopAnimation(_animationName?: string): void {
        this.resolveAnimationPlayer()?.stop?.();
    }

    playTween(tweenName: string, state?: Object): void {
        const node = this.node as unknown as Record<string, unknown>;
        const camel = node.playTween;
        const snake = node.play_tween;
        if (typeof camel === "function") {
            camel.call(this.node, tweenName, state);
            return;
        }
        if (typeof snake === "function") {
            snake.call(this.node, tweenName, state);
        }
    }

    emitCue(cueName: string, payload?: Object): void {
        const node = this.node as GodotNodeLike;
        if (typeof node.emit_signal === "function") {
            node.emit_signal("fl_cue", cueName, payload);
        } else if (typeof node.emitSignal === "function") {
            node.emitSignal("fl_cue", cueName, payload);
        }
        const callable = (node as unknown as Record<string, unknown>)[cueName];
        if (typeof callable === "function") {
            callable.call(node, payload);
        }
    }

    applyState(state: Object): void {
        if (!state || typeof state !== "object") {
            return;
        }

        const source = state as Record<string, unknown>;
        const node = this.node as unknown as Record<string, unknown>;
        for (const key of ["visible", "position", "rotation", "scale", "transform", "z_index", "zIndex", "modulate"]) {
            if (key in source) {
                node[key] = source[key];
            }
        }
    }

    dispose(): void {
        reparentGodotNode(this.node, null);
        if (this._options.disposeMode === "detach") {
            this.setVisible(false);
            return;
        }

        queueFreeGodotNode(this.node as GodotNodeLike);
    }

    private resolveAnimationPlayer(): GodotNodeLike | null {
        const node = this.node as GodotNodeLike;
        if (typeof node.play === "function") {
            return node;
        }

        const animationPlayer = (
            node.get_node_or_null?.("AnimationPlayer")
            ?? node.getNodeOrNull?.("AnimationPlayer")
        ) as GodotNodeLike | null | undefined;
        return typeof animationPlayer?.play === "function" ? animationPlayer : null;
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
 * Checks whether an object behaves like a Godot Node (snake_case or camelCase).
 * @param value Object to check.
 * @returns Whether the object exposes the minimal Node API used by the adapter.
 */
export function isGodotNodeLike(value: unknown): value is Node {
    const candidate = value as GodotNodeLike | null | undefined;
    if (!candidate || typeof candidate !== "object") {
        return false;
    }

    const hasSnakeTreeApi = typeof candidate.add_child === "function" && typeof candidate.remove_child === "function";
    const hasCamelTreeApi = typeof candidate.addChild === "function" && typeof candidate.removeChild === "function";
    return hasSnakeTreeApi || hasCamelTreeApi;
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
 * Reparents a Godot Node using the engine's parent-child API (snake_case or camelCase).
 * @param node Node to move.
 * @param parent Target parent, or `null` to detach.
 */
export function reparentGodotNode(node: Node, parent: Node | null): void {
    const nodeLike = node as GodotNodeLike;
    const currentParent = (
        typeof nodeLike.get_parent === "function"
            ? nodeLike.get_parent()
            : nodeLike.getParent?.()
    ) ?? null;

    if (currentParent === parent) {
        return;
    }

    if (currentParent) {
        const parentLike = currentParent as GodotNodeLike;
        if (typeof parentLike.remove_child === "function") {
            parentLike.remove_child(node);
        } else {
            parentLike.removeChild?.(node);
        }
    }

    if (parent) {
        const nextParentLike = parent as GodotNodeLike;
        if (typeof nextParentLike.add_child === "function") {
            nextParentLike.add_child(node);
        } else {
            nextParentLike.addChild?.(node);
        }
    }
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
    queueFreeGodotNode(node as GodotNodeLike);
    return true;
}

function queueFreeGodotNode(nodeLike: GodotNodeLike): void {
    const isQueued = typeof nodeLike.is_queued_for_deletion === "function"
        ? nodeLike.is_queued_for_deletion()
        : nodeLike.isQueuedForDeletion?.();
    if (isQueued) {
        return;
    }

    if (typeof nodeLike.queue_free === "function") {
        nodeLike.queue_free();
    } else {
        nodeLike.queueFree?.();
    }
}

function createGodotNodeFromAsset(asset: Object): Node {
    const resolvedNode = resolveGodotNode(asset);
    if (resolvedNode) {
        return resolvedNode;
    }

    if (isGodotPackedSceneLike(asset)) {
        const canInst = typeof asset.can_instantiate === "function"
            ? asset.can_instantiate()
            : typeof asset.canInstantiate === "function"
                ? asset.canInstantiate()
                : true;
        if (!canInst) {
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
