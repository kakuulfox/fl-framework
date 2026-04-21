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
     * 正在加载的 UI 编号列表。
     */
    readonly loadingUIIds: number[];

    /**
     * 等待加载完成后立即关闭的 UI 编号列表。
     */
    readonly releaseOnLoadUIIds: number[];
}
