import { FlFrameworkException } from "../../base/framework/core/fl-framework-exception";
import { encodeUtf8 } from "../../util/utf8-codec";
import { NetDataType } from "../enum/net-enum";

/**
 * 长度前缀流式分帧器配置。
 * 用于 TCP / KCP 等面向字节流或分片传输协议的粘包拆包与半包重组。
 */
export interface LengthPrefixedFrameOptions {
    /**
     * 包头长度字段字节数，支持 `2`（uint16）或 `4`（uint32）。默认 `4`。
     */
    headerBytes?: 2 | 4;

    /**
     * 包头长度字段是否使用小端字节序。默认 `false`（网络标准大端序）。
     */
    littleEndian?: boolean;

    /**
     * 包头中的长度值是否包含包头自身字节数。
     * - `false`（默认）：长度值仅表示业务负载（Body）字节数，完整帧长 = `headerBytes + length`；
     * - `true`：长度值表示整帧总字节数，业务负载字节数 = `length - headerBytes`。
     */
    lengthIncludesHeader?: boolean;

    /**
     * 单帧业务负载允许的最大字节数，超出即判定为异常/恶意包头并抛出异常。
     * 默认 `4194304`（4 MB）。
     */
    maxFrameBytes?: number;

    /**
     * 是否允许业务负载长度为 `0` 的空帧（如极简裸心跳）。默认 `false`。
     */
    allowEmptyPayload?: boolean;

    /**
     * 接收重组缓冲区初始字节容量。默认 `4096`。
     */
    initialBufferBytes?: number;
}

const DEFAULT_HEADER_BYTES = 4;
const DEFAULT_MAX_FRAME_BYTES = 4 * 1024 * 1024;
const DEFAULT_INITIAL_BUFFER_BYTES = 4096;

/**
 * 纯 TypeScript 长度前缀流式拆包/封包器。
 * 具备自动紧凑化缓冲（避免高频 `slice` 分配）、粘包连续拆解、半包等待以及断线重连干净重置能力。
 */
export class LengthPrefixedPacketFramer {
    private readonly _headerBytes: 2 | 4;
    private readonly _littleEndian: boolean;
    private readonly _lengthIncludesHeader: boolean;
    private readonly _maxFrameBytes: number;
    private readonly _allowEmptyPayload: boolean;
    private readonly _initialBufferBytes: number;

    private _buffer: Uint8Array;
    private _readOffset = 0;
    private _writeOffset = 0;

    constructor(options: LengthPrefixedFrameOptions = {}) {
        const headerBytes = options.headerBytes ?? DEFAULT_HEADER_BYTES;
        if (headerBytes !== 2 && headerBytes !== 4) {
            throw new FlFrameworkException(`Unsupported frame headerBytes: ${String(headerBytes)}. Expected 2 or 4.`);
        }
        const maxFrameBytes = options.maxFrameBytes ?? DEFAULT_MAX_FRAME_BYTES;
        if (!Number.isInteger(maxFrameBytes) || maxFrameBytes <= 0) {
            throw new FlFrameworkException(`Invalid maxFrameBytes: ${String(maxFrameBytes)}.`);
        }
        if (headerBytes === 2) {
            const maxUint16Payload = (options.lengthIncludesHeader ? 0xffff - 2 : 0xffff);
            this._maxFrameBytes = Math.min(maxFrameBytes, maxUint16Payload);
        } else {
            this._maxFrameBytes = maxFrameBytes;
        }

        const initialBufferBytes = Math.max(
            headerBytes * 2,
            options.initialBufferBytes ?? DEFAULT_INITIAL_BUFFER_BYTES
        );

        this._headerBytes = headerBytes;
        this._littleEndian = options.littleEndian === true;
        this._lengthIncludesHeader = options.lengthIncludesHeader === true;
        this._allowEmptyPayload = options.allowEmptyPayload === true;
        this._initialBufferBytes = initialBufferBytes;
        this._buffer = new Uint8Array(initialBufferBytes);
    }

    /** 当前尚未凑齐完整帧的缓存字节数。 */
    public get pendingByteLength(): number {
        return this._writeOffset - this._readOffset;
    }

