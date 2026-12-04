import { Constructor } from "../base/data-struct/type";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkLinkedList } from "../base/framework/core/fl-framework-linkedlist";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { LinkedListNode } from "../util/linked-list";
import { IUICtrl } from "./i-ui-ctrl";
import { IUIGroup } from "./i-ui-group";
import { IUIGroupHelper } from "./i-ui-group-helper";
import { UICtrlInfo } from "./ui-ctrl-info";

/*
 * @Author: Feeling
 * @Date: 2025-03-25 13:34:47
 * @LastEditTime: 2025-03-25 15:53:10
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\ui-group.ts
 * @Description: 
 */
export class UIGroup implements IUIGroup {

    private readonly _name: string;
    private _depth: number;
    private _pause: boolean;
    private readonly _uiGroupHelper: IUIGroupHelper;
    private readonly _uiCtrlInfoList: FLFrameworkLinkedList<UICtrlInfo>;
    private _cacheNode: LinkedListNode<UICtrlInfo> | null;


    /**
     * @description: 构造函数。
     * @param {string} name 界面组名称。
     * @param {number} depth 界面组深度。
     * @param {IUIGroupHelper} uiGroupHelper 界面组辅助器。
     * @return {*}
    */
    constructor(name: string, depth: number, uiGroupHelper: IUIGroupHelper) {
        if (!name) {
            throw new FlFrameworkException("UIGroup name is invalid.");
        }
        if (!uiGroupHelper) {
            throw new FlFrameworkException("UIGroup uiGroupHelper is invalid.");
        }
        this._name = name;
        this._depth = depth;
        this._pause = false;
        this._uiGroupHelper = uiGroupHelper;
        this._uiCtrlInfoList = new FLFrameworkLinkedList<UICtrlInfo>();
        this._cacheNode = null;
        this._uiGroupHelper.setDepth(this._depth);
    }

    /**
     * @description: 获取界面组名称。
     * @return {string}
    */
    get name(): string {
        return this._name;
    }


    /**
     * @description: 获取或设置界面组深度。
     * @return {number}
    */
    get depth(): number {
        return this._depth;
    }
    set depth(value: number) {
        if (value === this._depth) {
            return;
        }
        this._depth = value;
        this._uiGroupHelper.setDepth(this.depth);
        this.refresh();
    }

    /**
     * @description: 获取或设置界面组是否暂停。
     * @return {boolean}
    */
    get pause(): boolean {
        return this._pause;
    }
    set pause(value: boolean) {
        if (value === this._pause) {
            return;
        }
        this._pause = value;
        this.refresh();
    }

    /**
     * @description: 获取界面组中界面数量。
     * @return {number}
    */
    get uiCtrlCount(): number {
        return this._uiCtrlInfoList.count;
    }

    /**
     * @description: 获取当前界面控制器。
     * @return {IUICtrl}
    */
    get currentUICtrl(): IUICtrl | null {
        return this._uiCtrlInfoList.first?.value?.uiCtrl ?? null;
    }

    /**
     * @description: 获取界面组辅助器。
     * @return {IUIGroupHelper}
    */
    get groupHelper(): IUIGroupHelper {
        return this._uiGroupHelper;
    }

    /**
     * @description: 界面组轮询。
     * @param elapseSeconds - 逻辑流逝时间，以秒为单位。
     * @param realElapseSeconds - 真实流逝时间，以秒为单位。
     * @returns 无返回值。
    */
    update(elapseSeconds: number, realElapseSeconds: number): void {
        let current = this._uiCtrlInfoList.first;
        while (current) {
            this._cacheNode = current.next;
            if (!current.value.paused) {
                current.value.uiCtrl.onUpdate(elapseSeconds, realElapseSeconds);
            }
            current = this._cacheNode;
            this._cacheNode = null;
        }
    }

