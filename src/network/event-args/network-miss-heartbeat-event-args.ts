import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { GameEventArgs } from "../../event/game-event-args";
import { INetChannel } from "../interface/i-net-channel";

export class NetworkMissHeartBeatEventArgs extends GameEventArgs {
    /**
     * 网络频道。
     */
    public networkChannel: INetChannel = null!;

    /**
     * 丢失心跳的次数。
     */
    public missCount: number = 0;

    override clear(): void {
        this.networkChannel = null!;
        this.missCount = 0;
    }

    constructor() {
        super();
        this.clear();
    }

    /**
     * 创建网络丢失心跳事件。
     * @param networkChannel 网络频道。
     * @param missCount 心跳包已丢失次数。
     * @returns 网络丢失心跳事件。
     */
    static create(networkChannel: INetChannel, missCount: number): NetworkMissHeartBeatEventArgs {
        const eventArgs = ReferencePool.acquire(NetworkMissHeartBeatEventArgs);
        eventArgs.networkChannel = networkChannel;
        eventArgs.missCount = missCount;
        return eventArgs;
    }
}
