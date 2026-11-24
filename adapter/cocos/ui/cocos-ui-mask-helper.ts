import { BlockInputEvents, Color, Graphics, Node, UITransform, Widget } from "cc";
import { ui } from "../../../src/fl-framework-core";

const MASK_CLOSE_BINDING_KEY = "__flFrameworkMaskCloseBinding";

type MaskCloseBinding = {
    callback: (() => void) | null;
    listener: () => void;
};

/**
 * 确保弹窗根节点下存在标准化遮罩节点。
 * @param root 弹窗根节点。
 * @param nodeName 遮罩节点名称。
 * @returns 遮罩节点。
 */
export function ensureMaskNode(root: Node, nodeName = "Mask"): Node {
    const existing = root.getChildByName(nodeName);
    if (existing) {
        if ("layer" in (root as unknown as object)) {
            existing.layer = root.layer;
        }
        ensureFullScreenNode(existing);
        return existing;
    }

    const maskNode = new Node(nodeName);
    if ("layer" in (root as unknown as object)) {
        maskNode.layer = root.layer;
    }
    root.addChild(maskNode);
    ensureFullScreenNode(maskNode);
    maskNode.setSiblingIndex(0);
    return maskNode;
}

/**
 * 应用标准化遮罩显示与输入阻断。
 * @param maskNode 遮罩节点。
 * @param maskPolicy 遮罩策略。
 * @param referenceNode 可选尺寸参考节点。
 */
export function applyMaskVisual(maskNode: Node, maskPolicy?: ui.UIMaskPolicy, referenceNode?: Node | null): void {
    const enabled = maskPolicy?.enabled ?? true;
    maskNode.active = enabled;

    const transform = ensureFullScreenNode(maskNode, referenceNode ?? maskNode.parent ?? undefined);
    const graphics = maskNode.getComponent(Graphics) ?? maskNode.addComponent(Graphics);
    graphics.clear();
    if (!enabled) {
        detachBlockInput(maskNode);
        return;
    }

    if (maskPolicy?.blockInput ?? true) {
        maskNode.getComponent(BlockInputEvents) ?? maskNode.addComponent(BlockInputEvents);
    } else {
        detachBlockInput(maskNode);
    }

    const color = parseHexColor(maskPolicy?.color ?? "#000000", maskPolicy?.opacity ?? 180);
    const width = transform.contentSize.width || 720;
    const height = transform.contentSize.height || 1280;

    graphics.fillColor = color;
    graphics.rect(-width / 2, -height / 2, width, height);
    graphics.fill();
}

/**
 * 绑定或解绑遮罩点击关闭行为。
 * @param maskNode 遮罩节点。
 * @param handler 关闭回调。
 * @param closePolicy 关闭策略。
 * @param maskPolicy 可选的遮罩策略回退配置。
 */
export function bindMaskClose(
    maskNode: Node,
    handler: (() => void) | null,
    closePolicy?: ui.UIClosePolicy,
    maskPolicy?: ui.UIMaskPolicy
): void {
    const binding = (maskNode as Node & { [MASK_CLOSE_BINDING_KEY]?: MaskCloseBinding })[MASK_CLOSE_BINDING_KEY];
    if (binding?.callback) {
        maskNode.off(Node.EventType.TOUCH_END, binding.listener);
    }

    const allowUserClose = closePolicy?.allowUserClose ?? true;
    const closeOnMaskTap = allowUserClose && (closePolicy?.closeOnMaskTap ?? maskPolicy?.closeOnMaskTap ?? false);
    if (!handler || !closeOnMaskTap) {
        (maskNode as Node & { [MASK_CLOSE_BINDING_KEY]?: MaskCloseBinding })[MASK_CLOSE_BINDING_KEY] = {
            callback: null,
            listener: () => {}
        };
        return;
    }

    const listener = (): void => {
        handler();
    };
    maskNode.on(Node.EventType.TOUCH_END, listener);
    (maskNode as Node & { [MASK_CLOSE_BINDING_KEY]?: MaskCloseBinding })[MASK_CLOSE_BINDING_KEY] = {
        callback: handler,
        listener
    };
}

function ensureFullScreenNode(node: Node, referenceNode?: Node): UITransform {
    const transform = node.getComponent(UITransform) ?? node.addComponent(UITransform);
    const referenceTransform = referenceNode?.getComponent(UITransform);
    if (referenceTransform) {
        transform.setContentSize(referenceTransform.contentSize);
    }

    const widget = node.getComponent(Widget) ?? node.addComponent(Widget);
    widget.isAlignLeft = true;
    widget.left = 0;
    widget.isAlignRight = true;
    widget.right = 0;
    widget.isAlignTop = true;
    widget.top = 0;
    widget.isAlignBottom = true;
    widget.bottom = 0;
    widget.updateAlignment();
    return transform;
}

function detachBlockInput(maskNode: Node): void {
    const blockInput = maskNode.getComponent(BlockInputEvents);
    if (blockInput) {
        blockInput.destroy();
    }
}

function parseHexColor(hex: string, opacity: number): Color {
    const normalized = hex.replace("#", "");
    if (normalized.length !== 6) {
        return new Color(0, 0, 0, clampOpacity(opacity));
    }

    const red = parseInt(normalized.slice(0, 2), 16);
    const green = parseInt(normalized.slice(2, 4), 16);
    const blue = parseInt(normalized.slice(4, 6), 16);
    return new Color(red, green, blue, clampOpacity(opacity));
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
