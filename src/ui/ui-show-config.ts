/*
 * @Author: Feeling
 * @Date: 2025-06-12 10:05:29
 * @LastEditTime: 2026-04-09
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\ui\ui-show-config.ts
 * @Description: UI show config protocol.
 */

/**
 * Semantic UI kind used by the commercial UI runtime.
 */
export type UIKind = "page" | "hud" | "popup" | "overlay" | "toast";

/**
 * Standardized commercial UI layer names.
 */
export type UILayerName = "Page" | "HUD" | "Popup" | "Overlay" | "Toast";

/**
 * Layer order from bottom to top.
 */
export const UI_LAYER_ORDER: readonly UILayerName[] = ["Page", "HUD", "Popup", "Overlay", "Toast"];

/**
 * Popup 或 Overlay 的遮罩策略。
 */
export interface UIMaskPolicy {
    /**
     * 是否启用可视化遮罩。
     */
    enabled?: boolean;

    /**
     * 遮罩透明度，范围 0-255。
     */
    opacity?: number;

    /**
     * 遮罩颜色，使用 `#RRGGBB` 格式。
     */
    color?: string;

    /**
     * 遮罩是否阻断点击输入。
     */
    blockInput?: boolean;

    /**
     * 兼容旧设计稿保留的字段。
     * 运行时应优先使用 `UIClosePolicy.closeOnMaskTap`。
     */
    closeOnMaskTap?: boolean;
}

/**
 * 跨层 modal 行为策略。
 */
export interface UIModalPolicy {
    /**
     * 当前 UI 是否参与 modal 调度。
     */
    enabled?: boolean;

    /**
     * 当前 modal 影响到的目标层列表。
     */
    affectLayers?: UILayerName[];

    /**
     * 目标层是否需要暂停更新。
     */
    pauseBelow?: boolean;

    /**
     * 预留给未来的隐藏下层能力。
     */
    hideBelow?: boolean;

    /**
     * 目标层是否需要暂停重特效。
     */
    suspendHeavyEffectsBelow?: boolean;

    /**
     * 允许当前 UI 进入 freeze 候选流程。
     * 运行时仍需结合框架层 freeze backend 能力判定，无法满足时应自动回退到常规 modal 行为。
     */
    freezeBelow?: boolean;
}

/**
 * 框架级统一关闭策略。
 */
export interface UIClosePolicy {
    /**
     * 是否允许业务代码主动关闭。
     */
    allowManualClose?: boolean;

    /**
     * 点击遮罩时是否关闭。
     */
    closeOnMaskTap?: boolean;

    /**
     * 是否响应平台返回键。
     */
    closeOnBackKey?: boolean;

    /**
     * 是否响应 Escape 键。
     */
    closeOnEscapeKey?: boolean;
}

/**
 * 运行时附加特性开关。
 */
export interface UIRuntimeFeatures {
    /**
     * 是否为长驻型界面。
     */
    persistent?: boolean;

    /**
     * 是否按单例界面处理。
     */
    singleton?: boolean;

    /**
     * 是否允许多实例堆叠。
     */
    allowStack?: boolean;

    /**
     * 被覆盖时是否继续存活。
     */
    keepAliveWhenCovered?: boolean;

    /**
     * 是否默认消费输入。
     */
    consumeInput?: boolean;
}

/**
 * UI 显示配置协议。
 */
export interface UIShowConfig {
    /**
     * 资源所在 bundle 名称。
     */
    bundleName: string;

    /**
     * bundle 内的 prefab 或场景路径。
     */
    prefabPath: string;

    /**
     * 语义化 UI 类型。
     */
    uiKind?: UIKind;

    /**
     * 运行时目标层级。
     */
    layer?: UILayerName;

    /**
     * 遮罩行为配置。
     */
    maskPolicy?: UIMaskPolicy;

    /**
     * Modal 行为配置。
     */
    modalPolicy?: UIModalPolicy;

    /**
     * 关闭行为配置。
     */
    closePolicy?: UIClosePolicy;

