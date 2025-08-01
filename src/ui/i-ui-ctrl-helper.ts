import { IUICtrl } from "./i-ui-ctrl";
import { IUIGroup } from "./i-ui-group";
import { UIShowConfig } from "./ui-show-config";

/*
 * @Author: Feeling
 * @Date: 2025-03-25 09:41:00
 * @LastEditTime: 2025-06-12 10:07:17
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\i-ui-ctrl-helper.ts
 * @Description: 界面辅助器接口。
 */
export interface IUICtrlHelper {

    /**
     * 实例化界面。
     * @param uiCtrlAssetName 要实例化的界面资源。
     * @return {IUICtrlHelper} 实例化后的界面。
    */
    instantiateUICtrl(uiCtrlAssetName: Object): Object;

    /**
     * 创建界面。
     * @param uiCtrlInstance 要创建的界面。
     * @param uiGroup 界面组。
     * @param userData 用户自定义数据。
     * @return {IUICtrlHelper} 创建后的界面。
    */
    createUICtrl(uiCtrlInstance: Object, uiGroup: IUIGroup, userData: Object): IUICtrl;


    /**
     * 释放界面。
     * @param uiCtrlAsset 要释放的界面资源。
     * @param uiCtrlInstance 要释放的界面。
    */
    releaseUICtrl(uiCtrlAsset: Object, uiCtrlInstance: Object): void;


    /**
     * 获取UI控制器的显示配置。
     * @param UIID 
    */
    getUICtrlShowConfig(UIID: number): UIShowConfig
}