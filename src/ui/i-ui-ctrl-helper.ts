import { IUICtrl } from "./i-ui-ctrl";
import { IUIGroup } from "./i-ui-group";
import {
    UIClosePolicy,
    UIKind,
    UILayerName,
    UIMaskPolicy,
    UIModalPolicy,
    UINavigationPolicy,
    UIRuntimeFeatures,
    UIShowConfig
} from "./ui-show-config";

/*
 * @Author: Feeling
 * @Date: 2025-03-25 09:41:00
 * @LastEditTime: 2026-04-09
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\ui\i-ui-ctrl-helper.ts
 * @Description: UI controller helper interface.
 */

/**
 * UI 控制器创建上下文。
 */
export interface IUICtrlCreateContext {
    /**
     * UI 运行时编号。
     */
    UIID: number;

    /**
     * 创建该运行时实例的 UI 配置编号。
     * 当同一配置以多实例堆叠方式打开时，该值与运行时 `UIID` 不同。
     */
    sourceUIID?: number;

    /**
     * UI 运行时资源缓存键。
     */
    uiCtrlAssetName: string;

    /**
     * 资源所在 bundle 名称。
     */
    bundleName: string;

    /**
     * 资源 prefab 路径。
     */
    prefabPath: string;

    /**
     * 语义化 UI 类型。
     */
    uiKind?: UIKind;

    /**
     * 语义化 UI 层级。
     */
    layer?: UILayerName;

    /**
     * 运行时遮罩策略。
     */
    maskPolicy?: UIMaskPolicy;

    /**
     * 运行时 modal 策略。
     */
    modalPolicy?: UIModalPolicy;

    /**
     * 运行时关闭策略。
     */
    closePolicy?: UIClosePolicy;

    /**
     * 运行时特性开关。
     */
    runtimeFeatures?: UIRuntimeFeatures;

    /**
     * 运行时导航策略。
     */
    navigationPolicy?: UINavigationPolicy;
}

/**
 * UI 控制器辅助器接口。
 */
export interface IUICtrlHelper {
    /**
     * 根据已加载资产实例化宿主层 UI 对象。
     * @param uiCtrlAsset 已加载 UI 资产。
     * @returns 宿主层实例对象。
     */
    instantiateUICtrl(uiCtrlAsset: Object): Object;

    /**
     * 根据宿主实例创建框架 UI 控制器。
     * @param uiCtrlInstance 宿主层 UI 实例。
     * @param uiGroup 所属 UI 分组。
     * @param userData 打开时透传数据。
     * @param context 运行时创建上下文。
     * @returns 创建出的 UI 控制器。
     */
    createUICtrl(uiCtrlInstance: Object, uiGroup: IUIGroup, userData: Object, context?: IUICtrlCreateContext): IUICtrl;

    /**
     * 释放 UI 控制器宿主对象。
     * @param uiCtrlAsset 源 UI 资产。
     * @param uiCtrlInstance 宿主层 UI 实例。
     */
    releaseUICtrl(uiCtrlAsset: Object, uiCtrlInstance: Object): void;

    /**
     * 根据 UIID 获取显示配置。
     * @param UIID UI 运行时编号。
     * @returns UI 显示配置。
     */
    getUICtrlShowConfig(UIID: number): UIShowConfig;
}
