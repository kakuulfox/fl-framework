import * as fl from "../../../src/fl-framework-core";
import { JsonNetworkCodecBase, JsonNetworkPacket, packetToJsonArrayBuffer } from "../../common/json-network-codec";

/**
 * Unity 网络编解码后的标准数据包结构。
 */
export interface UnityEncodedPacket {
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
 * Unity 网络编解码器契约。
 */
export interface UnityNetworkCodec {
    /**
     * 将请求对象编码为底层传输数据包。
     * @param request 框架内部网络请求对象。
     * @returns 编码后的数据包。
     */
    encode(request: fl.net.adapter.NetRequestObject): UnityEncodedPacket;
    /**
     * 将底层传输数据解码为标准数据包。
     * @param data 网络底层收到的原始数据。
     * @returns 解码后的数据包。
     */
    decode(data: fl.net.NetDataType): UnityEncodedPacket;
    /**
     * 解析数据包消息体为框架可识别的响应对象。
     * @param packet 已完成头部解析的数据包。
     * @returns 业务响应对象或通用字典对象。
     */
    parseBody(packet: UnityEncodedPacket): fl.net.IResponseMessage | Record<string, unknown>;
}

export class UnityNetworkChannelHelper extends fl.net.adapter.BaseNetworkChannelHelper {
    constructor(private readonly codec: UnityNetworkCodec = new UnityJsonNetworkCodec()) {
        super();
    }

    override get binaryType(): fl.net.NetBinaryType {
        return "arraybuffer";
    }

    init(channel: fl.net.INetChannel): void {
        this._channel = channel;
        this._channel.registerReceiveHeaderHandler(new UnityMessageReceiveHeaderHandler(this.codec));
        this._channel.registerReceiveBodyHandler(new UnityMessageReceiveBodyHandler(this.codec));
        this._channel.registerSendHandler(new UnityMessageSendHandler(this.codec));
    }

    prepareConnect(): void {
    }
}

export class UnityJsonNetworkCodec extends JsonNetworkCodecBase<UnityEncodedPacket> implements UnityNetworkCodec {
    constructor() {
        super("Unsupported Unity network payload type.");
    }

    protected createPacket(packet: JsonNetworkPacket): UnityEncodedPacket {
        return { ...packet };
    }
}

class UnityMessageReceiveHeaderHandler implements fl.net.handler.IMessageReceiveHeaderHandler {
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

    constructor(private readonly codec: UnityNetworkCodec) {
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

class UnityMessageReceiveBodyHandler implements fl.net.handler.IMessageReceiveBodyHandler {
    constructor(private readonly codec: UnityNetworkCodec) {
    }

    handler(source: fl.net.NetDataType, messageObject: Object): boolean {
        const packet = source as unknown as UnityEncodedPacket;
        (messageObject as fl.net.adapter.NetResponseObject).messageData = this.codec.parseBody(packet);
        return true;
    }
}

class UnityMessageSendHandler implements fl.net.handler.IMessageSendHandler {
    private _id = 0;
    private _msgLength = 0;

    constructor(private readonly codec: UnityNetworkCodec) {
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
