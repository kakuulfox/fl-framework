import * as fl from "../../../src/fl-framework-core";
import { JsonNetworkCodecBase, JsonNetworkPacket, packetToJsonArrayBuffer } from "../../common/json-network-codec";

/**
 * Godot 网络编解码后的标准数据包结构。
 */
export interface GodotEncodedPacket {
    /** 消息协议号。 */
    cmd: number;
    /** 消息语义类型。 */
    type: fl.net.NetMessageType;
    /** 消息序号，`0` 表示非 RPC。 */
    seq: number;
    /** RPC 调用唯一标识。 */
    rpcCallId: number;
    /** 消息体二进制载荷。 */
    payload: Uint8Array;
    /** 业务错误码，可选。 */
    errorCode?: number;
    /** 业务错误消息，可选。 */
    errorMessage?: string | null;
}

/**
 * Godot 网络编解码器契约。
 */
export interface GodotNetworkCodec {
    /**
     * 将请求对象编码为底层传输数据包。
     * @param request 框架内部网络请求对象。
     * @returns 编码后的数据包。
     */
    encode(request: fl.net.adapter.NetRequestObject): GodotEncodedPacket;
    /**
     * 将底层传输数据解码为标准数据包。
     * @param data 网络底层收到的原始数据。
     * @returns 解码后的数据包。
     */
    decode(data: fl.net.NetDataType): GodotEncodedPacket;
    /**
     * 解析数据包消息体为框架可识别的响应对象。
     * @param packet 已完成头部解析的数据包。
     * @returns 业务响应对象或通用字典对象。
     */
    parseBody(packet: GodotEncodedPacket): fl.net.IResponseMessage | Record<string, unknown>;
}

/**
 * Godot 网络通道帮助器。
 * 负责把 Godot 项目自定义网络载荷接入框架统一的通道收发流程。
 */
export class GodotNetworkChannelHelper extends fl.net.adapter.BaseNetworkChannelHelper {
    /**
     * 创建 Godot 网络通道帮助器。
     * @param codec Godot 编解码器，默认使用 JSON 版本。
     */
    constructor(private readonly codec: GodotNetworkCodec = new GodotJsonNetworkCodec()) {
        super();
    }

    override get binaryType(): fl.net.NetBinaryType {
        return "arraybuffer";
    }

    init(channel: fl.net.INetChannel): void {
        this._channel = channel;
        this._channel.registerReceiveHeaderHandler(new GodotMessageReceiveHeaderHandler(this.codec));
        this._channel.registerReceiveBodyHandler(new GodotMessageReceiveBodyHandler(this.codec));
        this._channel.registerSendHandler(new GodotMessageSendHandler(this.codec));
    }

    prepareConnect(): void {
    }
}

/**
 * Godot JSON 网络编解码器。
 * 适合项目侧先以 JSON 包装统一消息头，再逐步替换为宿主原生协议桥接。
 */
export class GodotJsonNetworkCodec extends JsonNetworkCodecBase<GodotEncodedPacket> implements GodotNetworkCodec {
    constructor() {
        super("Unsupported Godot network payload type.");
    }

    protected createPacket(packet: JsonNetworkPacket): GodotEncodedPacket {
        return { ...packet };
    }
}

class GodotMessageReceiveHeaderHandler implements fl.net.handler.IMessageReceiveHeaderHandler {
    msgHeaderLength = 0;
    id = 0;
    msgLength = 0;
    isCompressed = false;
    sequence = 0;
    rpcCallId = 0;
    messageType = fl.net.NetMessageType.Unknown;
    errorCode = 0;
    errorMessage: string | null = null;
    bodyData: fl.net.NetDataType | null = null;

    constructor(private readonly codec: GodotNetworkCodec) {
    }

    handler(data: Object): boolean {
        const packet = this.codec.decode(data as fl.net.NetDataType);
        this.id = packet.cmd;
        this.sequence = packet.seq;
        this.rpcCallId = packet.rpcCallId;
        this.messageType = packet.type;
        this.errorCode = packet.errorCode ?? 0;
        this.errorMessage = packet.errorMessage ?? null;
        this.msgLength = packet.payload.byteLength;
        this.bodyData = packet as unknown as fl.net.NetDataType;
        return true;
    }
}

class GodotMessageReceiveBodyHandler implements fl.net.handler.IMessageReceiveBodyHandler {
    constructor(private readonly codec: GodotNetworkCodec) {
    }

    handler(source: fl.net.NetDataType, messageObject: Object): boolean {
        const packet = source as unknown as GodotEncodedPacket;
        (messageObject as fl.net.adapter.NetResponseObject).messageData = this.codec.parseBody(packet);
        return true;
    }
}

class GodotMessageSendHandler implements fl.net.handler.IMessageSendHandler {
    private _id = 0;
    private _msgLength = 0;

    constructor(private readonly codec: GodotNetworkCodec) {
    }

    get msgHeaderLength(): number {
        return 0;
    }

    get id(): number {
        return this._id;
    }

    get msgLength(): number {
        return this._msgLength;
    }

    get isCompressed(): boolean {
        return false;
    }

    get limitCompressLength(): number {
        return 0;
    }

    handler(sendStream: fl.net.adapter.NetSendStream, request: fl.net.adapter.NetRequestObject): boolean {
        const packet = this.codec.encode(request);
        this._id = packet.cmd;
        this._msgLength = packet.payload.byteLength;
        sendStream.setNetData(packetToJsonArrayBuffer(packet));
        return true;
    }
}
