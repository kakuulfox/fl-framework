import { IResponseMessage } from "./message/i-response-message";

/**
 * 可取消的 RPC 请求句柄。
 */
export interface INetRpcRequest<TResult extends IResponseMessage = IResponseMessage> {
    /**
     * 当前 RPC 请求序号。
     */
    readonly sequence: number;

    /**
     * 当前 RPC 请求结果。
     * 请求完成、超时、失败或取消后都会结束这个 Promise。
     */
    readonly task: Promise<TResult>;

    /**
     * 当前 RPC 请求是否已经结束。
     */
    readonly isCompleted: boolean;

    /**
     * 当前 RPC 请求是否由业务层主动取消。
     */
    readonly isCancelled: boolean;

    /**
     * 主动取消当前 RPC 请求。
     * 这里只会结束客户端本地等待，不负责通知服务端撤销业务处理。
     * @param reason 可选取消原因。
     * @returns 本次调用是否成功触发取消。
     */
    cancel(reason?: unknown): boolean;
}
