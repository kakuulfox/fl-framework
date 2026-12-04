import { FlFrameworkException } from "../../base/framework/core/fl-framework-exception";

export class NetMessageCMDHandler {
    private static _constructorMapCache: Map<number | string, Object> | null = null;
    private static _messageMapCache: Map<Object, number | string> | null = null;

    private static get _constructorMap(): Map<number | string, Object> {
        return (this._constructorMapCache ??= new Map());
    }

    private static get _messageMap(): Map<Object, number | string> {
        return (this._messageMapCache ??= new Map());
    }

    public static addMessageCMDHandler(cmd: number | string, handler: Object) {
        if (this._constructorMap.has(cmd)) {
            throw new FlFrameworkException(`请求协议Id重复==>当前ID:${cmd},已有ID类型:${handler.constructor.name}`);
        }
        this._constructorMap.set(cmd, handler);
        this._messageMap.set(handler, cmd);
    }

    public static getMessageCMDByHandler(handler: Object) {
        return this._messageMapCache?.get(handler.constructor);
    }

    public static getMessageHandlerByCMD(cmd: number | string) {
        return this._constructorMapCache?.get(cmd);
    }
}
