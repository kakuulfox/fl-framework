import { IUIGroup } from "./i-ui-group";

/*
 * @Author: Feeling
 * @Date: 2025-03-24 18:28:13
 * @LastEditTime: 2025-06-12 10:13:27
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\i-ui-ctrl.ts
 * @Description: 
 */
/**
 * 界面控制器接口。
 */
export interface IUICtrl {
                        /**
     * 获取uiid。
     * @returns 数值结果。
     */
    get UIID(): number;

                        /**
     * 获取uictrl资源名称。
     * @returns 字符串结果。
     */
    get uiCtrlAssetName(): string;

                        /**
     * 获取ui处理器。
     * @returns 结果对象。
     */
    get uiHandler(): Object;

                        /**
     * 获取ui分组。
     * @returns 结果对象。
     */
    get uiGroup(): IUIGroup;

                        /**
     * 获取depthin分组。
     * @returns 数值结果。
     */
    get depthInGroup(): number;

                        /**
     * 获取pausecoverd界面控制器。
     * @returns 布尔结果。
     */
    get pauseCoverdUICtrl(): boolean;

                        /**
     * 执行oninit。
     * @param UIID 界面编号。
     * @param uiCtrlAssetName uictrl资源名称。
     * @param uiGroup ui分组。
     * @param pauseCoverdUiCtrl pausecoverduictrl。
     * @param isNewInstance 是否newinstance。
     * @param userData 用户自定义数据。
     */
    onInit(UIID: number, uiCtrlAssetName: string, uiGroup: IUIGroup, pauseCoverdUiCtrl: boolean, isNewInstance: boolean, userData: Object): void;

                        /**
     * 执行onshow。
     * @param userData 用户自定义数据。
     */
    onShow(userData?: Object): void;


                        /**
     * 执行onrecycle。
     */
    onRecycle(): void;


                        /**
     * 执行onclose。
     * @param isShutdown 是否shutdown。
     * @param userData 用户自定义数据。
     */
    onClose(isShutdown: boolean, userData?: Object): void;


                        /**
     * 执行onpause。
     */
    onPause(): void;


                        /**
     * 执行onresume。
     */
    onResume(): void;


                        /**
     * 执行oncover。
     */
    onCover(): void;



                        /**
     * 执行onuncover。
     */
    onUncover(): void;


                        /**
     * 执行on激活状态。
     * @param userData 用户自定义数据。
     */
    onActive(userData?: Object): void;


                        /**
     * 执行onupdate。
     * @param elapseSeconds 逻辑流逝秒数。
     * @param realElapseSec realelapsesec。
     */
    onUpdate(elapseSeconds: number, realElapseSec: number): void;


                        /**
     * 执行on深度changed。
     * @param uiGroupDepth ui分组深度。
     * @param depthInGroup depthin分组。
     */
    onDepthChanged(uiGroupDepth: number, depthInGroup: number): void;

}