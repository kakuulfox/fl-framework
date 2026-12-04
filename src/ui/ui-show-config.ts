/*
 * @Author: Feeling
 * @Date: 2025-06-12 10:05:29
 * @LastEditTime: 2026-04-09
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\ui\ui-show-config.ts
 * @Description: UI 显示配置协议。
 */

/**
 * 商业 UI 运行时使用的语义化 UI 类型。
 */
export enum UIKind {
    Page = 1,
    HUD = 2,
    Popup = 3,
    Overlay = 4,
    Toast = 5
}

/**
 * 标准化商业 UI 层级名称。
 */
export enum UILayerName {
    Page = 1,
    HUD = 2,
    Popup = 3,
    Overlay = 4,
    Toast = 5
}

/**
 * UI 打开意图。
 */
export enum UINavigationIntent {
    Auto = 1,
    Push = 2,
    Replace = 3,
    Popup = 4,
    Overlay = 5,
    Toast = 6
}

/**
 * 重复打开同一个 UIID 时的处理策略。
 */
export enum UIDuplicateOpenPolicy {
    Reject = 1,
    FocusExisting = 2,
    ReplaceExisting = 3,
    StackNew = 4
}

/**
 * 从底到顶的 UI 层级顺序。
 */
export const UI_LAYER_ORDER: readonly UILayerName[] = [
    UILayerName.Page,
    UILayerName.HUD,
    UILayerName.Popup,
    UILayerName.Overlay,
    UILayerName.Toast
];

const UI_LAYER_GROUP_NAME_BY_LAYER: Record<UILayerName, string> = {
    [UILayerName.Page]: "Page",
    [UILayerName.HUD]: "HUD",
    [UILayerName.Popup]: "Popup",
    [UILayerName.Overlay]: "Overlay",
    [UILayerName.Toast]: "Toast"
};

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
     * 预留给未来隐藏下层界面的能力。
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
     * 是否允许遮罩、返回键、关闭按钮等用户入口关闭。
     */
    allowUserClose?: boolean;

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
 * UI 导航策略。
 */
export interface UINavigationPolicy {
    /**
     * 业务路由键，用于诊断、返回栈和未来路由恢复。
     */
    routeKey?: string;

    /**
     * 本次 UI 在导航系统中的打开意图。
     */
    intent?: UINavigationIntent;

    /**
     * 重复打开同一个 UIID 时的处理策略。
     */
    duplicatePolicy?: UIDuplicateOpenPolicy;

    /**
     * 弹窗优先级，数值越大越靠前。
     */
    popupPriority?: number;

    /**
     * 弹窗合并键，相同合并键可用于未来队列聚合。
     */
    popupMergeKey?: string;

    /**
     * 弹窗互斥组，相同互斥组可用于未来队列互斥。
     */
    popupMutexGroup?: string;

    /**
     * 弹窗请求是否进入运行时弹窗调度器。
     * Popup 类型默认开启。
     */
    popupQueue?: boolean;

    /**
     * 弹窗排队过期时间，单位毫秒。
     * `0` 或未配置表示排队期间不过期。
     */
    popupExpireMs?: number;

    /**
     * 是否允许关闭同互斥组内当前可见的低优先级弹窗。
     */
    popupInterruptLowerPriority?: boolean;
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
    uiKind: UIKind;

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
     * UI 导航策略配置。
     */
    navigationPolicy?: UINavigationPolicy;

    /**
     * 是否暂停被覆盖界面。
     */
    pauseCovered?: boolean;
}

const UI_LAYER_BY_KIND: Record<UIKind, UILayerName> = {
    [UIKind.Page]: UILayerName.Page,
    [UIKind.HUD]: UILayerName.HUD,
    [UIKind.Popup]: UILayerName.Popup,
    [UIKind.Overlay]: UILayerName.Overlay,
    [UIKind.Toast]: UILayerName.Toast
};

const UI_KIND_BY_LAYER: Record<UILayerName, UIKind> = {
    [UILayerName.Page]: UIKind.Page,
    [UILayerName.HUD]: UIKind.HUD,
    [UILayerName.Popup]: UIKind.Popup,
    [UILayerName.Overlay]: UIKind.Overlay,
    [UILayerName.Toast]: UIKind.Toast
};

