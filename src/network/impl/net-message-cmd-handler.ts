/*
 * @Author: Feeling
 * @Date: 2025-07-23 14:19:57
 * @LastEditTime: 2025-07-31 15:54:01
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\net-message-cmd-handler.ts
 * @Description: 
 */
import { FlFrameworkException } from "../../base/framework/core/fl-framework-exception";
import { MessageHandlerType } from "../enum/net-enum";

export class NetMessageCMDHandler {
    private static readonly _constructorMap: Map<number | string, Object> = new Map();
    private static readonly _messageMap: Map<Object, number | string> = new Map();

    public static addMessageCMDHandler(cmd: number | string, handler: Object) {
        //调用形式 cmd  object+funcName
        if (this._constructorMap.has(cmd)) {
            throw new FlFrameworkException(`请求协议Id重复==>当前ID:${cmd},已有ID类型:${handler.constructor.name}`);
        }
        this._constructorMap.set(cmd, handler);
        this._messageMap.set(handler, cmd);
    }

    public static getMessageCMDByHandler(handler: Object) {
        // for (let [key, value] of this._constructorMap) {
        //     if (value == handler.constructor) {
        //         return key;
        //     }
        // }
        return this._messageMap.get(handler.constructor);
    }

    public static getMessageHandlerByCMD(cmd: number | string) {
        return this._constructorMap.get(cmd);
    }
}