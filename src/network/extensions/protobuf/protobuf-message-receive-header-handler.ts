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

        this.isCompressed = buffer[0] === 1;
        this.msgLength = (buffer[1] << 24) | (buffer[2] << 16) | (buffer[3] << 8) | buffer[4];
        this.id = (buffer[5] << 8) | buffer[6];
        this.sequence = (buffer[7] << 24) | (buffer[8] << 16) | (buffer[9] << 8) | buffer[10];
        this.rpcCallId = this.sequence;
        this.messageType = NetMessageType.Unknown;
        this.errorCode = (buffer[11] << 24) | (buffer[12] << 16) | (buffer[13] << 8) | buffer[14];
        this.errorMessage = null;

        const bodyEnd = PROTOBUF_HEADER_LENGTH + this.msgLength;
        if (this.msgLength < 0 || bodyEnd > buffer.byteLength) {
            this.clear();
            return false;
        }

        this.bodyData = buffer.subarray(PROTOBUF_HEADER_LENGTH, bodyEnd);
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