const DEFAULT_MASK_POLICY_BY_KIND: Partial<Record<UIKind, UIMaskPolicy>> = {
    [UIKind.Popup]: {
        enabled: true,
        opacity: 180,
        color: "#000000",
        blockInput: true
    },
    [UIKind.Overlay]: {
        enabled: true,
        opacity: 160,
        color: "#000000",
        blockInput: true
    }
};

const DEFAULT_MODAL_POLICY_BY_KIND: Partial<Record<UIKind, UIModalPolicy>> = {
    [UIKind.Page]: {
        enabled: false,
        affectLayers: []
    },
    [UIKind.HUD]: {
        enabled: false,
        affectLayers: []
    },
    [UIKind.Popup]: {
        enabled: true,
        affectLayers: [UILayerName.Page, UILayerName.HUD],
        pauseBelow: true,
        suspendHeavyEffectsBelow: true,
        freezeBelow: true
    },
    [UIKind.Overlay]: {
        enabled: true,
        affectLayers: [UILayerName.Page, UILayerName.HUD, UILayerName.Popup],
        pauseBelow: true,
        suspendHeavyEffectsBelow: false,
        freezeBelow: true
    },
    [UIKind.Toast]: {
        enabled: false,
        affectLayers: []
    }
};

const DEFAULT_CLOSE_POLICY_BY_KIND: Partial<Record<UIKind, UIClosePolicy>> = {
    [UIKind.Page]: {
        allowUserClose: false,
        closeOnBackKey: false,
        closeOnEscapeKey: false,
        closeOnMaskTap: false
    },
    [UIKind.HUD]: {
        allowUserClose: false,
        closeOnBackKey: false,
        closeOnEscapeKey: false,
        closeOnMaskTap: false
    },
    [UIKind.Popup]: {
        allowUserClose: true,
        closeOnBackKey: true,
        closeOnEscapeKey: true,
        closeOnMaskTap: true
    },
    [UIKind.Overlay]: {
        allowUserClose: true,
        closeOnBackKey: true,
        closeOnEscapeKey: true,
        closeOnMaskTap: true
    },
    [UIKind.Toast]: {
        allowUserClose: false,
        closeOnBackKey: false,
        closeOnEscapeKey: false,
        closeOnMaskTap: false
    }
};

const DEFAULT_RUNTIME_FEATURES_BY_KIND: Partial<Record<UIKind, UIRuntimeFeatures>> = {
    [UIKind.Page]: {
        allowStack: false,
        keepAliveWhenCovered: false,
        consumeInput: true
    },
    [UIKind.HUD]: {
        persistent: true,
        allowStack: false,
        keepAliveWhenCovered: true,
        consumeInput: false
    },
    [UIKind.Popup]: {
        allowStack: true,
        consumeInput: true
    },
    [UIKind.Overlay]: {
        allowStack: true,
        consumeInput: true
    },
    [UIKind.Toast]: {
        allowStack: true,
        keepAliveWhenCovered: true,
        consumeInput: false
    }
};

const DEFAULT_NAVIGATION_POLICY_BY_KIND: Partial<Record<UIKind, UINavigationPolicy>> = {
    [UIKind.Page]: {
        intent: UINavigationIntent.Push,
        duplicatePolicy: UIDuplicateOpenPolicy.Reject
    },
    [UIKind.HUD]: {
        intent: UINavigationIntent.Overlay,
        duplicatePolicy: UIDuplicateOpenPolicy.Reject
    },
    [UIKind.Popup]: {
        intent: UINavigationIntent.Popup,
        duplicatePolicy: UIDuplicateOpenPolicy.Reject,
        popupPriority: 0,
        popupQueue: true
    },
    [UIKind.Overlay]: {
        intent: UINavigationIntent.Overlay,
        duplicatePolicy: UIDuplicateOpenPolicy.Reject
    },
    [UIKind.Toast]: {
        intent: UINavigationIntent.Toast,
        duplicatePolicy: UIDuplicateOpenPolicy.Reject
    }
};

/**
 * 根据显式层级或语义类型解析 UI 层级名称。
 * @param layer 显式配置的层级。
 * @param uiKind 语义化 UI 类型。
 * @returns 解析后的层级名称。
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
 * 根据显式类型或目标层级解析语义化 UI 类型。
 * @param uiKind 显式配置的 UI 类型。
 * @param layer 目标层级。
 * @returns 解析后的语义化 UI 类型。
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
 * 获取层级对应的标准 UI 组名。
 * @param layer UI 层级。
 * @returns 对应 UI 组名；未知层级返回 `undefined`。
 */
