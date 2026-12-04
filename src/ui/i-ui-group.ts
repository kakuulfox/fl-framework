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

/**
 * uigroup接口。
 */
export interface IUIGroup {
                        /**
     * 获取name。
     * @returns 字符串结果。
     */
    get name(): string;


                        /**
     * 获取depth。
     * @returns 数值结果。
     */
    get depth(): number;
                            /**
     * 设置depth。
     * @param value 文本值。
     */
    set depth(value: number);

                        /**
     * 获取pause。
     * @returns 布尔结果。
     */
    get pause(): boolean;
                            /**
     * 设置pause。
     * @param value 文本值。
     */
    set pause(value: boolean);


                        /**
     * 获取uictrl数量。
     * @returns 数值结果。
     */
    get uiCtrlCount(): number;

                        /**
     * 获取current界面控制器。
     * @returns 结果对象。
     */
    get currentUICtrl(): IUICtrl | null;

                        /**
     * 获取group辅助器。
     * @returns 结果对象。
     */
    get groupHelper(): IUIGroupHelper;

                        /**
     * 检查是否存在界面控制器。
     * @param serialId 序列编号。
     * @returns 检查结果。
     */
    hasUICtrl(serialId: number): boolean;
                            /**
     * 检查是否存在界面控制器。
     * @param uiAssetName 界面资源名称。
     * @returns 检查结果。
     */
    hasUICtrl(uiAssetName: string): boolean;
                            /**
     * 检查是否存在界面控制器。
     * @param uiCtrl 界面控制器实例。
     * @returns 检查结果。
     */
    hasUICtrl<T extends IUICtrl>(uiCtrl: Constructor<T>): boolean;

                        /**
     * 获取界面控制器。
     * @param serialId 序列编号。
     * @returns 结果对象。
     */
    getUICtrl(serialId: number): IUICtrl | null;
                            /**
     * 获取界面控制器。
     * @param uiAssetName 界面资源名称。
     * @returns 结果对象。
     */
    getUICtrl(uiAssetName: string): IUICtrl | null;
                            /**
     * 获取界面控制器。
     * @param uiCtrl 界面控制器实例。
     * @returns 结果对象。
     */
    getUICtrl<T extends IUICtrl>(uiCtrl: Constructor<T>): IUICtrl | null;

                        /**
     * 获取uictrls。
     * @param uiAssetName 界面资源名称。
     * @param outList 输出列表，传入后会复用该列表。
     * @returns 结果列表。
     */
    getUICtrls(uiAssetName: string, outList?: IUICtrl[]): IUICtrl[];
                            /**
     * 获取uictrls。
     * @param uiCtrl 界面控制器实例。
     * @param outList 输出列表，传入后会复用该列表。
     * @returns 结果列表。
     */
    getUICtrls<T extends IUICtrl>(uiCtrl: Constructor<T>, outList?: IUICtrl[]): IUICtrl[];

                        /**
     * 获取alluictrls。
     * @param outList 输出列表，传入后会复用该列表。
     * @returns 结果列表。
     */
    getAllUICtrls(outList?: IUICtrl[]): IUICtrl[];

}