    /**
     * 运行时附加特性。
     */
    runtimeFeatures?: UIRuntimeFeatures;

    /**
     * 兼容旧同组覆盖暂停标记。
     */
    defaultPauseCoveredUIForm?: boolean;
}

const UI_LAYER_BY_KIND: Record<UIKind, UILayerName> = {
    page: "Page",
    hud: "HUD",
    popup: "Popup",
    overlay: "Overlay",
    toast: "Toast"
};

const UI_KIND_BY_LAYER: Record<UILayerName, UIKind> = {
    Page: "page",
    HUD: "hud",
    Popup: "popup",
    Overlay: "overlay",
    Toast: "toast"
};

const DEFAULT_MASK_POLICY_BY_KIND: Partial<Record<UIKind, UIMaskPolicy>> = {
    popup: {
        enabled: true,
        opacity: 180,
        color: "#000000",
        blockInput: true
    },
    overlay: {
        enabled: true,
        opacity: 160,
        color: "#000000",
        blockInput: true
    }
};

const DEFAULT_MODAL_POLICY_BY_KIND: Partial<Record<UIKind, UIModalPolicy>> = {
    page: {
        enabled: false,
        affectLayers: []
    },
    hud: {
        enabled: false,
        affectLayers: []
    },
    popup: {
        enabled: true,
        affectLayers: ["Page", "HUD"],
        pauseBelow: true,
        suspendHeavyEffectsBelow: true
    },
    overlay: {
        enabled: true,
        affectLayers: ["Page", "HUD", "Popup"],
        pauseBelow: true,
        suspendHeavyEffectsBelow: false
    },
    toast: {
        enabled: false,
        affectLayers: []
    }
};

const DEFAULT_CLOSE_POLICY_BY_KIND: Partial<Record<UIKind, UIClosePolicy>> = {
    page: {
        allowManualClose: true,
        closeOnBackKey: false,
        closeOnEscapeKey: false,
        closeOnMaskTap: false
    },
    hud: {
        allowManualClose: true,
        closeOnBackKey: false,
        closeOnEscapeKey: false,
        closeOnMaskTap: false
    },
    popup: {
        allowManualClose: true,
        closeOnBackKey: true,
        closeOnEscapeKey: true,
        closeOnMaskTap: false
    },
    overlay: {
        allowManualClose: true,
        closeOnBackKey: true,
        closeOnEscapeKey: true,
        closeOnMaskTap: false
    },
    toast: {
        allowManualClose: true,
        closeOnBackKey: false,
        closeOnEscapeKey: false,
        closeOnMaskTap: false
    }
};

const DEFAULT_RUNTIME_FEATURES_BY_KIND: Partial<Record<UIKind, UIRuntimeFeatures>> = {
    page: {
        allowStack: false,
        keepAliveWhenCovered: true
    },
    hud: {
        persistent: true,
        allowStack: false,
        keepAliveWhenCovered: true,
        consumeInput: false
    },
    popup: {
        allowStack: true,
        consumeInput: true
    },
    overlay: {
        allowStack: true,
        consumeInput: true
    },
    toast: {
        allowStack: true,
        keepAliveWhenCovered: true,
        consumeInput: false
    }
};

/**
 * Resolve layer name from explicit layer or semantic kind.
 * @param layer Explicit configured layer.
 * @param uiKind Semantic UI kind.
 * @returns Resolved layer name.
 */
export function resolveUILayerName(layer?: UILayerName, uiKind?: UIKind): UILayerName | undefined {
    if (layer) {
        return layer;
    }

    if (!uiKind) {
        return undefined;
    }

    return UI_LAYER_BY_KIND[uiKind];
}

/**
 * Resolve semantic UI kind from explicit kind or layer.
 * @param uiKind Explicit configured UI kind.
 * @param layer Target layer.
 * @returns Resolved semantic UI kind.
 */
