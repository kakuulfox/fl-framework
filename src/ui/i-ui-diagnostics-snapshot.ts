import { UIDuplicateOpenPolicy, UIKind, UILayerName, UINavigationIntent } from "./ui-show-config";

/**
 * UI 分组诊断信息。
 */
export interface IUIDiagnosticsGroupInfo {
    /**
     * 分组名称。
     */
    readonly name: string;

    /**
     * 分组深度。
     */
    readonly depth: number;

    /**
     * 分组是否暂停。
     */
    readonly pause: boolean;

    /**
     * 分组内已加载 UI 数量。
     */
    readonly uiCtrlCount: number;

    /**
     * 当前栈顶 UI 编号。
     */
    readonly currentUIId: number | null;

    /**
     * 当前栈顶 UI 资源名。
     */
    readonly currentAssetName: string | null;
}

/**
 * 已加载 UI 诊断信息。
 */
export interface IUIDiagnosticsCtrlInfo {
    /**
     * UI 运行时编号。
     */
    readonly uiId: number;

    /**
     * 创建该运行时实例的 UI 配置编号。
     */
    readonly sourceUIId: number;

    /**
     * UI 资源名。
     */
    readonly assetName: string;

    /**
     * 所属分组名称。
     */
    readonly groupName: string;

    /**
     * 组内深度。
     */
    readonly depthInGroup: number;

    /**
     * 同组覆盖时是否暂停下层 UI。
     */
    readonly pauseCoveredUICtrl: boolean;

    /**
     * 当前是否被同组栈覆盖。
     */
    readonly covered: boolean;

    /**
     * 当前是否被同组栈暂停。
     */
    readonly paused: boolean;

    /**
     * 当前是否被跨层 modal 覆盖。
     */
    readonly coveredByModal: boolean;

    /**
     * 当前是否被要求暂停重特效。
     */
    readonly heavyEffectsSuspended: boolean;
}

/**
 * UI 导航诊断条目。
 */
export interface IUIDiagnosticsNavigationEntry {
    /**
     * UI 运行时编号。
     */
    readonly uiId: number;

    /**
     * 创建该运行时实例的 UI 配置编号。
     */
    readonly sourceUIId: number;

    /**
     * UI 资源名。
     */
    readonly assetName: string;

    /**
     * 所属分组名称。
     */
    readonly groupName: string;

    /**
     * 所属分组深度。
     */
    readonly groupDepth: number;

    /**
     * 运行时层级。
     */
    readonly layer: UILayerName | null;

    /**
     * 语义化 UI 类型。
     */
    readonly uiKind: UIKind | null;

    /**
     * 业务路由键。
     */
    readonly routeKey: string | null;

    /**
     * 打开意图。
     */
    readonly intent: UINavigationIntent | null;

    /**
     * 重复打开策略。
     */
    readonly duplicatePolicy: UIDuplicateOpenPolicy | null;

    /**
     * 弹窗优先级。
     */
    readonly popupPriority: number | null;

    /**
     * 弹窗合并键。
     */
    readonly popupMergeKey: string | null;

    /**
     * 弹窗互斥组。
     */
    readonly popupMutexGroup: string | null;

    /**
     * 当前弹窗是否由弹窗调度器管理。
     */
    readonly popupQueued: boolean;

    /**
     * 弹窗调度队列请求编号。
     */
    readonly popupQueueId: number | null;

    /**
     * 弹窗进入队列的时间戳。
     */
    readonly popupEnqueuedAt: number | null;

    /**
     * 弹窗队列请求过期时间戳。
     */
    readonly popupExpiresAt: number | null;

    /**
     * 是否允许中断同互斥组内优先级更低的弹窗。
     */
    readonly popupInterruptLowerPriority: boolean;

    /**
     * 组内深度。
     */
    readonly depthInGroup: number;

    /**
     * 打开顺序，数值越大越新。
     */
    readonly openOrder: number;

    /**
     * 是否为所在分组栈顶。
     */
    readonly topInGroup: boolean;
}

/**
 * UI 模块诊断快照。
 */
export interface IUIDiagnosticsSnapshot {
    /**
     * 当前 UI 分组数量。
     */
    readonly uiGroupCount: number;

    /**
     * 当前已加载 UI 数量。
     */
    readonly loadedUICtrlCount: number;

    /**
     * 当前正在加载的 UI 数量。
     */
    readonly loadingUICtrlCount: number;

    /**
     * 当前等待加载完成后立即关闭的 UI 数量。
     */
    readonly releaseOnLoadUICtrlCount: number;

    /**
     * 是否已注入 freeze 后端。
     */
    readonly freezeBackendReady: boolean;

    /**
     * 分组诊断列表。
     */
    readonly groups: IUIDiagnosticsGroupInfo[];

    /**
     * 已加载 UI 诊断列表。
     */
    readonly loadedUICtrls: IUIDiagnosticsCtrlInfo[];

    /**
     * 按视觉层级和打开顺序排序的导航栈。
     */
    readonly navigationStack: IUIDiagnosticsNavigationEntry[];

    /**
     * 页面栈，栈顶排在前面。
     */
    readonly pageStack: IUIDiagnosticsNavigationEntry[];

    /**
     * HUD 栈，栈顶排在前面。
     */
    readonly hudStack: IUIDiagnosticsNavigationEntry[];

    /**
     * 弹窗栈，栈顶排在前面。
     */
    readonly popupStack: IUIDiagnosticsNavigationEntry[];

    /**
     * 覆盖层栈，栈顶排在前面。
     */
    readonly overlayStack: IUIDiagnosticsNavigationEntry[];

    /**
     * Toast 栈，栈顶排在前面。
     */
    readonly toastStack: IUIDiagnosticsNavigationEntry[];

    /**
     * 当前等待调度的弹窗请求列表。
     */
    readonly popupQueue: IUIDiagnosticsNavigationEntry[];

    /**
     * 正在加载的 UI 编号列表。
     */
    readonly loadingUIIds: number[];

    /**
     * 等待加载完成后立即关闭的 UI 编号列表。
     */
    readonly releaseOnLoadUIIds: number[];
}
