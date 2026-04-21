import type {
    ITemplateHandshakeContext,
    ITemplateHandshakeExecutor
} from "../services/template-network-handshake-executor";
import type { ITemplateHandshakeResult } from "../services/template-bootstrap-config";
import { TemplateMockHandshakeExecutor } from "../services/template-mock-handshake-executor";

/**
 * 项目级网络握手执行器示例。
 * 真实项目可以在这里接入鉴权 SDK、网关分配与 proto 握手，而不是继续使用
 * template service 内部的 mock 实现。
 */
export class TemplateProjectHandshakeExecutor implements ITemplateHandshakeExecutor {
    private readonly _fallbackExecutor = new TemplateMockHandshakeExecutor();

    async execute(context: ITemplateHandshakeContext): Promise<ITemplateHandshakeResult> {
        context.reportProgress({
            phase: "discovering",
            progress: 0.05,
            currentGateway: context.config.network.gateway.name,
            message: "项目级握手执行器已接管，正在同步网关配置。"
        });

        const result = await this._fallbackExecutor.execute({
            ...context,
            reportProgress: (progress) => {
                context.reportProgress({
                    ...progress,
                    message: `[ProjectHandshake] ${progress.message}`
                });
            }
        });

        return {
            ...result,
            authMode: "project-runtime-bridge",
            routeKey: `${context.config.environment}:${result.gatewayName}:template-project`,
            message: `项目级握手执行器已完成接管，当前会话 ${result.sessionId} 可继续替换为真实鉴权链路。`
        };
    }
}
