import * as protobufjs from "protobufjs/light";
import { FlFrameworkException } from "../../../base/framework/core/fl-framework-exception";
import { BaseNetworkChannelHelper } from "../../adapter/index";
import { NetBinaryType, NetDataType } from "../../enum/net-enum";
import { NetMessageType } from "../../enum/net-message-type";
import { INetChannel } from "../../interface/i-net-channel";
import { IResponseMessage } from "../../interface/message/i-response-message";
import { NetRequestObject } from "../../adapter/index";
import { NetResponseObject } from "../../adapter/index";
import { NetSendStream } from "../../adapter/index";
import { ProtobufMessageReceiveBodyHandler } from "./protobuf-message-receive-body-handler";
import { ProtobufMessageReceiveHeaderHandler } from "./protobuf-message-receive-header-handler";
import { ProtobufMessageSendHandler } from "./protobuf-message-send-handler";
import { installProtobufReflectionRuntime } from "./protobuf-reflection-runtime";

installProtobufReflectionRuntime(protobufjs);

type ProtobufLookup = protobufjs.Type | protobufjs.Enum;

type CachedCmdProtocolMeta = {
    readonly isPush: boolean;
    readonly reqName: string;
    readonly resName: string;
    readonly reqType: protobufjs.Type | null;
    readonly resType: protobufjs.Type | null;
};

/**
 * Protobuf 网络通道辅助器。
 * 负责在 protobuf 消息定义和框架网络通道之间建立命令号、消息类型与消息体的映射关系。
 *
 * 当前默认兼容 Cocos 项目常见的 `MessageEnum + CMD_XXX_RQ/RS/PUSH` 命名规则，
 * 并继续兼容旧包头里的 `rpcCallId` 字段。
 */
export class ProtobufNetworkChannelHelper extends BaseNetworkChannelHelper {
    private readonly _lookupMap: Record<string, ProtobufLookup> = {};
    private readonly _messageNameToCmdMap: Record<string, number> = {};
    private readonly _cmdToMessageNameMap: Record<number, string> = {};
    private readonly _cmdMetaMap: Map<number, CachedCmdProtocolMeta> = new Map();
    private _isInit = false;

    override get binaryType(): NetBinaryType {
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
        this._cmdMetaMap.clear();

        for (const key of nestedKeys) {
            const resolved = root.lookup(key) as ProtobufLookup;
            if (resolved instanceof protobufjs.Type) {
                resolved.setup();
            }
            this._lookupMap[key] = resolved;
        }

        const messageEnum = this._lookupMap["MessageEnum"] as protobufjs.Enum | undefined;
        if (messageEnum) {
            for (const [name, value] of Object.entries(messageEnum.values) as Array<[string, number]>) {
                this._messageNameToCmdMap[name] = value;
                this._cmdToMessageNameMap[value] = name;
                const reqName = this.getMessageNameByCmdEnum(name, false);
                const resName = this.getMessageNameByCmdEnum(name, true);
                const reqLookup = reqName ? this._lookupMap[reqName] : undefined;
                const resLookup = resName ? this._lookupMap[resName] : undefined;
                this._cmdMetaMap.set(value, {
                    isPush: this.isPushMessageEnum(name),
                    reqName,
                    resName,
                    reqType: reqLookup instanceof protobufjs.Type ? reqLookup : null,
                    resType: resLookup instanceof protobufjs.Type ? resLookup : null
                });
            }
        }

        this._isInit = true;
    }

    override serializeMessage(sendStream: NetSendStream, request: NetRequestObject): boolean {
        const cmd = Number(request.messageId);
        const meta = this._cmdMetaMap.get(cmd);
        const messageType = meta?.reqType ?? this.getMessageType(meta ? meta.reqName : this.getMessageNameByCmd(cmd));
        const buffer = messageType.encode(request.message as unknown as Record<string, unknown>).finish();
        sendStream.setNetData(buffer);
        return this._channel?.messageSendHandler?.handler(sendStream, request) ?? false;
    }

    override deserializeMessageHeader(data: NetDataType): boolean {
        const result = this._channel?.messageReceiveHeaderHandler?.handler(data) ?? false;
        if (!result || !this._channel?.messageReceiveHeaderHandler) {
            return result;
        }

        const headerHandler = this._channel.messageReceiveHeaderHandler;
        headerHandler.messageType = this.resolveReceiveMessageType(Number(headerHandler.id), headerHandler.sequence);
        return true;
    }

