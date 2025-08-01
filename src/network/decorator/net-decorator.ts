import { NetMessageCMDHandler } from "../impl/net-message-cmd-handler";
import { NetMessageHandler } from "../impl/net-message-handler";

/*
 * @Author: Feeling
 * @Date: 2025-06-29 21:06:34
 * @LastEditTime: 2025-07-23 17:02:47
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\decorator\net-decorator.ts
 * @Description: 
 */
type MsgKeyType = string | number;

export function message(key: MsgKeyType) {
    return function (target: Object, propertyKey: string, descriptor: TypedPropertyDescriptor<any>) {
        const func = descriptor.value;
        if (typeof func !== "function") {
            throw new Error(`message decorator can only be applied to methods, but ${propertyKey} is not a function.`);
        }
        NetMessageHandler.addMessageHandler(key, target, func);
    }
}

/**
 * 网络监听装饰器，只有添加过此类的装饰器才可以在方法前使用message装饰器
 * @returns 
*/
export function handler(target: Object) {
    console.log(target);
    NetMessageHandler.addHandler(target);
    // return (target: Object) => {

    // }
}

/**
 * 网络消息号装饰器
 * @param cmd 
 * @returns 
 */
export function cmd(cmd: number | string) {
    return function (target: Object) {
        NetMessageCMDHandler.addMessageCMDHandler(cmd, target);
    }
}