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
    private readonly _ctrlNodeByCtrlMap: Map<IUICtrl, LinkedListNode<UICtrlInfo>>;
    private readonly _ctrlNodeByIdMap: Map<number, LinkedListNode<UICtrlInfo>>;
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
        this._ctrlNodeByCtrlMap = new Map<IUICtrl, LinkedListNode<UICtrlInfo>>();
        this._ctrlNodeByIdMap = new Map<number, LinkedListNode<UICtrlInfo>>();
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
        if (!uiCtrl && typeof uiCtrl !== "number") {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        if (typeof uiCtrl === "number") {
            if (!uiCtrl) {
                throw new FlFrameworkException("UI ctrl asset name is invalid.");
            }
            return this._ctrlNodeByIdMap.has(uiCtrl);
        } else if (typeof uiCtrl === "string") {
            for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
                if (current.value.uiCtrl.uiCtrlAssetName === uiCtrl) {
                    return true;
                }
            }
        } else {
            for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
                if (current.value.uiCtrl instanceof uiCtrl) {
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
        if (!uiCtrl && typeof uiCtrl !== "number") {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        if (typeof uiCtrl === "number") {
            if (!uiCtrl) {
                throw new FlFrameworkException("UI ctrl asset name is invalid.");
            }
            return this._ctrlNodeByIdMap.get(uiCtrl)?.value.uiCtrl ?? null;
        } else if (typeof uiCtrl === "string") {
            for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
                if (current.value.uiCtrl.uiCtrlAssetName === uiCtrl) {
                    return current.value.uiCtrl;
                }
            }
        } else {
            for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
                if (current.value.uiCtrl instanceof uiCtrl) {
                    return current.value.uiCtrl;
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
            for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
                if (current.value.uiCtrl.uiCtrlAssetName === uiCtrl) {
                    outList.push(current.value.uiCtrl);
                }
            }
        } else {
            for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
                if (current.value.uiCtrl instanceof uiCtrl) {
                    outList.push(current.value.uiCtrl);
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
        for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
            outList.push(current.value.uiCtrl);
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
        const info = UICtrlInfo.create(uiCtrl);
        const node = this._uiCtrlInfoList.addFirst(info);
        this._ctrlNodeByCtrlMap.set(uiCtrl, node);
        this._ctrlNodeByIdMap.set(uiCtrl.UIID, node);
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
        const node = this._ctrlNodeByCtrlMap.get(uiCtrl);
        if (!node) {
            throw new FlFrameworkException(`Can not find UI ctrl info for serial id ${uiCtrl.UIID}, UI ctrl asset name is ${uiCtrl.uiCtrlAssetName}.`);
        }
        const uiCtrlInfo = node.value;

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
        this._ctrlNodeByCtrlMap.delete(uiCtrl);
        if (this._ctrlNodeByIdMap.get(uiCtrl.UIID) === node) {
            this._ctrlNodeByIdMap.delete(uiCtrl.UIID);
        }
        if (!this._uiCtrlInfoList.remove(node)) {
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
        const node = this._ctrlNodeByCtrlMap.get(uiCtrl);
        if (!node) {
            throw new FlFrameworkException(`Can not find UI ctrl info for serial id ${uiCtrl.UIID}, UI ctrl asset name is ${uiCtrl.uiCtrlAssetName}.`);
        }
        if (this._uiCtrlInfoList.first === node) {
            return;
        }
        const uiCtrlInfo = node.value;
        if (this._cacheNode && this._cacheNode.value === uiCtrlInfo) {
            this._cacheNode = this._cacheNode.next;
        }
        this._uiCtrlInfoList.remove(node);
        const newNode = this._uiCtrlInfoList.addFirst(uiCtrlInfo);
        this._ctrlNodeByCtrlMap.set(uiCtrl, newNode);
        this._ctrlNodeByIdMap.set(uiCtrl.UIID, newNode);
    }

    /**
     * @description: 刷新界面组。
     * @return {void}
    */
    refresh(): void {
        let bottomCursor = this._uiCtrlInfoList.last;
        let ascendingDepth = 1;
        const groupDepth = this.depth;
        while (bottomCursor && bottomCursor.value) {
            const info = bottomCursor.value;
            const nextTowardTop = bottomCursor.prev;
            const depthInGroup = ascendingDepth++;
            if (info._lastGroupDepth !== groupDepth || info._lastDepthInGroup !== depthInGroup) {
                info._lastGroupDepth = groupDepth;
                info._lastDepthInGroup = depthInGroup;
                info.uiCtrl.onDepthChanged(groupDepth, depthInGroup);
            }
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
        for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
            if (current.value.uiCtrl.uiCtrlAssetName === uiCtrl) {
                outList.push(current.value.uiCtrl);
            }
        }
        return outList;
    }

    internalGetAllUICtrls(outList?: IUICtrl[]): IUICtrl[] {
        outList = outList || [];
        for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
            outList.push(current.value.uiCtrl);
        }
        return outList;
    }

    /** @internal */
    public internalSomeUICtrl(predicate: (uiCtrl: IUICtrl) => boolean): boolean {
        for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
            if (predicate(current.value.uiCtrl)) {
                return true;
            }
        }
        return false;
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
        return this._ctrlNodeByCtrlMap.get(uiCtrl)?.value ?? null;
    }
}