export function getUILayerGroupName(layer?: UILayerName | null): string | undefined {
    return layer ? UI_LAYER_GROUP_NAME_BY_LAYER[layer] : undefined;
}

/**
 * 从 UI 组名解析标准层级。
 * @param name UI 组名。
 * @returns 对应 UI 层级；非标准组名返回 `undefined`。
 */
export function parseUILayerName(name?: string | null): UILayerName | undefined {
    switch (name) {
        case "Page":
            return UILayerName.Page;
        case "HUD":
            return UILayerName.HUD;
        case "Popup":
            return UILayerName.Popup;
        case "Overlay":
            return UILayerName.Overlay;
        case "Toast":
            return UILayerName.Toast;
        default:
            return undefined;
    }
}

/**
 * 克隆遮罩策略。
 * @param policy 源策略。
 * @returns 克隆后的策略；没有输入时返回 `undefined`。
 */
export function cloneUIMaskPolicy(policy?: UIMaskPolicy): UIMaskPolicy | undefined {
    return policy ? { ...policy } : undefined;
}

/**
 * 克隆模态策略。
 * @param policy 源策略。
 * @returns 克隆后的策略；没有输入时返回 `undefined`。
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
 * 克隆关闭策略。
 * @param policy 源策略。
 * @returns 克隆后的策略；没有输入时返回 `undefined`。
 */
export function cloneUIClosePolicy(policy?: UIClosePolicy): UIClosePolicy | undefined {
    return policy ? { ...policy } : undefined;
}

/**
 * 克隆运行时特性开关。
 * @param features 源特性配置。
 * @returns 克隆后的特性配置；没有输入时返回 `undefined`。
 */
export function cloneUIRuntimeFeatures(features?: UIRuntimeFeatures): UIRuntimeFeatures | undefined {
    return features ? { ...features } : undefined;
}

/**
 * 克隆导航策略。
 * @param policy 源策略。
 * @returns 克隆后的策略；没有输入时返回 `undefined`。
 */
export function cloneUINavigationPolicy(policy?: UINavigationPolicy): UINavigationPolicy | undefined {
    return policy ? { ...policy } : undefined;
}

/**
 * 根据语义类型或层级获取默认遮罩策略。
 * @param uiKind 语义化 UI 类型。
 * @param layer 目标层级。
 * @returns 默认遮罩策略。
 */
export function getDefaultUIMaskPolicy(uiKind?: UIKind, layer?: UILayerName): UIMaskPolicy | undefined {
    const resolved = resolveUIKind(uiKind, layer);
    return resolved ? cloneUIMaskPolicy(DEFAULT_MASK_POLICY_BY_KIND[resolved]) : undefined;
}

/**
 * 根据语义类型或层级获取默认模态策略。
 * @param uiKind 语义化 UI 类型。
 * @param layer 目标层级。
 * @returns 默认模态策略。
 */
export function getDefaultUIModalPolicy(uiKind?: UIKind, layer?: UILayerName): UIModalPolicy | undefined {
    const resolved = resolveUIKind(uiKind, layer);
    return resolved ? cloneUIModalPolicy(DEFAULT_MODAL_POLICY_BY_KIND[resolved]) : undefined;
}

/**
 * 根据语义类型或层级获取默认关闭策略。
 * @param uiKind 语义化 UI 类型。
 * @param layer 目标层级。
 * @returns 默认关闭策略。
 */
export function getDefaultUIClosePolicy(uiKind?: UIKind, layer?: UILayerName): UIClosePolicy | undefined {
    const resolved = resolveUIKind(uiKind, layer);
    return resolved ? cloneUIClosePolicy(DEFAULT_CLOSE_POLICY_BY_KIND[resolved]) : undefined;
}

/**
 * 根据语义类型或层级获取默认运行时特性开关。
 * @param uiKind 语义化 UI 类型。
 * @param layer 目标层级。
 * @returns 默认运行时特性开关。
 */
