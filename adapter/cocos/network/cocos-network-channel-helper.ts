import { net } from "../../../src/fl-framework-core";
import { JsonNetworkCodecBase, JsonNetworkPacket, packetToJsonArrayBuffer } from "../../common/json-network-codec";

/**
 * Cocos 网络助手使用的标准协议包结构。
 */
export interface EncodedPacket {
    /** 消息命令号。 */
    cmd: number;

    /** 消息语义类型。 */
    type: net.NetMessageType;

    /** RPC 序列号，`0` 表示无需响应。 */
    seq: number;

    /** 兼容旧协议的 RPC 标识。 */
    rpcCallId: number;

    /** 二进制消息体。 */
    payload: Uint8Array;

    /** 可选业务错误码。 */
    errorCode?: number;

    /** 可选业务错误消息。 */
    errorMessage?: string | null;
}

/**
 * Cocos 网络助手使用的编解码器约定。
 */
export interface NetworkCodec {
    /**
     * 将框架请求编码为传输协议包。
     * @param request 框架层网络请求。
     * @returns 返回编码后的协议包。
     */
    encode(request: net.adapter.NetRequestObject): EncodedPacket;

    /**
     * 将底层原始数据解码为标准协议包。
     * @param data 底层收到的原始数据。
     * @returns 返回解码后的协议包。
     */
    decode(data: net.NetDataType): EncodedPacket;

    /**
     * 将协议包消息体解析为框架响应对象。
     * @param packet 已解码的协议包。
     * @returns 返回解析后的响应对象。
     */
    parseBody(packet: EncodedPacket): net.IResponseMessage;
}

/**
 * Default Cocos network channel helper.
 */
export class CocosNetworkChannelHelper extends net.adapter.BaseNetworkChannelHelper {
    constructor(private readonly _codec: NetworkCodec = new JsonNetworkCodec()) {
        super();
    }

    override get binaryType(): BinaryType {
        return "arraybuffer";
    }

    /**
     * Initialize the helper with a channel instance.
     * @param channel Network channel instance.
     */
    init(channel: net.INetChannel): void {
        this._channel = channel;
        this._channel.registerReceiveHeaderHandler(new CocosMessageReceiveHeaderHandler(this._codec));
        this._channel.registerReceiveBodyHandler(new CocosMessageReceiveBodyHandler(this._codec));
        this._channel.registerSendHandler(new CocosMessageSendHandler(this._codec));
    }

    /**
     * Hook executed before connect.
     */
    prepareConnect(): void {
    }
}

/**
 * Default JSON codec implementation.
 */
export class JsonNetworkCodec implements NetworkCodec {
    private readonly _baseCodec = new class extends JsonNetworkCodecBase<EncodedPacket> {
        constructor() {
            super("Unsupported Cocos network payload type.");
        }

        protected createPacket(packet: JsonNetworkPacket): EncodedPacket {
            return { ...packet };
        }
    }();

    encode(request: net.adapter.NetRequestObject): EncodedPacket {
        return this._baseCodec.encode(request);
    }

    decode(data: net.NetDataType): EncodedPacket {
        return this._baseCodec.decode(data);
    }

    parseBody(packet: EncodedPacket): net.IResponseMessage {
        return this._baseCodec.parseBody(packet);
    }

    packetToArrayBuffer(packet: EncodedPacket): ArrayBuffer {
        return this._baseCodec.packetToArrayBuffer(packet);
    }
}

/**
 * Cocos message header handler.
 */
class CocosMessageReceiveHeaderHandler implements net.IMessageReceiveHeaderHandler {
    msgHeaderLength = 0;
    id = 0;
    msgLength = 0;
    isCompressed = false;
    sequence = 0;
    rpcCallId = 0;
    messageType = net.NetMessageType.Unknown;
    errorCode = 0;
    errorMessage: string | null = null;
    bodyData: net.NetDataType = null;

    constructor(private readonly _codec: NetworkCodec) {
    }

    handler(data: Object): boolean {
        try {
            const packet = this._codec.decode(data as net.NetDataType);
            this.id = packet.cmd;
            this.sequence = packet.seq;
            this.rpcCallId = packet.rpcCallId;
            this.messageType = packet.type;
            this.errorCode = packet.errorCode ?? 0;
            this.errorMessage = packet.errorMessage ?? null;
            this.msgLength = packet.payload.byteLength;
            this.bodyData = packet as unknown as net.NetDataType;
            return true;
        } catch {
            return false;
        }
    }
}

/**
 * Cocos message body handler.
 */
class CocosMessageReceiveBodyHandler implements net.IMessageReceiveBodyHandler {
    constructor(private readonly _codec: NetworkCodec) {
    }

    handler(source: net.NetDataType, messageObject: Object): boolean {
        try {
            const packet = source as unknown as EncodedPacket;
            (messageObject as net.adapter.NetResponseObject).messageData = this._codec.parseBody(packet);
            return true;
        } catch {
            return false;
        }
    }
}

/**
 * Cocos message send handler.
 */
class CocosMessageSendHandler implements net.IMessageSendHandler {
    private _id = 0;
    private _msgLength = 0;

    constructor(private readonly _codec: NetworkCodec) {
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

    handler(sendStream: net.adapter.NetSendStream, request: net.adapter.NetRequestObject): boolean {
        try {
            const packet = this._codec.encode(request);
            this._id = packet.cmd;
            this._msgLength = packet.payload.byteLength;
            sendStream.setNetData(this.packetToArrayBuffer(packet));
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Serialize a normalized packet into an `ArrayBuffer`.
     * @param packet Normalized packet.
     * @returns Binary payload ready to send.
     */
    private packetToArrayBuffer(packet: EncodedPacket): ArrayBuffer {
        return packetToJsonArrayBuffer(packet);
    }
}
