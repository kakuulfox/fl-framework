import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { GameEventArgs } from "../../event/game-event-args";
import { INetChannel } from "../interface/i-net-channel";

export class NetworkClosedEventArgs extends GameEventArgs {
    /**
     * 网络频道。
     */
    public networkChannel: INetChannel = null!;

    override clear(): void {
        this.networkChannel = null!;
    }

    constructor() {
        super();
        this.clear();
    }

    /**
     * 创建网络连接关闭事件。
     * @param networkChannel 网络频道。
     * @returns 网络连接关闭事件。
     */
    static create(networkChannel: INetChannel): NetworkClosedEventArgs {
        const eventArgs = ReferencePool.acquire(NetworkClosedEventArgs);
        eventArgs.networkChannel = networkChannel;
        return eventArgs;
    }
}
