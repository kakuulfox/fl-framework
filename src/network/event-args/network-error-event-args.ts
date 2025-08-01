/*
 * @Author: Feeling
 * @Date: 2025-07-17 11:56:56
 * @LastEditTime: 2025-07-17 11:58:22
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\event-args\network-error-event-args.ts
 * @Description: 网络错误事件。
 */
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { GameEventArgs } from "../../event/game-event-args";
import { NetworkErrorCodeEnum } from "../enum/network-error-code-enum";
import { INetChannel } from "../interface/i-net-channel";

export class NetworkErrorEventArgs extends GameEventArgs {

    /**
     * 网络频道。
    */
    public networkChannel: INetChannel;

    public errorCode: NetworkErrorCodeEnum;

    public errorMsg: string;

    override clear(): void {
        this.networkChannel = null;
        this.errorCode = NetworkErrorCodeEnum.SocketError;
        this.errorMsg = null;
    }

    constructor() {
        super();
        this.clear();
    }

    /**
     * 创建网络连接事件。
     * @param networkChannel 网络频道。
     * @param errorCode 错误码。
     * @param message 错误信息。
     * @return 网络连接事件。
    */
    static create(networkChannel: INetChannel, errorCode: NetworkErrorCodeEnum, message: string): NetworkErrorEventArgs {
        let eventArgs = ReferencePool.acquire(NetworkErrorEventArgs);
        eventArgs.networkChannel = networkChannel;
        eventArgs.errorCode = errorCode;
        eventArgs.errorMsg = message;
        return eventArgs;
    }

}