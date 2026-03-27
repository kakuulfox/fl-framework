import * as fl from "../../../src/fl-framework-core";

/**
 * Godot 网络编解码后的标准数据包结构。
 */
export interface GodotEncodedPacket {
    /** 消息协议号。 */
    cmd: number;
    /** RPC 调用唯一标识。 */
    rpcCallId: number;
    /** 消息体二进制载荷。 */
    payload: Uint8Array;
    /** 业务错误码，可选。 */
    errorCode?: number;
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

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export class GodotNetworkChannelHelper extends fl.net.adapter.BaseNetworkChannelHelper {
    constructor(private readonly codec: GodotNetworkCodec = new GodotJsonNetworkCodec()) {
        super();
    }

    override get binaryType(): BinaryType {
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

export class GodotJsonNetworkCodec implements GodotNetworkCodec {
    encode(request: fl.net.adapter.NetRequestObject): GodotEncodedPacket {
        return {
            cmd: Number(request.messageId),
            rpcCallId: request.getRpcCallId(),
            payload: textEncoder.encode(JSON.stringify(request.message ?? {}))
        };
    }

    decode(data: fl.net.NetDataType): GodotEncodedPacket {
        const raw = JSON.parse(textDecoder.decode(this.toUint8Array(data))) as {
            cmd: number;
            rpcCallId: number;
            errorCode?: number;
            payload: number[];
        };

        return {
            cmd: raw.cmd,
            rpcCallId: raw.rpcCallId,
            errorCode: raw.errorCode ?? 0,
            payload: Uint8Array.from(raw.payload ?? [])
        };
    }

    parseBody(packet: GodotEncodedPacket): fl.net.IResponseMessage | Record<string, unknown> {
        const body = textDecoder.decode(packet.payload);
        const parsed = body ? JSON.parse(body) as Record<string, unknown> : {};
        const responseBody = parsed as Partial<fl.net.IResponseMessage> & Record<string, unknown>;
        if (typeof responseBody.errorCode !== "number") {
            responseBody.errorCode = packet.errorCode ?? 0;
        }
        return responseBody as fl.net.IResponseMessage;
    }

    private toUint8Array(data: fl.net.NetDataType): Uint8Array {
        if (data instanceof Uint8Array) {
            return data;
        }
        if (ArrayBuffer.isView(data)) {
            return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        }
        if (data instanceof ArrayBuffer) {
            return new Uint8Array(data);
        }
        if (typeof data === "string") {
            return textEncoder.encode(data);
        }
        throw new Error("Unsupported Godot network payload type.");
    }
}

class GodotMessageReceiveHeaderHandler implements fl.net.handler.IMessageReceiveHeaderHandler {
    msgHeaderLength = 0;
    id = 0;
    msgLength = 0;
    isCompressed = false;
    rpcCallId = 0;
    errorCode = 0;
    bodyData: fl.net.NetDataType = null;

    constructor(private readonly codec: GodotNetworkCodec) {
    }

    handler(data: Object): boolean {
        const packet = this.codec.decode(data as fl.net.NetDataType);
        this.id = packet.cmd;
        this.rpcCallId = packet.rpcCallId;
        this.errorCode = packet.errorCode ?? 0;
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
        sendStream.setNetData(textEncoder.encode(JSON.stringify({
            cmd: packet.cmd,
            rpcCallId: packet.rpcCallId,
            errorCode: packet.errorCode ?? 0,
            payload: Array.from(packet.payload)
        })).buffer);
        return true;
    }
}
