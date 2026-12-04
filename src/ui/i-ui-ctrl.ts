import { IUIGroup } from "./i-ui-group";

/*
 * @Author: Feeling
 * @Date: 2025-03-24 18:28:13
 * @LastEditTime: 2026-04-09
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\ui\i-ui-ctrl.ts
 * @Description: UI controller contract.
 */

/**
 * UI 控制器接口。
 */
export interface IUICtrl {
    /**
     * 获取运行时 UI 编号。
     * @returns UI 唯一编号。
     */
    get UIID(): number;

    /**
     * 获取运行时资源缓存键。
     * @returns UI 资源缓存键。
     */
    get uiCtrlAssetName(): string;

    /**
     * 获取宿主层 UI 句柄。
     * @returns 宿主对象。
     */
    get uiHandler(): Object;

    /**
     * 获取所属 UI 分组。
     * @returns UI 分组实例。
     */
    get uiGroup(): IUIGroup;

    /**
     * 获取组内深度。
     * @returns 当前组内深度。
     */
    get depthInGroup(): number;

    /**
     * 获取同组覆盖时是否暂停（保留历史拼写兼容）。
     * @deprecated 请优先实现或读取 `pauseCoveredUICtrl`。
     * @returns 是否暂停被覆盖界面。
     */
    get pauseCoverdUICtrl(): boolean;

    /**
     * 获取同组覆盖时是否暂停。
     * @returns 是否暂停被覆盖界面。
     */
    readonly pauseCoveredUICtrl?: boolean;

    /**
     * 首次创建后初始化控制器。
     * @param UIID 运行时 UI 编号。
     * @param uiCtrlAssetName 运行时资源缓存键。
     * @param uiGroup 所属 UI 分组。
     * @param pauseCoverdUiCtrl 同组覆盖时是否暂停。
     * @param isNewInstance 是否为新实例。
     * @param userData 打开时透传数据。
     */
    onInit(UIID: number, uiCtrlAssetName: string, uiGroup: IUIGroup, pauseCoverdUiCtrl: boolean, isNewInstance: boolean, userData: Object): void;

    /**
     * UI 显示时回调。
     * @param userData 打开时透传数据。
     */
    onShow(userData?: Object): void;

    /**
     * UI 回收到对象池时回调。
     */
    onRecycle(): void;

    /**
     * UI 关闭时回调。
     * @param isShutdown 是否处于框架关闭流程。
     * @param userData 关闭时透传数据。
     */
    onClose(isShutdown: boolean, userData?: Object): void;

    /**
     * 同组堆叠暂停时回调。
     */
    onPause(): void;

    /**
     * 同组堆叠恢复时回调。
     */
    onResume(): void;

    /**
     * 同组堆叠覆盖时回调。
     */
    onCover(): void;

    /**
     * 同组堆叠取消覆盖时回调。
     */
    onUncover(): void;

    /**
     * 成为当前激活界面时回调。
     * @param userData 激活时透传数据。
     */
    onActive(userData?: Object): void;

    /**
     * 每帧更新回调。
     * @param elapseSeconds 逻辑帧增量。
     * @param realElapseSec 真实时间增量。
     */
    onUpdate(elapseSeconds: number, realElapseSec: number): void;

    /**
     * 深度变化时回调。
     * @param uiGroupDepth 分组深度。
     * @param depthInGroup 组内深度。
     */
    onDepthChanged(uiGroupDepth: number, depthInGroup: number): void;

    /**
     * 被跨组 modal 覆盖时回调。
     * @param reason 当前 modal 调度结果。
     */
    onCoveredByModal?(reason?: unknown): void;

    /**
     * 跨组 modal 解除覆盖时回调。
     * @param reason 当前 modal 调度结果。
     */
    onUncoveredByModal?(reason?: unknown): void;

    /**
     * 需要暂停重特效时回调。
     */
    onSuspendHeavyEffects?(): void;

    /**
     * 允许恢复重特效时回调。
     */
    onResumeHeavyEffects?(): void;

    /**
     * 成功进入 freeze 会话时回调。
     * 该生命周期独立于 `onCoveredByModal` / `onPause` / `onSuspendHeavyEffects`。
     * @param session 当前 freeze 会话句柄。
     */
    onFreezeStart?(session?: unknown): void;

    /**
     * freeze 会话结束时回调。
     * 该生命周期独立于 `onUncoveredByModal` / `onResume` / `onResumeHeavyEffects`。
     * @param session 刚结束的 freeze 会话句柄。
     */
    onFreezeEnd?(session?: unknown): void;
}
