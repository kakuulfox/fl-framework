import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { GameEventArgs } from "../../event/game-event-args";
import { NetworkErrorCodeEnum } from "../enum/network-error-code-enum";
import { INetChannel } from "../interface/i-net-channel";

export class NetworkErrorEventArgs extends GameEventArgs {
    /**
     * 网络频道。
     */
    public networkChannel: INetChannel = null!;

    public errorCode: NetworkErrorCodeEnum = NetworkErrorCodeEnum.SocketError;

    public errorMsg: string = null!;

    override clear(): void {
        this.networkChannel = null!;
        this.errorCode = NetworkErrorCodeEnum.SocketError;
        this.errorMsg = null!;
    }

    constructor() {
        super();
        this.clear();
    }

    /**
     * 创建网络错误事件。
     * @param networkChannel 网络频道。
     * @param errorCode 错误码。
     * @param message 错误信息。
     * @returns 网络错误事件。
     */
    static create(networkChannel: INetChannel, errorCode: NetworkErrorCodeEnum, message: string): NetworkErrorEventArgs {
        const eventArgs = ReferencePool.acquire(NetworkErrorEventArgs);
        eventArgs.networkChannel = networkChannel;
        eventArgs.errorCode = errorCode;
        eventArgs.errorMsg = message;
        return eventArgs;
    }
}
