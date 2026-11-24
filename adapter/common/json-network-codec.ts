import { FlFrameworkException } from "../../src/base/framework/core/fl-framework-exception";
import { decodeUtf8, encodeUtf8 } from "../../src/util/utf8-codec";
import { net } from "../../src/fl-framework-core";

/**
 * 基于 JSON 协议的网络适配器通用数据包结构。
 */
export interface JsonNetworkPacket {
    /** 消息协议号。 */
    cmd: number;

    /** 消息语义类型。 */
    type: net.NetMessageType;

    /** 消息序号，`0` 表示非 RPC。 */
    seq: number;

    /** 兼容旧协议的 RPC 调用标识。 */
    rpcCallId: number;

    /** 二进制消息体。 */
    payload: Uint8Array;

    /** 可选业务错误码。 */
    errorCode?: number;

    /** 可选业务错误消息。 */
    errorMessage?: string | null;
}

/**
 * 将标准数据包序列化为底层可发送的二进制数据。
 * @param packet 标准数据包。
 * @returns 序列化后的二进制数据。
 */
export function packetToJsonArrayBuffer(packet: JsonNetworkPacket): ArrayBuffer {
    const raw = JSON.stringify({
        cmd: packet.cmd,
        type: packet.type,
        seq: packet.seq,
        rpcCallId: packet.rpcCallId,
        errorCode: packet.errorCode ?? 0,
        errorMessage: packet.errorMessage ?? null,
        payload: Array.from(packet.payload)
    });

    const encoded = encodeUtf8(raw);
    if (encoded.byteOffset === 0 && encoded.byteLength === encoded.buffer.byteLength && encoded.buffer instanceof ArrayBuffer) {
        return encoded.buffer;
    }

    return encoded.buffer.slice(encoded.byteOffset, encoded.byteOffset + encoded.byteLength) as ArrayBuffer;
}

/**
 * JSON 数据包编解码公共基类。
 */
export abstract class JsonNetworkCodecBase<TPacket extends JsonNetworkPacket> {
    constructor(private readonly _unsupportedPayloadMessage: string) {
    }

    /**
     * 将框架请求对象编码为标准数据包。
     * @param request 框架请求对象。
     * @returns 标准数据包。
     */
    public encode(request: net.adapter.NetRequestObject): TPacket {
        return this.createPacket({
            cmd: Number(request.messageId),
            type: request.getMessageType(),
            seq: request.getSequence(),
            rpcCallId: request.getRpcCallId(),
            payload: encodeUtf8(JSON.stringify(request.message ?? {}))
        });
    }

    /**
     * 将底层原始数据解码为标准数据包。
     * @param data 底层原始数据。
     * @returns 标准数据包。
     */
    public decode(data: net.NetDataType): TPacket {
        const raw = JSON.parse(decodeUtf8(this.toUint8Array(data))) as {
            cmd: number;
            type?: net.NetMessageType | string | number;
            seq?: number;
            rpcCallId?: number;
            errorCode?: number;
            errorMessage?: string | null;
            payload?: number[];
        };
        const sequence = net.resolveNetMessageSequence(raw.seq, raw.rpcCallId);

        return this.createPacket({
            cmd: raw.cmd,
            type: net.resolveNetMessageType(raw.type),
            seq: sequence,
            rpcCallId: sequence,
            errorCode: raw.errorCode ?? 0,
            errorMessage: typeof raw.errorMessage === "string" ? raw.errorMessage : null,
            payload: Uint8Array.from(raw.payload ?? [])
        });
    }

    /**
     * 将标准数据包中的消息体解析为响应对象。
     * @param packet 标准数据包。
     * @returns 解析后的响应对象。
     */
    public parseBody(packet: TPacket): net.IResponseMessage {
        const json = decodeUtf8(packet.payload);
        if (!json) {
            return {
                errorCode: packet.errorCode ?? 0,
                errorMessage: packet.errorMessage ?? null
            } as net.IResponseMessage;
        }

        const body = JSON.parse(json) as Record<string, unknown>;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            throw new FlFrameworkException("Invalid JSON network packet body.");
        }
        const responseBody = body as Partial<net.IResponseMessage> & Record<string, unknown>;
        if (typeof responseBody.errorCode !== "number") {
            responseBody.errorCode = packet.errorCode ?? 0;
        }
        if (responseBody.errorMessage == null && typeof packet.errorMessage === "string") {
            responseBody.errorMessage = packet.errorMessage;
        }

        return responseBody as net.IResponseMessage;
    }

    /**
     * 将标准数据包序列化为底层可发送的二进制数据。
     * @param packet 标准数据包。
     * @returns 序列化后的二进制数据。
     */
    public packetToArrayBuffer(packet: TPacket): ArrayBuffer {
        return packetToJsonArrayBuffer(packet);
    }

    /**
     * 创建适配器侧使用的数据包对象。
     * @param packet 通用标准数据包。
     * @returns 适配器数据包对象。
     */
    protected abstract createPacket(packet: JsonNetworkPacket): TPacket;

    /**
     * 将支持的底层负载类型统一转换为 `Uint8Array`。
     * @param data 底层原始数据。
     * @returns 标准二进制负载。
     */
    protected toUint8Array(data: net.NetDataType): Uint8Array {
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
            return encodeUtf8(data);
        }

        throw new FlFrameworkException(this._unsupportedPayloadMessage);
    }
}
