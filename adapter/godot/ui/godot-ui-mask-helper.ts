import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { ui } from "../../../src/fl-framework-core";
import {
    GodotHostColorRectLike,
    GodotHostControlLike,
    GodotHostNodeLike,
    GodotMaskHostBindings,
    resolveGodotMaskHost
} from "../runtime/godot-host-registry";

const MASK_CLOSE_BINDING_KEY = "__flFrameworkGodotMaskCloseBinding";
const MASK_NODE_MARKER_KEY = "__flFrameworkGodotMaskNode";

type GodotSignal = {
    connect?: (listener: (event?: unknown) => void) => void;
    disconnect?: (listener: (event?: unknown) => void) => void;
};

type MaskCloseBinding = {
    callback: (() => void) | null;
    disconnect: (() => void) | null;
};

type FlexibleControl = GodotHostColorRectLike & {
    [MASK_NODE_MARKER_KEY]?: boolean;
};

/**
 * Ensures a standard Godot mask node exists below a UI root without requiring a `"godot"` import.
 * @param root UI root node.
 * @param nodeName Mask node name.
 * @param hostBindings Optional pure-JS mask host bindings.
 * @returns Existing or newly-created mask node.
 */
export function ensureGodotMaskNode<TMask extends GodotHostColorRectLike = GodotHostColorRectLike>(
    root: GodotHostNodeLike,
    nodeName = "Mask",
    hostBindings?: GodotMaskHostBindings
): TMask {
    const host = resolveGodotMaskHost(hostBindings);
    const existing = findGodotChild(root, nodeName);
    if (existing && isReusableMaskControl(existing, host.ColorRect)) {
        applyFullRectLayout(existing as GodotHostControlLike);
        return existing as TMask;
    }

    if (!host.createMaskNode) {
        throw new FlFrameworkException(
            "Godot mask node factory is not configured. Pass hostBindings.createMaskNode / ColorRect or call configureGodotHostBindings()."
        );
    }

    const maskNode = host.createMaskNode(nodeName) as FlexibleControl;
    maskNode.name = nodeName;
    maskNode[MASK_NODE_MARKER_KEY] = true;
    addChildToRoot(root, maskNode);
    applyFullRectLayout(maskNode);
    tryMoveChild(root, maskNode, 0);
    return maskNode as TMask;
}

/**
 * Applies standard mask visual and input blocking behavior.
 * @param maskNode Mask control.
 * @param maskPolicy Framework mask policy.
 * @param referenceNode Optional node used for sizing hints.
 * @param hostBindings Optional pure-JS mask host bindings.
 */
export function applyGodotMaskVisual(
    maskNode: GodotHostControlLike,
    maskPolicy?: ui.UIMaskPolicy,
    referenceNode?: GodotHostControlLike | null,
    hostBindings?: GodotMaskHostBindings
): void {
    const host = resolveGodotMaskHost(hostBindings);
    const flexMask = maskNode as FlexibleControl;
    const enabled = maskPolicy?.enabled ?? true;
    flexMask.visible = enabled;
    applyFullRectLayout(maskNode, referenceNode ?? undefined);

    if (!enabled) {
        setControlMouseFilter(flexMask, host.mouseFilterIgnore);
        return;
    }

    setControlMouseFilter(
        flexMask,
        (maskPolicy?.blockInput ?? true) ? host.mouseFilterStop : host.mouseFilterIgnore
    );

    if ((host.ColorRect && maskNode instanceof host.ColorRect) || "color" in flexMask || flexMask[MASK_NODE_MARKER_KEY]) {
        flexMask.color = parseHexColor(
            maskPolicy?.color ?? "#000000",
            maskPolicy?.opacity ?? 180,
            host.createColor!
        );
    }
}

/**
 * Binds or clears close-on-mask-tap behavior.
 * @param maskNode Mask control.
 * @param handler Close callback.
 * @param closePolicy Framework close policy.
 * @param maskPolicy Framework mask policy.
 */
export function bindGodotMaskClose(
    maskNode: GodotHostControlLike,
    handler: (() => void) | null,
    closePolicy?: ui.UIClosePolicy,
    maskPolicy?: ui.UIMaskPolicy
): void {
    const maskRecord = maskNode as GodotHostControlLike & { [MASK_CLOSE_BINDING_KEY]?: MaskCloseBinding };
    maskRecord[MASK_CLOSE_BINDING_KEY]?.disconnect?.();

    const allowUserClose = closePolicy?.allowUserClose ?? true;
    const closeOnMaskTap = allowUserClose && (closePolicy?.closeOnMaskTap ?? maskPolicy?.closeOnMaskTap ?? false);
    if (!handler || !closeOnMaskTap) {
        maskRecord[MASK_CLOSE_BINDING_KEY] = {
            callback: null,
            disconnect: null
        };
        return;
    }

    const listener = (event?: unknown): void => {
        if (isReleasedMouseEvent(event)) {
            handler();
        }
    };
    maskRecord[MASK_CLOSE_BINDING_KEY] = {
        callback: handler,
        disconnect: connectGodotSignal(maskNode, "gui_input", listener) ?? connectGodotSignal(maskNode, "guiInput", listener)
    };
}

