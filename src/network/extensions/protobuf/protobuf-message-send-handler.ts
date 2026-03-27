import { BaseMessageSendHandler } from "../../impl/handler/base-message-send-handler";
import { NetRequestObject } from "../../adapter/index";
import { NetSendStream } from "../../adapter/index";

const PROTOBUF_HEADER_LENGTH = 1 + 4 + 2 + 4 + 4;

/**
 * protobuf 消息发送处理器。
 * 负责将消息体补齐为框架约定的 protobuf 包头格式。
 */
export class ProtobufMessageSendHandler extends BaseMessageSendHandler {
    constructor() {
        super();
        this._msgHeaderLength = PROTOBUF_HEADER_LENGTH;
        this._limitCompressLength = Number.MAX_SAFE_INTEGER;
    }

    override handler(sendStream: NetSendStream, request: NetRequestObject): boolean {
        const bodyBuffer = this.toUint8Array(sendStream.getNetData());
        const packet = new Uint8Array(PROTOBUF_HEADER_LENGTH + bodyBuffer.length);
        const view = new DataView(packet.buffer);

        view.setUint8(0, 0);
        view.setInt32(1, bodyBuffer.length, false);
        view.setInt16(5, request.messageId as number, false);
        view.setInt32(7, request.getRpcCallId(), false);
        view.setInt32(11, 0, false);
        packet.set(bodyBuffer, PROTOBUF_HEADER_LENGTH);

        sendStream.setNetData(packet.buffer);
        this._isCompressed = false;
        return true;
    }

    private toUint8Array(data: unknown): Uint8Array {
        if (data instanceof Uint8Array) {
            return data;
        }
        if (ArrayBuffer.isView(data)) {
            return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        }
        if (data instanceof ArrayBuffer) {
            return new Uint8Array(data);
        }
        throw new Error("Protobuf message body must be binary data.");
    }
}