export function getDefaultUIRuntimeFeatures(uiKind?: UIKind, layer?: UILayerName): UIRuntimeFeatures | undefined {
    const resolved = resolveUIKind(uiKind, layer);
    return resolved ? cloneUIRuntimeFeatures(DEFAULT_RUNTIME_FEATURES_BY_KIND[resolved]) : undefined;
}

/**
 * 根据语义类型或层级获取默认导航策略。
 * @param uiKind 语义化 UI 类型。
 * @param layer 目标层级。
 * @returns 默认导航策略。
 */
export function getDefaultUINavigationPolicy(uiKind?: UIKind, layer?: UILayerName): UINavigationPolicy | undefined {
    const resolved = resolveUIKind(uiKind, layer);
    return resolved ? cloneUINavigationPolicy(DEFAULT_NAVIGATION_POLICY_BY_KIND[resolved]) : undefined;
}

/**
 * 解析兼容旧同组覆盖逻辑的默认暂停标记。
 * @param showConfig 运行时 UI 配置。
 * @returns 解析后的暂停标记。
 */
export function resolvePauseCoveredUICtrl(showConfig: Pick<UIShowConfig, "pauseCovered" | "modalPolicy">): boolean {
    if (showConfig.pauseCovered != null) {
        return showConfig.pauseCovered;
    }

    return showConfig.modalPolicy?.pauseBelow ?? false;
}

/**
 * 将 UI 显示配置标准化为运行时可直接使用的配置。
 * @param showConfig 基础显示配置。
 * @param overrides 运行时覆盖配置。
 * @returns 标准化后的运行时配置。
 */
export function normalizeUIShowConfig(
    showConfig: UIShowConfig,
    overrides?: {
        layer?: UILayerName;
        maskPolicy?: Partial<UIMaskPolicy>;
        modalPolicy?: Partial<UIModalPolicy>;
        closePolicy?: Partial<UIClosePolicy>;
        runtimeFeatures?: Partial<UIRuntimeFeatures>;
        navigationPolicy?: Partial<UINavigationPolicy>;
        pauseCovered?: boolean;
    }
): UIShowConfig {
    const resolvedLayer = resolveUILayerName(overrides?.layer ?? showConfig.layer, showConfig.uiKind);
    const resolvedKind = resolveUIKind(showConfig.uiKind, resolvedLayer);
    if (!resolvedKind) {
        throw new Error("UIShowConfig.uiKind is required.");
    }
    const maskPolicy = mergeMaskPolicy(getDefaultUIMaskPolicy(resolvedKind, resolvedLayer), showConfig.maskPolicy, overrides?.maskPolicy);
    const modalPolicy = mergeModalPolicy(getDefaultUIModalPolicy(resolvedKind, resolvedLayer), showConfig.modalPolicy, overrides?.modalPolicy);
    const closePolicy = mergeClosePolicy(getDefaultUIClosePolicy(resolvedKind, resolvedLayer), showConfig.closePolicy, overrides?.closePolicy);
    const runtimeFeatures = mergeRuntimeFeatures(
        getDefaultUIRuntimeFeatures(resolvedKind, resolvedLayer),
        showConfig.runtimeFeatures,
        overrides?.runtimeFeatures
    );
    const navigationPolicy = mergeNavigationPolicy(
        getDefaultUINavigationPolicy(resolvedKind, resolvedLayer),
        showConfig.navigationPolicy,
        overrides?.navigationPolicy
    );

    const normalized: UIShowConfig = {
        bundleName: showConfig.bundleName,
        prefabPath: showConfig.prefabPath,
        uiKind: resolvedKind,
        layer: resolvedLayer,
        maskPolicy,
        modalPolicy,
        closePolicy,
        runtimeFeatures,
        navigationPolicy
    };

    normalized.pauseCovered = overrides?.pauseCovered
        ?? resolvePauseCoveredUICtrl({
            pauseCovered: showConfig.pauseCovered,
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

function mergeNavigationPolicy(
    defaults?: UINavigationPolicy,
    config?: UINavigationPolicy,
    overrides?: Partial<UINavigationPolicy>
): UINavigationPolicy | undefined {
    const merged = {
        ...cloneUINavigationPolicy(defaults),
        ...cloneUINavigationPolicy(config),
        ...(overrides ? { ...overrides } : undefined)
    };

    return Object.keys(merged).length > 0 ? merged : undefined;
}