export function resolveUIKind(uiKind?: UIKind, layer?: UILayerName): UIKind | undefined {
    if (uiKind) {
        return uiKind;
    }

    if (!layer) {
        return undefined;
    }

    return UI_KIND_BY_LAYER[layer];
}

/**
 * Clone a mask policy.
 * @param policy Source policy.
 * @returns Cloned policy or `undefined`.
 */
export function cloneUIMaskPolicy(policy?: UIMaskPolicy): UIMaskPolicy | undefined {
    return policy ? { ...policy } : undefined;
}

/**
 * Clone a modal policy.
 * @param policy Source policy.
 * @returns Cloned policy or `undefined`.
 */
export function cloneUIModalPolicy(policy?: UIModalPolicy): UIModalPolicy | undefined {
    return policy
        ? {
            ...policy,
            affectLayers: policy.affectLayers ? [...policy.affectLayers] : undefined
        }
        : undefined;
}

/**
 * Clone a close policy.
 * @param policy Source policy.
 * @returns Cloned policy or `undefined`.
 */
export function cloneUIClosePolicy(policy?: UIClosePolicy): UIClosePolicy | undefined {
    return policy ? { ...policy } : undefined;
}

/**
 * Clone runtime feature flags.
 * @param features Source features.
 * @returns Cloned features or `undefined`.
 */
export function cloneUIRuntimeFeatures(features?: UIRuntimeFeatures): UIRuntimeFeatures | undefined {
    return features ? { ...features } : undefined;
}

/**
 * Get default mask policy by semantic kind or layer.
 * @param uiKind Semantic UI kind.
 * @param layer Target layer.
 * @returns Default mask policy.
 */
export function getDefaultUIMaskPolicy(uiKind?: UIKind, layer?: UILayerName): UIMaskPolicy | undefined {
    return cloneUIMaskPolicy(DEFAULT_MASK_POLICY_BY_KIND[resolveUIKind(uiKind, layer)]);
}

/**
 * Get default modal policy by semantic kind or layer.
 * @param uiKind Semantic UI kind.
 * @param layer Target layer.
 * @returns Default modal policy.
 */
export function getDefaultUIModalPolicy(uiKind?: UIKind, layer?: UILayerName): UIModalPolicy | undefined {
    return cloneUIModalPolicy(DEFAULT_MODAL_POLICY_BY_KIND[resolveUIKind(uiKind, layer)]);
}

/**
 * Get default close policy by semantic kind or layer.
 * @param uiKind Semantic UI kind.
 * @param layer Target layer.
 * @returns Default close policy.
 */
export function getDefaultUIClosePolicy(uiKind?: UIKind, layer?: UILayerName): UIClosePolicy | undefined {
    return cloneUIClosePolicy(DEFAULT_CLOSE_POLICY_BY_KIND[resolveUIKind(uiKind, layer)]);
}

/**
 * Get default runtime features by semantic kind or layer.
 * @param uiKind Semantic UI kind.
 * @param layer Target layer.
 * @returns Default runtime feature flags.
 */
export function getDefaultUIRuntimeFeatures(uiKind?: UIKind, layer?: UILayerName): UIRuntimeFeatures | undefined {
    return cloneUIRuntimeFeatures(DEFAULT_RUNTIME_FEATURES_BY_KIND[resolveUIKind(uiKind, layer)]);
}

/**
 * Resolve the default legacy same-group pause flag.
 * @param showConfig Runtime UI config.
 * @returns Resolved pause flag.
 */
export function resolveDefaultPauseCoveredUIForm(showConfig: Pick<UIShowConfig, "defaultPauseCoveredUIForm" | "modalPolicy">): boolean {
    if (showConfig.defaultPauseCoveredUIForm != null) {
        return showConfig.defaultPauseCoveredUIForm;
    }

    return showConfig.modalPolicy?.pauseBelow ?? false;
}

/**
 * Normalize a UI show config into a runtime-ready config.
 * @param showConfig Base show config.
 * @param overrides Runtime overrides.
 * @returns Normalized runtime config.
 */
