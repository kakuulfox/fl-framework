import type { net } from "fl-framework";
import type {
    ITemplateHandshakeContext,
    ITemplateHandshakeExecutor
} from "./template-network-handshake-executor";
import type { ITemplateHandshakeResult } from "./template-bootstrap-config";

/**
 * 示例默认握手执行器。
 * 当前实现只生成 template 级 mock 握手结果，后续项目可整体替换。
 */
export class TemplateMockHandshakeExecutor implements ITemplateHandshakeExecutor {
    /** 执行 mock 握手并返回结果。 */
    async execute(context: ITemplateHandshakeContext): Promise<ITemplateHandshakeResult> {
        const gateway = context.config.network.gateway;
        const backupGateway = context.config.network.backupGateways[0] ?? gateway;
        const handshakeStages = [
            "discover-gateway",
            "authenticate",
            "select-gateway",
            "ready"
        ];

        context.reportProgress({
            phase: "discovering",
            progress: 0.2,
            currentGateway: gateway.name,
            message: `正在发现接入点：${gateway.name}`
        });
        await this.delay(120);

        context.reportProgress({
            phase: "authenticating",
            progress: 0.55,
            currentGateway: gateway.name,
            message: `正在进行登录前鉴权：${context.config.network.handshakeProtocol}`
        });
        await this.delay(160);

        context.reportProgress({
            phase: "selecting-gateway",
            progress: 0.82,
            currentGateway: backupGateway.name,
            message: `正在选择最终网关：${backupGateway.name}`
        });
        await this.delay(120);

        context.reportProgress({
            phase: "ready",
            progress: 1,
            currentGateway: gateway.name,
            message: `网络链路已就绪，当前网关：${gateway.name}`
        });

        return {
            channelId: context.config.network.defaultChannelId,
            channelState: this.resolveChannelStateLabel(context.channelState),
            protocol: context.config.network.handshakeProtocol,
            gatewayName: gateway.name,
            gatewayUrl: gateway.url,
            gatewayProtocols: gateway.protocols.slice(),
            authMode: "mock-token",
            handshakeStages,
            routeKey: `${context.config.environment}:${gateway.name}:lobby`,
            message: context.config.handshakeMessage,
            sessionId: `template-session-${Date.now()}`,
            authToken: `template-token-${Date.now()}`
        };
    }

    /** 模拟网络握手阶段等待。 */
    private delay(milliseconds: number): Promise<void> {
        return new Promise((resolve) => {
            setTimeout(resolve, milliseconds);
        });
    }

    /** 将通道状态映射为中文标签。 */
    private resolveChannelStateLabel(state: net.NetChannelState | null): string {
        switch (state) {
            case 0:
                return "未连接";
            case 1:
                return "连接中";
            case 2:
                return "已连接";
            case 3:
                return "关闭中";
            case 4:
                return "已销毁";
            default:
                return "未知";
        }
    }
}
