import { ui } from "../../../src/fl-framework-core";

/**
 * Godot 输入触发的顶层 UI 关闭来源（支持键盘 ESC、移动端返回键、手柄 B/East 取消键 `ui_cancel`）。
 */
export type GodotUIInputCloseTrigger = "back" | "escape" | "cancel";

/**
 * 供宿主层扫描的 Godot UI 显示配置表。
 */
export type GodotUICloseConfigRegistry = Record<number, Pick<ui.UIShowConfig, "closePolicy"> | undefined>;

/**
 * Godot 默认商业分层顶层扫描顺序（从最高层到最低层）。
 */
export const DEFAULT_GODOT_UI_CLOSE_SCAN_ORDER: readonly string[] = Object.freeze([
    "Toast",
    "Overlay",
    "Popup",
    "HUD",
    "Page"
]);

/**
 * 顶层可关闭 Godot UI 命中结果。
 */
export interface GodotTopmostResponsiveUIResult {
    /** 命中的 UI 分组名。 */
    groupName: string;

    /** 命中的顶层 UI 控制器。 */
    uiCtrl: ui.IUICtrl;

    /** 实际命中的关闭策略。 */
    closePolicy?: ui.UIClosePolicy;
}

type RuntimeClosePolicyCarrier = {
    runtimeCreateContext?: ui.IUICtrlCreateContext | null;
};

/**
 * 解析某个 Godot UI 当前实际生效的关闭策略。
 * 优先读取控制器挂载的运行时创建上下文，其次回退到静态配置表。
 * @param uiCtrl 目标 UI 控制器。
 * @param uiConfigRegistry 可选静态配置表。
 * @returns 归一化关闭策略副本。
 */
export function resolveGodotUIClosePolicy(
    uiCtrl: ui.IUICtrl,
    uiConfigRegistry?: GodotUICloseConfigRegistry
): ui.UIClosePolicy | undefined {
    const runtimeContext = (uiCtrl as RuntimeClosePolicyCarrier).runtimeCreateContext;
    if (runtimeContext?.closePolicy) {
        return { ...runtimeContext.closePolicy };
    }

    const lookupId = runtimeContext?.sourceUIID || uiCtrl.UIID;
    const fallbackClosePolicy = uiConfigRegistry?.[lookupId]?.closePolicy ?? uiConfigRegistry?.[uiCtrl.UIID]?.closePolicy;
    return fallbackClosePolicy ? { ...fallbackClosePolicy } : undefined;
}

/**
 * 按分组扫描顺序查找当前最上层且响应该输入触发源的 Godot UI。
 * @param options 查找参数。
 * @returns 命中结果；未命中时返回 `null`。
 */
export function findTopmostResponsiveGodotUI(options: {
    uiModule: Pick<ui.IUIModule, "hasUIGroup" | "getUIGroup">;
    groupScanOrder?: readonly string[];
    trigger: GodotUIInputCloseTrigger;
    uiConfigRegistry?: GodotUICloseConfigRegistry;
}): GodotTopmostResponsiveUIResult | null {
    const scanOrder = options.groupScanOrder ?? DEFAULT_GODOT_UI_CLOSE_SCAN_ORDER;
    for (const groupName of scanOrder) {
        if (!options.uiModule.hasUIGroup(groupName)) {
            continue;
        }

        const group = options.uiModule.getUIGroup(groupName);
        const uiCtrl = group?.currentUICtrl;
        if (!uiCtrl) {
            continue;
        }

        const closePolicy = resolveGodotUIClosePolicy(uiCtrl, options.uiConfigRegistry);
        if (closePolicy?.allowUserClose === false) {
            continue;
        }

        const shouldClose = options.trigger === "escape"
            ? Boolean(closePolicy?.closeOnEscapeKey)
            : options.trigger === "back"
                ? Boolean(closePolicy?.closeOnBackKey)
                : Boolean(closePolicy?.closeOnBackKey ?? closePolicy?.closeOnEscapeKey);
        if (!shouldClose) {
            continue;
        }

        return {
            groupName,
            uiCtrl,
            closePolicy
        };
    }

    return null;
}

/**
 * 关闭当前最上层且响应该输入触发源（ESC / 返回键 / 手柄取消键）的 Godot UI。
 * @param options 关闭参数。
 * @returns 是否成功命中并触发关闭。
 */
export function closeTopmostResponsiveGodotUI(options: {
    uiModule: Pick<ui.IUIModule, "hasUIGroup" | "getUIGroup" | "closeUICtrl">;
    groupScanOrder?: readonly string[];
    trigger: GodotUIInputCloseTrigger;
    uiConfigRegistry?: GodotUICloseConfigRegistry;
    closeUserData?: Object;
}): boolean {
    const resolved = findTopmostResponsiveGodotUI(options);
    if (!resolved) {
        return false;
    }

    options.uiModule.closeUICtrl(resolved.uiCtrl, options.closeUserData);
    return true;
}
