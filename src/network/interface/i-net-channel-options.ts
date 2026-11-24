import { LengthPrefixedFrameOptions } from "../stream/length-prefixed-packet-framer";
import { NetSocketFactory } from "./i-net-socket";

/**
 * 网络通道底层传输模式。
 * - `"packet"`：底层每次 `onMessage` 即代表完整业务数据包（适用于 WebSocket、`wx.connectSocket`、WebRTC DataChannel 等自带消息边界的传输）；
 * - `"stream"`：底层为连续字节流或任意分片（适用于 TCP、KCP 流模式、原生 Socket 桥接），由框架 `LengthPrefixedPacketFramer` 自动完成长度包头封包与粘包/半包拆解。
 */
export type NetChannelTransportMode = "packet" | "stream";

/**
 * 创建网络通道时的可选传输层配置。
 */
export interface NetChannelCreateOptions {
    /**
     * 通道传输模式，默认 `"packet"`。
     */
    transportMode?: NetChannelTransportMode;

    /**
     * 当前通道专属的底层 `INetSocket` 工厂；未传时回退到 `NetworkModule.getSocketFactory()`，再回退到默认 `WebNetSocket`。
     */
    socketFactory?: NetSocketFactory;

    /**
     * 当 `transportMode === "stream"` 时的长度前缀分帧参数。
     */
    frameOptions?: LengthPrefixedFrameOptions;
}
