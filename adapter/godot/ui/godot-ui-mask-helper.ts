import { Color, ColorRect, Control, Node } from "godot";
import { ui } from "../../../src/fl-framework-core";

const MASK_CLOSE_BINDING_KEY = "__flFrameworkGodotMaskCloseBinding";

type GodotSignal = {
    connect?: (listener: (event?: unknown) => void) => void;
    disconnect?: (listener: (event?: unknown) => void) => void;
};

type MaskCloseBinding = {
    callback: (() => void) | null;
    disconnect: (() => void) | null;
};

/**
 * Ensures a standard Godot mask node exists below a UI root.
 * @param root UI root node.
 * @param nodeName Mask node name.
 * @returns Existing or newly-created mask node.
 */
export function ensureGodotMaskNode(root: Node, nodeName = "Mask"): ColorRect {
    const existing = findGodotChild(root, nodeName);
    if (existing instanceof ColorRect) {
        applyFullRectLayout(existing);
        return existing;
    }

    const maskNode = new ColorRect();
    maskNode.name = nodeName;
    root.add_child(maskNode);
    applyFullRectLayout(maskNode);
    tryMoveChild(root, maskNode, 0);
    return maskNode;
}

/**
 * Applies standard mask visual and input blocking behavior.
 * @param maskNode Mask control.
 * @param maskPolicy Framework mask policy.
 * @param referenceNode Optional node used for sizing hints.
 */
export function applyGodotMaskVisual(maskNode: Control, maskPolicy?: ui.UIMaskPolicy, referenceNode?: Control | null): void {
    const enabled = maskPolicy?.enabled ?? true;
    maskNode.visible = enabled;
    applyFullRectLayout(maskNode, referenceNode ?? undefined);

    if (!enabled) {
        maskNode.mouse_filter = Control.MouseFilter.MOUSE_FILTER_IGNORE;
        return;
    }

    maskNode.mouse_filter = maskPolicy?.blockInput ?? true
        ? Control.MouseFilter.MOUSE_FILTER_STOP
        : Control.MouseFilter.MOUSE_FILTER_IGNORE;

    if (maskNode instanceof ColorRect) {
        maskNode.color = parseHexColor(maskPolicy?.color ?? "#000000", maskPolicy?.opacity ?? 180);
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
    maskNode: Control,
    handler: (() => void) | null,
    closePolicy?: ui.UIClosePolicy,
    maskPolicy?: ui.UIMaskPolicy
): void {
    const maskRecord = maskNode as Control & { [MASK_CLOSE_BINDING_KEY]?: MaskCloseBinding };
    maskRecord[MASK_CLOSE_BINDING_KEY]?.disconnect?.();

    const closeOnMaskTap = closePolicy?.closeOnMaskTap ?? maskPolicy?.closeOnMaskTap ?? false;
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
        disconnect: connectGodotSignal(maskNode, "gui_input", listener)
    };
}

function findGodotChild(root: Node, nodeName: string): Node | null {
    const direct = root.get_node_or_null?.(nodeName);
    if (direct) {
        return direct;
    }

    const found = root.find_child?.(nodeName, false, false);
    if (found) {
        return found;
    }

    const childCount = root.get_child_count?.() ?? 0;
    for (let index = 0; index < childCount; index++) {
        const child = root.get_child(index);
        if (child?.name === nodeName) {
            return child;
        }
    }
    return null;
}

function applyFullRectLayout(node: Control, referenceNode?: Control): void {
    node.anchor_left = 0;
    node.anchor_top = 0;
    node.anchor_right = 1;
    node.anchor_bottom = 1;
    node.offset_left = 0;
    node.offset_top = 0;
    node.offset_right = 0;
    node.offset_bottom = 0;
    node.grow_horizontal = 2;
    node.grow_vertical = 2;

    if (referenceNode?.size) {
        node.size = referenceNode.size;
    }
}

function tryMoveChild(root: Node, child: Node, index: number): void {
    try {
        root.move_child?.(child, index);
    } catch {
        // Move is only a layering optimization; the mask still works without it.
    }
}

function connectGodotSignal(node: Control, signalName: string, listener: (event?: unknown) => void): (() => void) | null {
    const signal = (node as Control & Record<string, GodotSignal | undefined>)[signalName];
    if (typeof signal?.connect === "function") {
        signal.connect(listener);
        return () => signal.disconnect?.(listener);
    }

    const nodeWithConnect = node as Control & {
        connect?: (signal: string, listener: (event?: unknown) => void) => void;
        disconnect?: (signal: string, listener: (event?: unknown) => void) => void;
    };
    if (typeof nodeWithConnect.connect === "function") {
        nodeWithConnect.connect(signalName, listener);
        return () => nodeWithConnect.disconnect?.(signalName, listener);
    }

    return null;
}

function isReleasedMouseEvent(event: unknown): boolean {
    if (!event) {
        return true;
    }

    const candidate = event as { pressed?: boolean };
    return candidate.pressed === false;
}

function parseHexColor(hex: string, opacity: number): Color {
    const normalized = hex.replace("#", "");
    if (normalized.length !== 6) {
        return new Color(0, 0, 0, clampOpacity(opacity) / 255);
    }

    const red = parseInt(normalized.slice(0, 2), 16) / 255;
    const green = parseInt(normalized.slice(2, 4), 16) / 255;
    const blue = parseInt(normalized.slice(4, 6), 16) / 255;
    return new Color(red, green, blue, clampOpacity(opacity) / 255);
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
