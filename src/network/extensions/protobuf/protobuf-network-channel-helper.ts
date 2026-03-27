import * as protobufjs from "protobufjs";
import { BaseNetworkChannelHelper } from "../../adapter/index";
import { NetDataType } from "../../enum/net-enum";
import { INetChannel } from "../../interface/i-net-channel";
import { IResponseMessage } from "../../interface/message/i-response-message";
import { NetRequestObject } from "../../adapter/index";
import { NetResponseObject } from "../../adapter/index";
import { NetSendStream } from "../../adapter/index";
import { ProtobufMessageReceiveBodyHandler } from "./protobuf-message-receive-body-handler";
import { ProtobufMessageReceiveHeaderHandler } from "./protobuf-message-receive-header-handler";
import { ProtobufMessageSendHandler } from "./protobuf-message-send-handler";

type ProtobufLookup = protobufjs.Type | protobufjs.Enum;

/**
 * protobuf 网络通道辅助器。
 * 负责在 protobuf 消息定义和框架网络通道之间建立命令号与消息体的映射关系。
 */
export class ProtobufNetworkChannelHelper extends BaseNetworkChannelHelper {
    private readonly _lookupMap: Record<string, ProtobufLookup> = {};
    private readonly _messageNameToCmdMap: Record<string, number> = {};
    private readonly _cmdToMessageNameMap: Record<number, string> = {};
    private _isInit = false;

    override get binaryType(): BinaryType {
        return "arraybuffer";
    }

    init(channel: INetChannel): void {
        this._channel = channel;
        this._channel.registerReceiveHeaderHandler(new ProtobufMessageReceiveHeaderHandler());
        this._channel.registerReceiveBodyHandler(new ProtobufMessageReceiveBodyHandler());
        this._channel.registerSendHandler(new ProtobufMessageSendHandler());
    }

    prepareConnect(): void {
    }

    /**
     * 初始化 protobuf 协议描述。
     * @param pbJson protobufjs 可识别的 JSON namespace 描述对象。
     */
    initProtocol(pbJson: protobufjs.INamespace): void {
        const root = protobufjs.Root.fromJSON(pbJson);
        const nestedKeys = Object.keys(pbJson.nested || {});

        for (const key of nestedKeys) {
            this._lookupMap[key] = root.lookup(key) as ProtobufLookup;
        }

        const messageEnum = this._lookupMap["MessageEnum"] as protobufjs.Enum | undefined;
        if (messageEnum) {
            for (const [name, value] of Object.entries(messageEnum.values) as Array<[string, number]>) {
                this._messageNameToCmdMap[name] = value;
                this._cmdToMessageNameMap[value] = name;
            }
        }

        this._isInit = true;
    }

    override serializeMessage(sendStream: NetSendStream, request: NetRequestObject): boolean {
        const cmd = request.messageId as number;
        const messageType = this.getMessageType(this.getMessageNameByCmd(cmd));
        const buffer = messageType.encode(request.message as unknown as Record<string, unknown>).finish();
        sendStream.setNetData(buffer);
        return this._channel.messageSendHandler?.handler(sendStream, request) ?? false;
    }

    override deserializeMessageHeader(data: NetDataType): boolean {
        return this._channel.messageReceiveHeaderHandler?.handler(data) ?? false;
    }

    override deserializeMessageBody(data: NetDataType, responseObject: NetResponseObject): boolean {
        const bodyData = this.toUint8Array(data);
        const messageType = this.getMessageType(this.getMessageNameByCmd(responseObject.messageId, true));
        const decoded = messageType.decode(bodyData);
        const message = messageType.toObject(decoded, {
            longs: String,
            defaults: false
        }) as IResponseMessage;

        if (!message.errorCode) {
            message.errorCode = responseObject.getErrorCode();
        }

        return this._channel.messageReceiveBodyHandler?.handler(message as unknown as NetDataType, responseObject) ?? false;
    }

    /**
     * 根据消息枚举名查询对应命令号。
     * @param key protobuf 中定义的消息枚举名。
     * @returns 对应命令号，未初始化或不存在时返回 0。
     */
    getMessageCmd(key: string): number {
        if (!this._isInit) {
            return 0;
        }
        return this._messageNameToCmdMap[key] || 0;
    }

    /**
     * 根据命令号查询 protobuf 消息名。
     * @param cmd 消息命令号。
     * @param isResponse 是否按响应消息规则推导。
     * @returns protobuf 消息类型名，未找到时返回空字符串。
     */
    getMessageNameByCmd(cmd: number, isResponse = false): string {
        if (!this._isInit) {
            return "";
        }

        const enumName = this._cmdToMessageNameMap[cmd];
        return enumName ? this.getMessageNameByCmdEnum(enumName, isResponse) : "";
    }

    /**
     * 根据消息枚举项名称推导 protobuf 消息类型名。
     * @param key 枚举项名称。
     * @param isResponse 是否按响应消息规则推导。
     * @returns protobuf 消息类型名。
     */
    getMessageNameByCmdEnum(key: string, isResponse = false): string {
        const keyList = key.split("_");
        let apiName = "";

        for (let index = 0; index < keyList.length; index++) {
            let currentKey = keyList[index];
            if (index === 0) {
                continue;
            }

            if (isResponse && index === keyList.length - 1 && currentKey !== "PUSH") {
                currentKey = "RS";
            }

            currentKey = currentKey.charAt(0).toUpperCase() + currentKey.slice(1).toLowerCase();
            apiName += currentKey;
        }

        if (keyList[keyList.length - 1] === "PUSH") {
            apiName = `Sync${apiName}Rs`;
        }

        return apiName;
    }

    private getMessageType(name: string): protobufjs.Type {
        if (!name) {
            throw new Error("Protobuf message name is invalid.");
        }

        const messageType = this._lookupMap[name];
        if (!messageType || !(messageType instanceof protobufjs.Type)) {
            throw new Error(`Can not find protobuf message type ${name}.`);
        }

        return messageType;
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
        throw new Error("Unsupported protobuf body data type.");
    }
}