export function normalizeUIShowConfig(
    showConfig: UIShowConfig,
    overrides?: {
        layer?: UILayerName;
        maskPolicy?: Partial<UIMaskPolicy>;
        modalPolicy?: Partial<UIModalPolicy>;
        closePolicy?: Partial<UIClosePolicy>;
        runtimeFeatures?: Partial<UIRuntimeFeatures>;
        defaultPauseCoveredUIForm?: boolean;
    }
): UIShowConfig {
    const resolvedLayer = resolveUILayerName(overrides?.layer ?? showConfig.layer, showConfig.uiKind);
    const resolvedKind = resolveUIKind(showConfig.uiKind, resolvedLayer);
    const maskPolicy = mergeMaskPolicy(getDefaultUIMaskPolicy(resolvedKind, resolvedLayer), showConfig.maskPolicy, overrides?.maskPolicy);
    const modalPolicy = mergeModalPolicy(getDefaultUIModalPolicy(resolvedKind, resolvedLayer), showConfig.modalPolicy, overrides?.modalPolicy);
    const closePolicy = mergeClosePolicy(getDefaultUIClosePolicy(resolvedKind, resolvedLayer), showConfig.closePolicy, overrides?.closePolicy);
    const runtimeFeatures = mergeRuntimeFeatures(
        getDefaultUIRuntimeFeatures(resolvedKind, resolvedLayer),
        showConfig.runtimeFeatures,
        overrides?.runtimeFeatures
    );

    const normalized: UIShowConfig = {
        bundleName: showConfig.bundleName,
        prefabPath: showConfig.prefabPath,
        uiKind: resolvedKind,
        layer: resolvedLayer,
        maskPolicy,
        modalPolicy,
        closePolicy,
        runtimeFeatures
    };

    normalized.defaultPauseCoveredUIForm = overrides?.defaultPauseCoveredUIForm
        ?? resolveDefaultPauseCoveredUIForm({
            defaultPauseCoveredUIForm: showConfig.defaultPauseCoveredUIForm,
            modalPolicy
        });

    return normalized;
}

function mergeMaskPolicy(
    defaults?: UIMaskPolicy,
    config?: UIMaskPolicy,
    overrides?: Partial<UIMaskPolicy>
): UIMaskPolicy | undefined {
    const merged = {
        ...cloneUIMaskPolicy(defaults),
        ...cloneUIMaskPolicy(config),
        ...(overrides ? { ...overrides } : undefined)
    };

    return Object.keys(merged).length > 0 ? merged : undefined;
}

function mergeModalPolicy(
    defaults?: UIModalPolicy,
    config?: UIModalPolicy,
    overrides?: Partial<UIModalPolicy>
): UIModalPolicy | undefined {
    const merged = {
        ...cloneUIModalPolicy(defaults),
        ...cloneUIModalPolicy(config),
        ...(overrides ? { ...overrides } : undefined)
    };

    if (overrides?.affectLayers) {
        merged.affectLayers = [...overrides.affectLayers];
    }

    return Object.keys(merged).length > 0 ? merged : undefined;
}

function mergeClosePolicy(
    defaults?: UIClosePolicy,
    config?: UIClosePolicy,
    overrides?: Partial<UIClosePolicy>
): UIClosePolicy | undefined {
    const merged = {
        ...cloneUIClosePolicy(defaults),
        ...cloneUIClosePolicy(config),
        ...(overrides ? { ...overrides } : undefined)
    };

    return Object.keys(merged).length > 0 ? merged : undefined;
}

function mergeRuntimeFeatures(
    defaults?: UIRuntimeFeatures,
    config?: UIRuntimeFeatures,
    overrides?: Partial<UIRuntimeFeatures>
): UIRuntimeFeatures | undefined {
    const merged = {
        ...cloneUIRuntimeFeatures(defaults),
        ...cloneUIRuntimeFeatures(config),
        ...(overrides ? { ...overrides } : undefined)
    };

    return Object.keys(merged).length > 0 ? merged : undefined;
}
