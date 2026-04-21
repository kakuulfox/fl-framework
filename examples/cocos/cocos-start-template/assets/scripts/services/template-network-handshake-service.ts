import { FLFrameworkLaunch, net } from "fl-framework";
import type {
    ITemplateBootstrapConfig,
    ITemplateHandshakeProgress,
    ITemplateHandshakeResult
} from "./template-bootstrap-config";
import type { ITemplateHandshakeExecutor } from "./template-network-handshake-executor";
import { TemplateMockHandshakeExecutor } from "./template-mock-handshake-executor";

/**
 * 示例网络握手服务。
 * 通过“服务调度 + 可替换执行器”的结构，提供 template 级握手骨架。
 */
export class TemplateNetworkHandshakeService {
    /** 当前握手执行器。 */
    private static _executor: ITemplateHandshakeExecutor | null = null;

    /** 设置握手执行器。 */
    static setExecutor(executor: ITemplateHandshakeExecutor | null): void {
        this._executor = executor;
    }

    /** 执行示例握手流程。 */
    static async performHandshake(
        config: ITemplateBootstrapConfig,
        delaySeconds: number,
        onProgress?: (progress: ITemplateHandshakeProgress) => void
    ): Promise<ITemplateHandshakeResult> {
        const networkModule = FLFrameworkLaunch.getModule(net.NetworkModule);
        const channelId = config.network.defaultChannelId;
        if (!networkModule.hasNetChannel(channelId)) {
            throw new Error(`网络通道 ${channelId} 未注册。`);
        }

        await this.delaySeconds(delaySeconds);
        const channelState = networkModule.getNetChannelState(channelId);
        const executor = this.resolveExecutor(config);
        return executor.execute({
            config,
            channelState,
            reportProgress: onProgress ?? (() => {})
        });
    }

    /** 解析当前应使用的握手执行器。 */
    private static resolveExecutor(config: ITemplateBootstrapConfig): ITemplateHandshakeExecutor {
        if (this._executor) {
            return this._executor;
        }

        if (!config.features.enableMockHandshake) {
            throw new Error("当前配置已关闭 mock 握手，但未注入自定义握手执行器。");
        }

        return new TemplateMockHandshakeExecutor();
    }

    /** 等待指定秒数。 */
    private static delaySeconds(seconds: number): Promise<void> {
        return new Promise((resolve) => {
            setTimeout(resolve, Math.max(0, seconds) * 1000);
        });
    }
}
