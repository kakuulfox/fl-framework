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

    private static readonly _messageHandlerMap: Map<number | string, Array<MessageHandlerType>> = new Map();


    private static readonly _constructorMap: Map<{ new(...args: any): {} }, Object> = new Map();

    public static addHandler(handler: Object) {
        if (!this._constructorMap.has(handler.constructor as any)) {
            this._constructorMap.set(handler.constructor as any, handler);
        }
    }

    public static addMessageHandler(cmd: number | string, handler: Object, funcName: Function) {
        //调用形式 cmd  object+funcName
        // if (!this._constructorMap.has(handler.constructor as any)) {
        //     throw new Error(`addMessageHandler: handler class ${handler.constructor} is not registered`);
        // }

        let funcList = this._messageHandlerMap.get(cmd);
        if (!funcList) {
            funcList = [];
            this._messageHandlerMap.set(cmd, funcList);
        }
        funcList.push({ target: handler, func: funcName });
    }

    public static getHandlerList(cmd: number | string, outList: MessageHandlerType[]) {
        outList.length = 0;
        const list = this._messageHandlerMap.get(cmd) || [];
        list.forEach(handler => {
            outList.push(handler);
        })
        return outList;
    }
}