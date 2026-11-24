import type { Color, ColorRect, Control, Node } from "godot";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { ui } from "../../../src/fl-framework-core";
import { GodotMaskHostBindings, resolveGodotMaskHost } from "../runtime/godot-host-registry";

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

type FlexibleNode = Node & {
    add_child?: (child: Node) => void;
    addChild?: (child: Node) => void;
    move_child?: (child: Node, index: number) => void;
    moveChild?: (child: Node, index: number) => void;
    get_node_or_null?: (path: string) => Node | null;
    getNodeOrNull?: (path: string) => Node | null;
    find_child?: (pattern: string, recursive?: boolean, owned?: boolean) => Node | null;
    findChild?: (pattern: string, recursive?: boolean, owned?: boolean) => Node | null;
    get_child_count?: () => number;
    getChildCount?: () => number;
    get_child?: (index: number) => Node | null;
    getChild?: (index: number) => Node | null;
};

type FlexibleControl = Control & {
    mouse_filter?: number;
    mouseFilter?: number;
    color?: Object;
    [MASK_NODE_MARKER_KEY]?: boolean;
};

/**
 * Ensures a standard Godot mask node exists below a UI root without requiring a top-level runtime `"godot"` import.
 * @param root UI root node.
 * @param nodeName Mask node name.
 * @param hostBindings Optional pure-JS mask host bindings.
 * @returns Existing or newly-created mask node.
 */
export function ensureGodotMaskNode(
    root: Node,
    nodeName = "Mask",
    hostBindings?: GodotMaskHostBindings
): ColorRect {
    const host = resolveGodotMaskHost(hostBindings);
    const existing = findGodotChild(root as FlexibleNode, nodeName);
    if (existing && isReusableMaskControl(existing, host.ColorRect)) {
        applyFullRectLayout(existing as Control);
        return existing as ColorRect;
    }

    if (!host.createMaskNode) {
        throw new FlFrameworkException(
            "Godot mask node factory is not configured. Pass hostBindings.createMaskNode / ColorRect or call configureGodotHostBindings()."
        );
    }

    const maskNode = host.createMaskNode(nodeName) as FlexibleControl;
    maskNode.name = nodeName;
    maskNode[MASK_NODE_MARKER_KEY] = true;
    addChildToRoot(root as FlexibleNode, maskNode);
    applyFullRectLayout(maskNode);
    tryMoveChild(root as FlexibleNode, maskNode, 0);
    return maskNode as ColorRect;
}

/**
 * Applies standard mask visual and input blocking behavior.
 * @param maskNode Mask control.
 * @param maskPolicy Framework mask policy.
 * @param referenceNode Optional node used for sizing hints.
 * @param hostBindings Optional pure-JS mask host bindings.
 */
export function applyGodotMaskVisual(
    maskNode: Control,
    maskPolicy?: ui.UIMaskPolicy,
    referenceNode?: Control | null,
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
    maskNode: Control,
    handler: (() => void) | null,
    closePolicy?: ui.UIClosePolicy,
    maskPolicy?: ui.UIMaskPolicy
): void {
    const maskRecord = maskNode as Control & { [MASK_CLOSE_BINDING_KEY]?: MaskCloseBinding };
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

function isReusableMaskControl(node: Node, ColorRectCtor?: new (...args: any[]) => Control): boolean {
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

function addChildToRoot(root: FlexibleNode, child: Node): void {
    if (typeof root.add_child === "function") {
        root.add_child(child);
        return;
    }
    if (typeof root.addChild === "function") {
        root.addChild(child);
    }
}

function findGodotChild(root: FlexibleNode, nodeName: string): Node | null {
    const direct = root.get_node_or_null?.(nodeName) ?? root.getNodeOrNull?.(nodeName);
    if (direct) {
        return direct;
    }

    const found = root.find_child?.(nodeName, false, false) ?? root.findChild?.(nodeName, false, false);
    if (found) {
        return found;
    }

    const childCount = root.get_child_count?.() ?? root.getChildCount?.() ?? 0;
    for (let index = 0; index < childCount; index++) {
        const child = root.get_child?.(index) ?? root.getChild?.(index) ?? null;
        if (child?.name === nodeName) {
            return child;
        }
    }
    return null;
}

function applyFullRectLayout(node: Control, referenceNode?: Control): void {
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

function tryMoveChild(root: FlexibleNode, child: Node, index: number): void {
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
): Color {
    const normalized = hex.replace("#", "");
    const alpha = clampOpacity(opacity) / 255;
    if (normalized.length !== 6) {
        return createColor(0, 0, 0, alpha) as Color;
    }

    const red = parseInt(normalized.slice(0, 2), 16) / 255;
    const green = parseInt(normalized.slice(2, 4), 16) / 255;
    const blue = parseInt(normalized.slice(4, 6), 16) / 255;
    return createColor(red, green, blue, alpha) as Color;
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
