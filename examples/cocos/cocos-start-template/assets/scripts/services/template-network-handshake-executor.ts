import type { net } from "fl-framework";
import type {
    ITemplateBootstrapConfig,
    ITemplateHandshakeProgress,
    ITemplateHandshakeResult
} from "./template-bootstrap-config";

/** 示例握手上下文。 */
export interface ITemplateHandshakeContext {
    /** 启动配置。 */
    config: ITemplateBootstrapConfig;

    /** 当前默认通道状态。 */
    channelState: net.NetChannelState | null;

    /** 网络握手阶段进度回调。 */
    reportProgress: (progress: ITemplateHandshakeProgress) => void;
}

/**
 * 示例握手执行器接口。
 * 项目组可以直接替换默认实现，把 mock 握手切换成真实协议握手。
 */
export interface ITemplateHandshakeExecutor {
    /** 执行握手。 */
    execute(context: ITemplateHandshakeContext): Promise<ITemplateHandshakeResult>;
}
