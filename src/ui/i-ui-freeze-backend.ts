import { IUICtrl } from "./i-ui-ctrl";
import { UIModalLayerState } from "./ui-modal-coordinator";
import { UILayerName } from "./ui-show-config";

/**
 * UI freeze 运行模式。
 */
export type UIFreezeMode = "none" | "screenshot";

/**
 * 单次 freeze 请求对应的后端能力快照。
 */
export interface UIFreezeCapability {
    /**
     * 当前后端是否能够处理这次 freeze 请求。
     */
    supported: boolean;

    /**
     * 当前请求选中的 freeze 模式。
     */
    mode: UIFreezeMode;

    /**
     * 当前请求被拒绝时的可选诊断原因。
     */
    reason?: string;
}

/**
 * 由 UI 运行时传入宿主后端的 freeze 请求。
 */
export interface UIFreezeRequest {
    /**
     * 稳定的运行时 freeze 会话键。
     */
    sessionKey: string;

    /**
     * 可能进入 freeze 的目标 UI 控制器。
     */
    uiCtrl: IUICtrl;

    /**
     * 当前目标 UI 所在层级。
     */
    targetLayer: UILayerName;

    /**
     * 触发本次 freeze 的上层 modal 来源层级列表。
     */
    sourceLayers: ReadonlyArray<UILayerName>;

    /**
     * 目标层级对应的完整 modal 状态快照。
     */
    modalState?: Readonly<UIModalLayerState> | null;
}

/**
 * 由后端持有的 freeze 会话句柄。
 * 框架层只依赖这份抽象协议，不依赖具体引擎对象。
 */
export interface UIFreezeSession {
    /**
     * 与来源请求一致的会话键。
     */
    readonly sessionKey: string;

    /**
     * 当前会话实际启用的 freeze 模式。
     */
    readonly mode: Exclude<UIFreezeMode, "none">;

    /**
     * 当前 freeze 会话绑定的目标 UI 控制器。
     */
    readonly uiCtrl: IUICtrl;

    /**
     * 当前 freeze 会话绑定的目标层级。
     */
    readonly targetLayer: UILayerName;
}

/**
 * 宿主引擎侧的 freeze 后端协议。
 * UI 运行时通过它探测能力、创建会话并回收 freeze 资源。
 */
export interface IUIFreezeBackend {
    /**
     * 检查后端是否可以处理当前 freeze 请求。
     * 返回 `supported: false` 时应视为能力不可用，而不是错误。
     * @param request 运行时 freeze 请求。
     * @returns 当前请求对应的后端能力快照。
     */
    getCapability(request: Readonly<UIFreezeRequest>): UIFreezeCapability;

    /**
     * 尝试为当前请求创建 freeze 会话。
     * 返回 `null` 表示本次请求应平滑回退到常规 modal 路径。
     * @param request 运行时 freeze 请求。
     * @returns 创建成功后的 freeze 会话句柄。
     */
    createSession(request: Readonly<UIFreezeRequest>): UIFreezeSession | Promise<UIFreezeSession | null> | null;

    /**
     * 释放一个已经创建完成的 freeze 会话。
     * @param session 需要释放的 freeze 会话句柄。
     * @returns 回收完成后的结果；同步实现可不返回值。
     */
    releaseSession(session: UIFreezeSession): void | Promise<void>;
}
