import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { GameEventArgs } from "../../event/game-event-args";
import { INetChannel } from "../interface/i-net-channel";

export class NetworkConnectedEventArgs extends GameEventArgs {
    /**
     * 网络频道。
     */
    public networkChannel: INetChannel = null!;

    /**
     * 用户自定义数据。
     */
    public userData: Object | null = null;

    override clear(): void {
        this.networkChannel = null!;
        this.userData = null;
    }

    constructor() {
        super();
        this.clear();
    }

    /**
     * 创建网络连接事件。
     * @param networkChannel 网络频道。
     * @param userData 用户自定义数据。
     * @returns 网络连接事件。
     */
    static create(networkChannel: INetChannel, userData?: Object | null): NetworkConnectedEventArgs {
        const eventArgs = ReferencePool.acquire(NetworkConnectedEventArgs);
        eventArgs.networkChannel = networkChannel;
        eventArgs.userData = userData ?? null;
        return eventArgs;
    }
}
