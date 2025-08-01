/*
 * @Author: Feeling
 * @Date: 2025-03-24 18:32:43
 * @LastEditTime: 2025-03-25 15:02:56
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\i-ui-group.ts
 * @Description: 界面组接口。
 */

import { Constructor } from "../base/data-struct/type";
import { IUICtrl } from "./i-ui-ctrl";
import { IUIGroupHelper } from "./i-ui-group-helper";

export interface IUIGroup {
    /**
     * @description: 获取或设置分组名称。
     * @return {string}
    */
    get name(): string;


    /**
     * @description: 获取或设置分组深度。
     * @return {number}
    */
    get depth(): number;
    set depth(value: number);

    /**
     * @description: 获取或设置界面组是否暂停。
     * @return {boolean}
    */
    get pause(): boolean;
    set pause(value: boolean);


    /**
     * @description: 获取界面组中界面数量。
     * @return {number}
    */
    get uiCtrlCount(): number;

    /**
     * @description: 获取当前界面控制器。
     * @return {IUICtrl}
    */
    get currentUICtrl(): IUICtrl;

    /**
     * @description: 获取界面组辅助器。
     * @return {IUIGroupHelper}
    */
    get groupHelper(): IUIGroupHelper;

    /**
     * @description: 获取界面。
     * @return {IUIGroupHelper}
    */
    hasUICtrl(serialId: number): boolean;
    hasUICtrl(uiAssetName: string): boolean;
    hasUICtrl<T extends IUICtrl>(uiCtrl: Constructor<T>): boolean;

    /**
     * @description: 获取界面。
     * @return {IUIGroupHelper}
    */
    getUICtrl(serialId: number): IUICtrl;
    getUICtrl(uiAssetName: string): IUICtrl;
    getUICtrl<T extends IUICtrl>(uiCtrl: Constructor<T>): IUICtrl;

    /**
     * @description: 获取界面。
     * @return {IUIGroupHelper}
    */
    getUICtrls(uiAssetName: string, outList?: IUICtrl[]): IUICtrl[];
    getUICtrls<T extends IUICtrl>(uiCtrl: Constructor<T>, outList?: IUICtrl[]): IUICtrl[];

    /**
     * @description: 获取界面。
     * @return {IUIGroupHelper}
    */
    getAllUICtrls(outList?: IUICtrl[]): IUICtrl[];

}