    /** 包头字节长度（2 或 4）。 */
    public get headerBytes(): 2 | 4 {
        return this._headerBytes;
    }

    /**
     * 清空未完成的半包残留数据，并在经历峰值大包扩容后收缩回常规缓冲容量。
     */
    public reset(): void {
        this._readOffset = 0;
        this._writeOffset = 0;
        if (this._buffer.byteLength > this._initialBufferBytes * 4) {
            this._buffer = new Uint8Array(this._initialBufferBytes);
        }
    }

    /**
     * 将单条业务数据包封装为带长度前缀的字节帧。
     * @param payload 待发送的原始消息负载。
     * @returns 包含长度包头与负载体的完整帧。
     */
    public encodeFrame(payload: NetDataType): Uint8Array {
        const payloadBytes = toPayloadBytes(payload);
        const payloadLength = payloadBytes.byteLength;
        if (!this._allowEmptyPayload && payloadLength === 0) {
            throw new FlFrameworkException("Cannot encode empty network frame payload.");
        }
        if (payloadLength > this._maxFrameBytes) {
            throw new FlFrameworkException(
                `Outgoing frame payload (${payloadLength} bytes) exceeds maxFrameBytes (${this._maxFrameBytes}).`
            );
        }

        const declaredLength = this._lengthIncludesHeader
            ? payloadLength + this._headerBytes
            : payloadLength;

        const frame = new Uint8Array(this._headerBytes + payloadLength);
        if (this._headerBytes === 2) {
            if (this._littleEndian) {
                frame[0] = declaredLength & 0xff;
                frame[1] = (declaredLength >>> 8) & 0xff;
            } else {
                frame[0] = (declaredLength >>> 8) & 0xff;
                frame[1] = declaredLength & 0xff;
            }
        } else if (this._littleEndian) {
            frame[0] = declaredLength & 0xff;
            frame[1] = (declaredLength >>> 8) & 0xff;
            frame[2] = (declaredLength >>> 16) & 0xff;
            frame[3] = (declaredLength >>> 24) & 0xff;
        } else {
            frame[0] = (declaredLength >>> 24) & 0xff;
            frame[1] = (declaredLength >>> 16) & 0xff;
            frame[2] = (declaredLength >>> 8) & 0xff;
            frame[3] = declaredLength & 0xff;
        }
        frame.set(payloadBytes, this._headerBytes);
        return frame;
    }

