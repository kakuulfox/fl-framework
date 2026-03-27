import { IUICtrl } from "./i-ui-ctrl";
import { IUIGroup } from "./i-ui-group";
import { UIShowConfig } from "./ui-show-config";

/*
 * @Author: Feeling
 * @Date: 2025-03-25 09:41:00
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\ui\i-ui-ctrl-helper.ts
 * @Description: 界面辅助器接口。
 */

/**
 * UI 控制器创建上下文。
 */
export interface IUICtrlCreateContext {
    /**
     * UI 控制器唯一编号。
     */
    UIID: number;

    /**
     * UI 控制器资源名（框架内部缓存键）。
     */
    uiCtrlAssetName: string;

    /**
     * 资源所属 bundle 名称。
     */
    bundleName: string;

    /**
     * 预制体路径。
     */
    prefabPath: string;
}

/**
 * 界面控制器辅助器接口。
 */
export interface IUICtrlHelper {

    /**
     * 执行 instantiate 界面控制器。
     * @param uiCtrlAssetName UI 控制器资源对象。
     * @returns 创建后的实例对象。
     */
    instantiateUICtrl(uiCtrlAssetName: Object): Object;

    /**
     * 创建界面控制器。
     * @param uiCtrlInstance 界面实例对象。
     * @param uiGroup UI 分组。
     * @param userData 用户自定义数据。
     * @param context 创建上下文，包含 UIID 与资源信息。
     * @returns 创建完成的界面控制器。
     */
    createUICtrl(uiCtrlInstance: Object, uiGroup: IUIGroup, userData: Object, context?: IUICtrlCreateContext): IUICtrl;


    /**
     * 执行 release 界面控制器。
     * @param uiCtrlAsset UI 控制器资源。
     * @param uiCtrlInstance 界面实例对象。
     */
    releaseUICtrl(uiCtrlAsset: Object, uiCtrlInstance: Object): void;


    /**
     * 获取界面显示配置。
     * @param UIID 界面编号。
     * @returns 界面显示配置对象。
     */
    getUICtrlShowConfig(UIID: number): UIShowConfig
}