    override deserializeMessageBody(data: NetDataType, responseObject: NetResponseObject): boolean {
        const bodyData = this.toUint8Array(data);
        const cmd = Number(responseObject.messageId);
        const meta = this._cmdMetaMap.get(cmd);
        const messageType = meta?.resType ?? this.getMessageType(meta ? meta.resName : this.getMessageNameByCmd(cmd, true));
        const decoded = messageType.decode(bodyData);
        const message = messageType.toObject(decoded, {
            longs: String,
            defaults: false
        }) as IResponseMessage;

        if (!message.errorCode) {
            message.errorCode = responseObject.getErrorCode();
        }

        return this._channel?.messageReceiveBodyHandler?.handler(message as unknown as NetDataType, responseObject) ?? false;
    }

    /**
     * 根据消息枚举名查询对应命令号。
     * @param key protobuf 中定义的消息枚举名。
     * @returns 对应命令号；未初始化或不存在时返回 `0`。
     */
    getMessageCmd(key: string): number {
        if (!this._isInit) {
            return 0;
        }
        return this._messageNameToCmdMap[key] || 0;
    }

    /**
     * 根据命令号推导 protobuf 消息类型名。
     * @param cmd 消息命令号。
     * @param isResponse 是否按响应消息规则推导。
     * @returns protobuf 消息类型名；未找到时返回空字符串。
     */
    getMessageNameByCmd(cmd: number, isResponse = false): string {
        if (!this._isInit) {
            return "";
        }
        const meta = this._cmdMetaMap.get(cmd);
        if (meta) {
            return isResponse ? meta.resName : meta.reqName;
        }

        const enumName = this.getMessageEnumNameByCmd(cmd);
        return enumName ? this.getMessageNameByCmdEnum(enumName, isResponse) : "";
    }

    /**
     * 根据命令号查询原始消息枚举名。
     * @param cmd 消息命令号。
     * @returns `MessageEnum` 中定义的枚举名；未找到时返回空字符串。
     */
    getMessageEnumNameByCmd(cmd: number): string {
        if (!this._isInit) {
            return "";
        }

        return this._cmdToMessageNameMap[cmd] ?? "";
    }

    /**
     * 根据消息枚举名称推导 protobuf 消息类型名。
     *
     * 默认规则：
     * - `CMD_CREATE_ACTOR_RQ -> CreateActorRq`
     * - `CMD_CREATE_ACTOR_RQ` 的响应类型推导为 `CreateActorRs`
     * - `CMD_XXX_PUSH` 推导为 `Sync...Rs`
     *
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

    /**
     * 根据 protobuf 命令号和序号推导接收消息语义。
     * 兼容当前项目的生成规则：
     * - `CMD_XXX_PUSH -> Push`
     * - 非 push 且 `sequence > 0` 时视为 `Response`
     * - 其余情况回退为 `Unknown`，交由上层继续判断
     *
     * @param cmd 消息命令号。
     * @param sequence 消息序号。
     * @returns 推导后的消息语义类型。
     */
    resolveReceiveMessageType(cmd: number, sequence: number): NetMessageType {
        const meta = this._cmdMetaMap.get(cmd);
        if (meta ? meta.isPush : this.isPushMessageEnum(this.getMessageEnumNameByCmd(cmd))) {
            return NetMessageType.Push;
        }

        if (sequence > 0) {
            return NetMessageType.Response;
        }

        return NetMessageType.Unknown;
    }

    /**
     * 判断消息枚举名是否为服务端推送。
     * @param enumName `MessageEnum` 中定义的枚举名。
     * @returns 是否是以 `_PUSH` 结尾的推送消息。
     */
    isPushMessageEnum(enumName: string): boolean {
        return !!enumName && enumName.endsWith("_PUSH");
    }

    private getMessageType(name: string): protobufjs.Type {
        if (!name) {
            throw new FlFrameworkException("Protobuf message name is invalid.");
        }

        const messageType = this._lookupMap[name];
        if (!messageType || !(messageType instanceof protobufjs.Type)) {
            throw new FlFrameworkException(`Can not find protobuf message type ${name}.`);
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
        throw new FlFrameworkException("Unsupported protobuf body data type.");
    }
}
