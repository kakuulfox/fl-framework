import { IUIGroup } from "./i-ui-group";

/*
 * @Author: Feeling
 * @Date: 2025-03-24 18:28:13
 * @LastEditTime: 2025-06-12 10:13:27
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\i-ui-ctrl.ts
 * @Description: 
 */
export interface IUICtrl {
    /**
     * @description: 获取界面ID。
     * @return {number}
     */
    get UIID(): number;

    /**
     * @description: 获取界面资源名称。
     * @return {string}
    */
    get uiCtrlAssetName(): string;

    /**
     * @description: 获取界面实例。
     * @return {string}
    */
    get uiHandler(): Object;

    /**
     * @description: 获取界面组。
     * @return {string}
    */
    get uiGroup(): IUIGroup;

    /**
     * @description: 获取界面在界面组中的深度。
     * @return {string}
    */
    get depthInGroup(): number;

    /**
     * @description: 是否暂停被覆盖的界面。
     * @return {string}
    */
    get pauseCoverdUICtrl(): boolean;

    /**
     * @description: 初始化界面控制器。
     * @param {number} UIID 界面编号。
     * @param {string} uiCtrlAssetName 界面资源名称。
     * @param {IUIGroup} uiGroup 界面所属的界面组。
     * @param {boolean} pauseCoverdUiCtrl 是否暂停被覆盖的界面。
     * @param {boolean} isNewInstance 是否是新实例。
     * @param {Object} userData 用户自定义数据。
     * @return {void}
   */
    onInit(UIID: number, uiCtrlAssetName: string, uiGroup: IUIGroup, pauseCoverdUiCtrl: boolean, isNewInstance: boolean, userData: Object): void;

    /**
     * @description: 显示界面。
     * @param {Object} userData 用户自定义数据。
     * @return {void}
    */
    onShow(userData?: Object): void;


    /**
     * @description: 界面回收。
     * @return {void}
    */
    onRecycle(): void;


    /**
     * @description: 关闭界面。
     * @param {boolean} isShutdown 是否是关闭界面管理器时触发。
     * @param {Object} userData 用户自定义数据。
     * @return {void}
    */
    onClose(isShutdown: boolean, userData?: Object): void;


    /**
     * @description: 暂停界面。
     * @return {void}
    */
    onPause(): void;


    /**
     * @description: 恢复界面。
     * @return {void}
    */
    onResume(): void;


    /**
     * @description: 界面被覆盖。
     * @return {void}
    */
    onCover(): void;



    /**
     * @description: 界面遮挡恢复。
     * @return {void}
    */
    onUncover(): void;


    /**
     * @description: 界面激活。
     * @param {Object} userData 用户自定义数据。
     * @return {void}
    */
    onActive(userData?: Object): void;


    /**
     * @description: 界面更新。
     * @param {number} elapseSeconds 逻辑流逝时间。
     * @param {number} realElapseSec 真实流逝时间。
     * @return {void}
    */
    onUpdate(elapseSeconds: number, realElapseSec: number): void;


    /**
     * @description: 界面深度改变。
     * @param {number} uiGroupDepth 界面组深度。
     * @param {number} depthInGroup 界面在界面组中的深度。
     * @return {void}
    */
    onDepthChanged(uiGroupDepth: number, depthInGroup: number): void;

}