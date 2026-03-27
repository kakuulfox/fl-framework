import { IReference } from "../../../base/reference-pool/i-reference";

/**
 * 网络消息基类。
 * 所有请求消息、推送消息和响应消息都可以围绕该抽象基类建立引用池生命周期。
 */
export abstract class IMessage implements IReference {
    /**
     * 清理消息内部状态，供引用池回收时复用。
     * @returns 清理结果。
     */
    abstract clear(): void;
}