    /**
     * 推入一段底层收到的字节流分片，并提取所有已就绪的完整业务负载帧。
     * @param chunk 底层 Socket 收到的字节流分片。
     * @param outFrames 可选复用的输出数组。
     * @returns 本次解出的完整业务负载帧列表（无完整帧时返回空数组）。
     */
    public push(chunk: NetDataType, outFrames?: Uint8Array[]): Uint8Array[] {
        const frames = outFrames ?? [];
        frames.length = 0;

        const incoming = toPayloadBytes(chunk);
        const incomingLen = incoming.byteLength;
        if (incomingLen === 0) {
            return frames;
        }

        // Fast path: no pending bytes in internal buffer — decode complete frames directly from `incoming`
        // without copying complete frames into `this._buffer` first.
        if (this._readOffset === this._writeOffset) {
            this._readOffset = 0;
            this._writeOffset = 0;
            let cursor = 0;
            while (incomingLen - cursor >= this._headerBytes) {
                const declaredLength = this.readDeclaredLengthFrom(incoming, cursor);
                const payloadLength = this._lengthIncludesHeader
                    ? declaredLength - this._headerBytes
                    : declaredLength;

                if (payloadLength < 0 || (!this._allowEmptyPayload && payloadLength === 0)) {
                    this.reset();
                    throw new FlFrameworkException(
                        `Invalid incoming frame length: declared=${declaredLength}, payload=${payloadLength}.`
                    );
                }

                if (payloadLength > this._maxFrameBytes) {
                    this.reset();
                    throw new FlFrameworkException(
                        `Incoming frame payload (${payloadLength} bytes) exceeds maxFrameBytes (${this._maxFrameBytes}).`
                    );
                }

                const totalFrameBytes = this._headerBytes + payloadLength;
                if (incomingLen - cursor < totalFrameBytes) {
                    break;
                }

                const payloadStart = cursor + this._headerBytes;
                const payloadEnd = payloadStart + payloadLength;
                frames.push(incoming.slice(payloadStart, payloadEnd));
                cursor = payloadEnd;
            }

            if (cursor < incomingLen) {
                this.appendBytes(cursor === 0 ? incoming : incoming.subarray(cursor));
            }
            return frames;
        }

        this.appendBytes(incoming);

        while (this.pendingByteLength >= this._headerBytes) {
            const declaredLength = this.readDeclaredLengthFrom(this._buffer, this._readOffset);
            const payloadLength = this._lengthIncludesHeader
                ? declaredLength - this._headerBytes
                : declaredLength;

            if (payloadLength < 0 || (!this._allowEmptyPayload && payloadLength === 0)) {
                this.reset();
                throw new FlFrameworkException(
                    `Invalid incoming frame length: declared=${declaredLength}, payload=${payloadLength}.`
                );
            }

            if (payloadLength > this._maxFrameBytes) {
                this.reset();
                throw new FlFrameworkException(
                    `Incoming frame payload (${payloadLength} bytes) exceeds maxFrameBytes (${this._maxFrameBytes}).`
                );
            }

            const totalFrameBytes = this._headerBytes + payloadLength;
            if (this.pendingByteLength < totalFrameBytes) {
                break;
            }

            const payloadStart = this._readOffset + this._headerBytes;
            const payloadEnd = payloadStart + payloadLength;
            frames.push(this._buffer.slice(payloadStart, payloadEnd));
            this._readOffset = payloadEnd;
        }

        if (this._readOffset === this._writeOffset) {
            this._readOffset = 0;
            this._writeOffset = 0;
        }

        return frames;
    }

    private readDeclaredLengthFrom(b: Uint8Array, offset: number): number {
        if (this._headerBytes === 2) {
            return this._littleEndian
                ? (b[offset] | (b[offset + 1] << 8))
                : ((b[offset] << 8) | b[offset + 1]);
        }
        return this._littleEndian
            ? ((b[offset] | (b[offset + 1] << 8) | (b[offset + 2] << 16) | (b[offset + 3] << 24)) >>> 0)
            : (((b[offset] << 24) | (b[offset + 1] << 16) | (b[offset + 2] << 8) | b[offset + 3]) >>> 0);
    }

    private appendBytes(incoming: Uint8Array): void {
        if (this._readOffset === this._writeOffset) {
            this._readOffset = 0;
            this._writeOffset = 0;
        }

        const unread = this._writeOffset - this._readOffset;
        const requiredTotal = unread + incoming.byteLength;
        const tailSpace = this._buffer.byteLength - this._writeOffset;

        if (tailSpace < incoming.byteLength) {
            if (
                requiredTotal <= this._buffer.byteLength &&
                this._readOffset > 0 &&
                (unread === 0 || this._readOffset >= (this._buffer.byteLength >>> 1))
            ) {
                this._buffer.copyWithin(0, this._readOffset, this._writeOffset);
                this._readOffset = 0;
                this._writeOffset = unread;
            } else {
                let nextCapacity = Math.max(this._buffer.byteLength, DEFAULT_INITIAL_BUFFER_BYTES);
                while (nextCapacity < requiredTotal) {
                    nextCapacity *= 2;
                }
                const nextBuffer = new Uint8Array(nextCapacity);
                if (unread > 0) {
                    nextBuffer.set(this._buffer.subarray(this._readOffset, this._writeOffset), 0);
                }
                this._buffer = nextBuffer;
                this._readOffset = 0;
                this._writeOffset = unread;
            }
        }

        this._buffer.set(incoming, this._writeOffset);
        this._writeOffset += incoming.byteLength;
    }
}

function toPayloadBytes(data: NetDataType): Uint8Array {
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

    throw new FlFrameworkException("Unsupported network frame payload type. Expected ArrayBuffer, ArrayBufferView, or string.");
}
