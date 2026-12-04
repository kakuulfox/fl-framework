/*
 * @Author: Feeling
 * @Date: 2025-07-02 16:38:46
 * @LastEditTime: 2025-07-18 23:00:05
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\net-message-handler.ts
 * @Description: 
 */

import { MessageHandlerType } from "../enum/net-enum";

export class NetMessageHandler {
    private static _messageHandlerMapCache: Map<number | string, Array<MessageHandlerType>> | null = null;
    private static _constructorMapCache: Map<{ new(...args: any): {} }, Object> | null = null;

    private static get _messageHandlerMap(): Map<number | string, Array<MessageHandlerType>> {
        return (this._messageHandlerMapCache ??= new Map());
    }

    private static get _constructorMap(): Map<{ new(...args: any): {} }, Object> {
        return (this._constructorMapCache ??= new Map());
    }

    public static addHandler(handler: Object) {
        if (!this._constructorMap.has(handler.constructor as any)) {
            this._constructorMap.set(handler.constructor as any, handler);
        }
    }

    public static addMessageHandler(cmd: number | string, handler: Object, funcName: Function) {
        let funcList = this._messageHandlerMap.get(cmd);
        if (!funcList) {
            funcList = [];
            this._messageHandlerMap.set(cmd, funcList);
        }
        const alreadyExists = funcList.some((item) => item.target === handler && item.func === funcName);
        if (!alreadyExists) {
            funcList.push({ target: handler, func: funcName });
        }
    }

    public static removeMessageHandler(cmd: number | string, handler: Object, funcName?: Function): boolean {
        const funcList = this._messageHandlerMap.get(cmd);
        if (!funcList || funcList.length === 0) {
            return false;
        }

        const beforeLength = funcList.length;
        for (let index = funcList.length - 1; index >= 0; index--) {
            const item = funcList[index];
            if (item.target === handler && (funcName === undefined || item.func === funcName)) {
                funcList.splice(index, 1);
            }
        }

        if (funcList.length === 0) {
            this._messageHandlerMap.delete(cmd);
        }
        return funcList.length !== beforeLength;
    }

    public static removeHandlersByTarget(handler: Object): number {
        if (!handler) {
            return 0;
        }

        let removedCount = 0;
        for (const [cmd, funcList] of Array.from(this._messageHandlerMap.entries())) {
            for (let index = funcList.length - 1; index >= 0; index--) {
                if (funcList[index].target === handler) {
                    funcList.splice(index, 1);
                    removedCount++;
                }
            }
            if (funcList.length === 0) {
                this._messageHandlerMap.delete(cmd);
            }
        }
        if (this._constructorMap.get(handler.constructor as any) === handler) {
            this._constructorMap.delete(handler.constructor as any);
        }
        return removedCount;
    }

    public static clear(): void {
        this._messageHandlerMap.clear();
        this._constructorMap.clear();
    }

    public static getHandlerList(cmd: number | string, outList: MessageHandlerType[]) {
        outList.length = 0;
        const list = this._messageHandlerMap.get(cmd);
        if (list) {
            for (let i = 0; i < list.length; i++) {
                outList.push(list[i]);
            }
        }
        return outList;
    }
}