function isReusableMaskControl(node: GodotHostNodeLike, ColorRectCtor?: new (...args: any[]) => GodotHostColorRectLike): boolean {
    if (ColorRectCtor && node instanceof ColorRectCtor) {
        return true;
    }

    const candidate = node as FlexibleControl;
    return candidate[MASK_NODE_MARKER_KEY] === true || "color" in candidate;
}

function setControlMouseFilter(control: FlexibleControl, filterValue: number): void {
    const record = control as unknown as Record<string, unknown>;
    if ("mouseFilter" in record && !("mouse_filter" in record)) {
        record.mouseFilter = filterValue;
    } else {
        record.mouse_filter = filterValue;
    }
}

function addChildToRoot(root: GodotHostNodeLike, child: GodotHostNodeLike): void {
    if (typeof root.add_child === "function") {
        root.add_child(child);
        return;
    }
    if (typeof root.addChild === "function") {
        root.addChild(child);
    }
}

function findGodotChild(root: GodotHostNodeLike, nodeName: string): GodotHostNodeLike | null {
    const direct = root.get_node_or_null?.(nodeName) ?? root.getNodeOrNull?.(nodeName);
    if (direct) {
        return direct;
    }

    const found = root.find_child?.(nodeName, false, false) ?? root.findChild?.(nodeName, false, false);
    if (found) {
        return found;
    }

    const childCount = Number(root.get_child_count?.() ?? root.getChildCount?.() ?? 0);
    for (let index = 0; index < childCount; index++) {
        const child = root.get_child?.(index) ?? root.getChild?.(index) ?? null;
        if (child?.name != null && String(child.name) === nodeName) {
            return child;
        }
    }
    return null;
}

function applyFullRectLayout(node: GodotHostControlLike, referenceNode?: GodotHostControlLike): void {
    const record = node as unknown as Record<string, unknown>;
    record.anchor_left = 0;
    record.anchor_top = 0;
    record.anchor_right = 1;
    record.anchor_bottom = 1;
    record.offset_left = 0;
    record.offset_top = 0;
    record.offset_right = 0;
    record.offset_bottom = 0;
    record.grow_horizontal = 2;
    record.grow_vertical = 2;

    if (referenceNode?.size) {
        node.size = referenceNode.size;
    }
}

function tryMoveChild(root: GodotHostNodeLike, child: GodotHostNodeLike, index: number): void {
    try {
        if (typeof root.move_child === "function") {
            root.move_child(child, index);
        } else {
            root.moveChild?.(child, index);
        }
    } catch {
        // Move is only a layering optimization; the mask still works without it.
    }
}

function connectGodotSignal(node: GodotHostControlLike, signalName: string, listener: (event?: unknown) => void): (() => void) | null {
    const signal = (node as GodotHostControlLike & Record<string, GodotSignal | undefined>)[signalName];
    if (typeof signal?.connect === "function") {
        signal.connect(listener);
        return () => signal.disconnect?.(listener);
    }

    if (typeof node.connect === "function") {
        node.connect(signalName, listener);
        return () => node.disconnect?.(signalName, listener);
    }

    return null;
}

function isReleasedMouseEvent(event: unknown): boolean {
    if (!event) {
        return true;
    }

    const candidate = event as {
        pressed?: boolean;
        is_pressed?: () => unknown;
        isPressed?: () => unknown;
        button_index?: number;
        buttonIndex?: number;
        get_button_index?: () => unknown;
        getButtonIndex?: () => unknown;
    };
    const pressed = typeof candidate.pressed === "boolean"
        ? candidate.pressed
        : typeof candidate.is_pressed === "function"
            ? candidate.is_pressed() === true
            : typeof candidate.isPressed === "function"
                ? candidate.isPressed() === true
                : undefined;
    if (pressed !== false) {
        return false;
    }

    const buttonIndex = typeof candidate.button_index === "number"
        ? candidate.button_index
        : typeof candidate.buttonIndex === "number"
            ? candidate.buttonIndex
            : typeof candidate.get_button_index === "function"
                ? candidate.get_button_index()
                : typeof candidate.getButtonIndex === "function"
                    ? candidate.getButtonIndex()
                    : undefined;
    if (typeof buttonIndex === "number" && buttonIndex !== 1) {
        return false;
    }

    return true;
}

function parseHexColor(
    hex: string,
    opacity: number,
    createColor: (r: number, g: number, b: number, a: number) => Object
): Object {
    const normalized = hex.replace("#", "");
    const alpha = clampOpacity(opacity) / 255;
    if (normalized.length !== 6) {
        return createColor(0, 0, 0, alpha);
    }

    const red = parseInt(normalized.slice(0, 2), 16) / 255;
    const green = parseInt(normalized.slice(2, 4), 16) / 255;
    const blue = parseInt(normalized.slice(4, 6), 16) / 255;
    return createColor(red, green, blue, alpha);
}

function clampOpacity(opacity: number): number {
    if (opacity < 0) {
        return 0;
    }

    if (opacity > 255) {
        return 255;
    }

    return opacity;
}
