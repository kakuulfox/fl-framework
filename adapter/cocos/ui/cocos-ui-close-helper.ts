import { ui } from "../../../src/fl-framework-core";

/**
 * 键盘触发的 UI 关闭来源。
 */
export type CocosUIKeyboardCloseTrigger = "back" | "escape";

/**
 * 供宿主层扫描的 UI 显示配置表。
 */
export type CocosUICloseConfigRegistry = Record<number, Pick<ui.UIShowConfig, "closePolicy"> | undefined>;

/**
 * 顶层可关闭 UI 命中结果。
 */
export interface CocosTopmostResponsiveUIResult {
    /** 命中的 UI 分组名。 */
    groupName: string;

    /** 命中的顶层 UI。 */
    uiCtrl: ui.IUICtrl;

    /** 实际命中的关闭策略。 */
    closePolicy?: ui.UIClosePolicy;
}

type RuntimeClosePolicyCarrier = {
    runtimeCreateContext?: ui.IUICtrlCreateContext | null;
};

/**
 * 解析某个 UI 当前实际可用的关闭策略。
 * 优先读取运行时上下文，其次回退到静态显示配置表。
 * @param uiCtrl 当前 UI。
 * @param uiConfigRegistry 可选显示配置表。
 * @returns 关闭策略。
 */
export function resolveCocosUIClosePolicy(
    uiCtrl: ui.IUICtrl,
    uiConfigRegistry?: CocosUICloseConfigRegistry
): ui.UIClosePolicy | undefined {
    const runtimeClosePolicy = (uiCtrl as RuntimeClosePolicyCarrier).runtimeCreateContext?.closePolicy;
    if (runtimeClosePolicy) {
        return { ...runtimeClosePolicy };
    }

    const fallbackClosePolicy = uiConfigRegistry?.[uiCtrl.UIID]?.closePolicy;
    return fallbackClosePolicy ? { ...fallbackClosePolicy } : undefined;
}

/**
 * 按分组扫描顺序查找当前最上层且响应该关闭键的 UI。
 * @param options 查找参数。
 * @returns 命中结果；若没有命中则返回 `null`。
 */
export function findTopmostResponsiveCocosUI(options: {
    uiModule: Pick<ui.IUIModule, "hasUIGroup" | "getUIGroup">;
    groupScanOrder: readonly string[];
    trigger: CocosUIKeyboardCloseTrigger;
    uiConfigRegistry?: CocosUICloseConfigRegistry;
}): CocosTopmostResponsiveUIResult | null {
    for (const groupName of options.groupScanOrder) {
        if (!options.uiModule.hasUIGroup(groupName)) {
            continue;
        }

        const uiCtrl = options.uiModule.getUIGroup(groupName)?.currentUICtrl;
        if (!uiCtrl) {
            continue;
        }

        const closePolicy = resolveCocosUIClosePolicy(uiCtrl, options.uiConfigRegistry);
        if (closePolicy?.allowUserClose === false) {
            continue;
        }

        const shouldClose = options.trigger === "back"
            ? closePolicy?.closeOnBackKey
            : closePolicy?.closeOnEscapeKey;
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
 * 关闭当前最上层且响应该关闭键的 UI。
 * @param options 关闭参数。
 * @returns 是否成功关闭。
 */
export function closeTopmostResponsiveCocosUI(options: {
    uiModule: Pick<ui.IUIModule, "hasUIGroup" | "getUIGroup" | "closeUICtrl">;
    groupScanOrder: readonly string[];
    trigger: CocosUIKeyboardCloseTrigger;
    uiConfigRegistry?: CocosUICloseConfigRegistry;
    closeUserData?: Object;
}): boolean {
    const resolved = findTopmostResponsiveCocosUI(options);
    if (!resolved) {
        return false;
    }

    options.uiModule.closeUICtrl(resolved.uiCtrl, options.closeUserData);
    return true;
}