    /**
     * @description: 界面组中是否存在界面。
     * @return {IUICtrl}
    */
    hasUICtrl(serialId: number): boolean;
    hasUICtrl(uiAssetName: string): boolean;
    hasUICtrl<T extends IUICtrl>(uiCtrl: Constructor<T>): boolean;
    hasUICtrl<T extends IUICtrl>(uiCtrl: number | string | Constructor<T>): boolean {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        if (typeof uiCtrl === "number") {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl.UIID === uiCtrl) {
                    return true;
                }
            }
        } else if (typeof uiCtrl === "string") {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl.uiCtrlAssetName === uiCtrl) {
                    return true;
                }
            }
        } else {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl instanceof uiCtrl) {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * @description: 获取界面。
     * @return {IUICtrl}
    */
    getUICtrl(serialId: number): IUICtrl | null;
    getUICtrl(uiAssetName: string): IUICtrl | null;
    getUICtrl<T extends IUICtrl>(uiCtrl: Constructor<T>): IUICtrl | null;
    getUICtrl<T extends IUICtrl>(uiCtrl: number | string | Constructor<T>): IUICtrl | null {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        if (typeof uiCtrl === "number") {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl.UIID === uiCtrl) {
                    return uiCtrlInfo.uiCtrl;
                }
            }
        } else if (typeof uiCtrl === "string") {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl.uiCtrlAssetName === uiCtrl) {
                    return uiCtrlInfo.uiCtrl;
                }
            }
        } else {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl instanceof uiCtrl) {
                    return uiCtrlInfo.uiCtrl;
                }
            }
        }
        return null;
    }

    /**
     * @description: 从界面组中获取界面。
     * @return {IUICtrl}
    */
    getUICtrls(uiAssetName: string, outList?: IUICtrl[]): IUICtrl[];
    getUICtrls<T extends IUICtrl>(uiCtrl: Constructor<T>, outList?: IUICtrl[]): IUICtrl[];
    getUICtrls<T extends IUICtrl>(uiCtrl: string | Constructor<T>, outList?: IUICtrl[]): IUICtrl[] {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        outList = outList || [];
        if (typeof uiCtrl === "string") {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl.uiCtrlAssetName === uiCtrl) {
                    outList.push(uiCtrlInfo.uiCtrl);
                }
            }
        } else {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl instanceof uiCtrl) {
                    outList.push(uiCtrlInfo.uiCtrl);
                }
            }
        }
        return outList;
    }

    /**
     * @description: 从界面组中获取所有界面。
     * @return {IUICtrl}
    */
    getAllUICtrls(outList?: IUICtrl[]): IUICtrl[] {
        outList = outList || [];
        outList.length = 0;
        for (const uiCtrlInfo of this._uiCtrlInfoList) {
            outList.push(uiCtrlInfo.uiCtrl);
        }
        return outList;
    }

    /**
     * @description: 添加界面。
     * @param {IUICtrl} uiCtrl 界面。
     * @return {void}
    */
    addUICtrl(uiCtrl: IUICtrl): void {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI ctrl info is invalid.");
        }
        this._uiCtrlInfoList.addFirst(UICtrlInfo.create(uiCtrl));
    }

    /**
     * @description: 移除界面。
     * @param {IUICtrl} uiCtrl 界面。
     * @return {void}
    */
    removeUICtrl(uiCtrl: IUICtrl): void {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI ctrl info is invalid.");
        }
        let uiCtrlInfo = this.getUICtrlInfo(uiCtrl);
        if (!uiCtrlInfo) {
            throw new FlFrameworkException(`Can not find UI ctrl info for serial id ${uiCtrl.UIID}, UI ctrl asset name is ${uiCtrl.uiCtrlAssetName}.`);
        }

        if (!uiCtrlInfo.covered) {
            uiCtrlInfo.covered = true;
            uiCtrl.onCover();
        }
        if (!uiCtrlInfo.paused) {
            uiCtrlInfo.paused = true;
            uiCtrl.onPause();
        }
        if (this._cacheNode && this._cacheNode.value === uiCtrlInfo) {
            this._cacheNode = this._cacheNode.next;
        }
        if (!this._uiCtrlInfoList.remove(uiCtrlInfo)) {
            throw new FlFrameworkException(`UI group ${this._name} not exists specified UI ctrl [${uiCtrl.UIID} ${uiCtrl.uiCtrlAssetName}].`);
        }
        ReferencePool.release(uiCtrlInfo);
    }

    /**
     * @description: 激活界面。
     * @param {IUICtrl} uiCtrl 界面。
     * @param {Object} userData 用户自定义数据。
     * @return {void}
    */
    activeUICtrl(uiCtrl: IUICtrl, userData?: Object): void {
        void userData;
        let uiCtrlInfo = this.getUICtrlInfo(uiCtrl);
        if (!uiCtrlInfo) {
            throw new FlFrameworkException(`Can not find UI ctrl info for serial id ${uiCtrl.UIID}, UI ctrl asset name is ${uiCtrl.uiCtrlAssetName}.`);
        }
        if (this._cacheNode && this._cacheNode.value === uiCtrlInfo) {
            this._cacheNode = this._cacheNode.next;
        }
        this._uiCtrlInfoList.remove(uiCtrlInfo);
        this._uiCtrlInfoList.addFirst(uiCtrlInfo);
    }

    /**
     * @description: 刷新界面组。
     * @return {void}
    */
    refresh(): void {
        let bottomCursor = this._uiCtrlInfoList.last;
        let ascendingDepth = 1;
        while (bottomCursor && bottomCursor.value) {
            const nextTowardTop = bottomCursor.prev;
            bottomCursor.value.uiCtrl.onDepthChanged(this.depth, ascendingDepth++);
            bottomCursor = nextTowardTop;
        }

        let current = this._uiCtrlInfoList.first;
        let pause = this._pause;
        let cover = false;
        while (current && current.value) {
            if (pause) {
                if (!current.value.covered) {
                    current.value.covered = true;
                    current.value.uiCtrl.onCover();
                    if (!current.value) {
                        return;
                    }
                }
                if (!current.value.paused) {
                    current.value.paused = true;
                    current.value.uiCtrl.onPause();
                    if (!current.value) {
                        return;
                    }
                }
            } else {
                if (current.value.paused) {
                    current.value.paused = false;
                    current.value.uiCtrl.onResume();
                    if (!current.value) {
                        return;
                    }
                }
                const ctrlWithAlias = current.value.uiCtrl as IUICtrl & { pauseCoveredUICtrl?: boolean };
                if (ctrlWithAlias.pauseCoveredUICtrl ?? current.value.uiCtrl.pauseCoverdUICtrl) {
                    pause = true;
                }
                if (cover) {
                    if (!current.value.covered) {
                        current.value.covered = true;
                        current.value.uiCtrl.onCover();
                        if (!current.value) {
                            return;
                        }
                    }
                } else {
                    if (current.value.covered) {
                        current.value.covered = false;
                        current.value.uiCtrl.onUncover();
                        if (!current.value) {
                            return;
                        }
                    }
                    cover = true;
                }

            }
            current = current.next;
        }
    }

    public internalGetUICtrls(uiCtrl: string, outList?: IUICtrl[]) {
        outList = outList || [];
        for (const uiCtrlInfo of this._uiCtrlInfoList) {
            if (uiCtrlInfo.uiCtrl.uiCtrlAssetName === uiCtrl) {
                outList.push(uiCtrlInfo.uiCtrl);
            }
        }
        return outList;
    }

    internalGetAllUICtrls(outList?: IUICtrl[]): IUICtrl[] {
        outList = outList || [];
        for (const uiCtrlInfo of this._uiCtrlInfoList) {
            outList.push(uiCtrlInfo.uiCtrl);
        }
        return outList;
    }

    /**
     * @description: 获取界面信息。
     * @param {IUICtrl} uiCtrl 界面。
     * @return {UICtrlInfo}
    */
    getUICtrlInfo(uiCtrl: IUICtrl): UICtrlInfo | null {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI ctrl info is invalid.");
        }
        for (const uiCtrlInfo of this._uiCtrlInfoList) {
            if (uiCtrlInfo.uiCtrl === uiCtrl) {
                return uiCtrlInfo;
            }
        }
        return null;
    }
}
