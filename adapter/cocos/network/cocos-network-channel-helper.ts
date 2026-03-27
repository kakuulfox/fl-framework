import { net } from "../../../src/fl-framework-core";

/**
 * Cocos 网络标准数据包结构。
 */
export interface EncodedPacket {
    /** 协议消息号。 */
    cmd: number;

    /** RPC 调用唯一标识。 */
    rpcCallId: number;

    /** 消息体二进制载荷。 */
    payload: Uint8Array;

    /** 业务错误码，可选。 */
    errorCode?: number;
}

/**
 * Cocos 网络编解码器契约。
 */
export interface NetworkCodec {
    /**
     * 将框架请求对象编码为标准数据包。
     * @param request 框架内部网络请求对象。
     * @returns 编码后的标准数据包。
     */
    encode(request: net.adapter.NetRequestObject): EncodedPacket;

    /**
     * 将底层网络数据解码为标准数据包。
     * @param data 底层网络原始数据。
     * @returns 解码后的标准数据包。
     */
    decode(data: net.NetDataType): EncodedPacket;

    /**
     * 将标准数据包中的消息体解析为业务响应对象。
     * @param packet 已解析头部的标准数据包。
     * @returns 业务响应对象。
     */
    parseBody(packet: EncodedPacket): net.IResponseMessage;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

/**
 * Cocos 默认网络通道辅助器。
 */
export class CocosNetworkChannelHelper extends net.adapter.BaseNetworkChannelHelper {
    constructor(private readonly _codec: NetworkCodec = new JsonNetworkCodec()) {
        super();
    }

    override get binaryType(): BinaryType {
        return "arraybuffer";
    }

    /**
     * 初始化通道辅助器。
     * @param channel 网络通道实例。
     */
    init(channel: net.INetChannel): void {
        this._channel = channel;
        this._channel.registerReceiveHeaderHandler(new CocosMessageReceiveHeaderHandler(this._codec));
        this._channel.registerReceiveBodyHandler(new CocosMessageReceiveBodyHandler(this._codec));
        this._channel.registerSendHandler(new CocosMessageSendHandler(this._codec));
    }

    /**
     * 预连接钩子。
     * 当前 Cocos WebSocket 适配无需额外准备动作。
     */
    prepareConnect(): void {
    }
}

/**
 * JSON 协议默认编解码实现。
 */
export class JsonNetworkCodec implements NetworkCodec {
    encode(request: net.adapter.NetRequestObject): EncodedPacket {
        const body = JSON.stringify(request.message ?? {});
        return {
            cmd: Number(request.messageId),
            rpcCallId: request.getRpcCallId(),
            payload: textEncoder.encode(body)
        };
    }

    decode(data: net.NetDataType): EncodedPacket {
        const bytes = this.toUint8Array(data);
        const packet = JSON.parse(textDecoder.decode(bytes)) as {
            cmd: number;
            rpcCallId: number;
            errorCode?: number;
            payload?: number[];
        };

        return {
            cmd: packet.cmd,
            rpcCallId: packet.rpcCallId,
            errorCode: packet.errorCode ?? 0,
            payload: Uint8Array.from(packet.payload ?? [])
        };
    }

    parseBody(packet: EncodedPacket): net.IResponseMessage {
        const json = textDecoder.decode(packet.payload);
        if (!json) {
            return {
                errorCode: packet.errorCode ?? 0
            } as net.IResponseMessage;
        }

        const body = JSON.parse(json) as Record<string, unknown>;
        const responseBody = body as Partial<net.IResponseMessage> & Record<string, unknown>;
        if (typeof responseBody.errorCode !== "number") {
            responseBody.errorCode = packet.errorCode ?? 0;
        }

        return responseBody as net.IResponseMessage;
    }

    /**
     * 将多种底层数据类型统一转换为 `Uint8Array`。
     * @param data 底层网络数据。
     * @returns 标准二进制数据。
     */
    private toUint8Array(data: net.NetDataType): Uint8Array {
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

        throw new Error("Unsupported network payload type.");
    }
}

/**
 * Cocos 消息头解析处理器。
 */
class CocosMessageReceiveHeaderHandler implements net.IMessageReceiveHeaderHandler {
    msgHeaderLength = 0;
    id = 0;
    msgLength = 0;
    isCompressed = false;
    rpcCallId = 0;
    errorCode = 0;
    bodyData: net.NetDataType = null;

    constructor(private readonly _codec: NetworkCodec) {
    }

    handler(data: Object): boolean {
        try {
            const packet = this._codec.decode(data as net.NetDataType);
            this.id = packet.cmd;
            this.rpcCallId = packet.rpcCallId;
            this.errorCode = packet.errorCode ?? 0;
            this.msgLength = packet.payload.byteLength;
            this.bodyData = packet as unknown as net.NetDataType;
            return true;
        } catch {
            return false;
        }
    }
}

/**
 * Cocos 消息体解析处理器。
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
 * Cocos 消息发送处理器。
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
     * 将标准数据包序列化为 ArrayBuffer。
     * @param packet 标准数据包。
     * @returns 可直接发送的二进制数据。
     */
    private packetToArrayBuffer(packet: EncodedPacket): ArrayBuffer {
        const raw = JSON.stringify({
            cmd: packet.cmd,
            rpcCallId: packet.rpcCallId,
            errorCode: packet.errorCode ?? 0,
            payload: Array.from(packet.payload)
        });

        return textEncoder.encode(raw).buffer;
    }
}
