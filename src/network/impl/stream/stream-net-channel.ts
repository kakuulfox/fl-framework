import { NetCloseEventLike, NetDataType } from "../../enum/net-enum";
import { NetworkErrorCodeEnum } from "../../enum/network-error-code-enum";
import { INetChannelHelper } from "../../interface/i-net-channel-helper";
import { NetSocketFactory } from "../../interface/i-net-socket";
import {
    LengthPrefixedFrameOptions,
    LengthPrefixedPacketFramer
} from "../../stream/length-prefixed-packet-framer";
import { WebSocketChannel } from "../websocket/websocket-channel";

/**
 * 面向字节流传输（TCP / KCP 流模式 / 原生 Socket 桥接）的长度前缀分帧网络通道。
 * 自动在发送端追加长度头，并在接收端处理粘包连续拆解、半包缓存等待、异常帧长度防护以及重连缓冲区清理。
 */
export class StreamNetChannel extends WebSocketChannel {
    private readonly _framer: LengthPrefixedPacketFramer;
    private readonly _reusableFrames: Uint8Array[] = [];
    private _reusableFramesInUse = false;

    constructor(
        channelId: number,
        networkChannelHelper: INetChannelHelper,
        rpcTimeout = 5000,
        socketFactory?: NetSocketFactory,
        frameOptions?: LengthPrefixedFrameOptions
    ) {
        super(channelId, networkChannelHelper, rpcTimeout, socketFactory);
        this._framer = new LengthPrefixedPacketFramer(frameOptions);
    }

    /** 当前流式拆包器中尚未凑齐完整帧的半包残留字节数。 */
    public get pendingStreamByteLength(): number {
        return this._framer.pendingByteLength;
    }

    public override close(): void {
        this._framer.reset();
        super.close();
    }

    public override destroy(isDestroy = true): void {
        if (isDestroy) {
            this._framer.reset();
        }
        super.destroy(isDestroy);
    }

    protected override _onConnected(userData?: Object): boolean {
        this._framer.reset();
        return super._onConnected(userData);
    }

    protected override _onClose(ev?: NetCloseEventLike): void {
        this._framer.reset();
        super._onClose(ev);
    }

    protected override _transformOutgoingPacket(packetData: NetDataType): NetDataType {
        return this._framer.encodeFrame(packetData);
    }

    protected override _onMessage(rawData: NetDataType): void {
        const usePrimaryBuffer = !this._reusableFramesInUse;
        const targetFrames = usePrimaryBuffer ? this._reusableFrames : [];
        if (usePrimaryBuffer) {
            this._reusableFramesInUse = true;
        }

        try {
            const frames = this._framer.push(rawData, targetFrames);
            const count = frames.length;
            for (let i = 0; i < count; i++) {
                this._dispatchCompletePacket(frames[i]);
            }
        } catch (error) {
            this._framer.reset();
            this.onNetChannelError?.(
                this,
                NetworkErrorCodeEnum.DeserializeError,
                error instanceof Error ? error.message : String(error)
            );
        } finally {
            targetFrames.length = 0;
            if (usePrimaryBuffer) {
                this._reusableFramesInUse = false;
            }
        }
    }
}
