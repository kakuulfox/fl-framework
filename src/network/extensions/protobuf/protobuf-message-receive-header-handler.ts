import { NetDataType } from "../../enum/net-enum";
import { NetMessageType } from "../../enum/net-message-type";
import { BaseMessageReceiveHeaderHandler } from "../../impl/handler/base-message-receive-header-handler";
import { FlFrameworkException } from "../../../base/framework/core/fl-framework-exception";

const PROTOBUF_HEADER_LENGTH = 1 + 4 + 2 + 4 + 4;

export class ProtobufMessageReceiveHeaderHandler extends BaseMessageReceiveHeaderHandler {
    constructor() {
        super();
        this.msgHeaderLength = PROTOBUF_HEADER_LENGTH;
    }

    override handler(data: NetDataType): boolean {
        this.clear();
        const buffer = this.toUint8Array(data);
        if (buffer.byteLength < PROTOBUF_HEADER_LENGTH) {
            return false;
        }

        const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
        this.isCompressed = view.getUint8(0) === 1;
        this.msgLength = view.getInt32(1, false);
        this.id = view.getUint16(5, false);
        this.sequence = view.getInt32(7, false);
        this.rpcCallId = this.sequence;
        this.messageType = NetMessageType.Unknown;
        this.errorCode = view.getInt32(11, false);
        this.errorMessage = null;

        const bodyEnd = PROTOBUF_HEADER_LENGTH + this.msgLength;
        if (this.msgLength < 0 || bodyEnd > buffer.byteLength) {
            this.clear();
            return false;
        }

        this.bodyData = buffer.slice(PROTOBUF_HEADER_LENGTH, bodyEnd);
        return true;
    }

    private toUint8Array(data: NetDataType): Uint8Array {
        if (data instanceof Uint8Array) {
            return data;
        }
        if (ArrayBuffer.isView(data)) {
            return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        }
        if (data instanceof ArrayBuffer) {
            return new Uint8Array(data);
        }
        throw new FlFrameworkException("Unsupported protobuf packet data type.");
    }
}
