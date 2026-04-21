import { procedure } from "fl-framework";
import { TemplateConfigService } from "../services/template-config-service";
import { TemplateLaunchState } from "../services/template-launch-state";
import { TemplateNetworkHandshakeService } from "../services/template-network-handshake-service";
import { TemplatePreloadProcedure } from "./template-preload-procedure";

/**
 * 示例网络准备流程。
 * 负责基于启动配置检查网络通道并生成握手结果，作为登录前网络准备的挂点。
 */
export class TemplateNetworkPrepareProcedure extends procedure.ProcedureBase {
    /** 当前网络准备任务是否已经启动。 */
    private _started = false;

    /** 当前网络准备任务是否已经完成。 */
    private _completed = false;

    override onEnter(): void {
        this._started = false;
        this._completed = false;
        TemplateLaunchState.markNetworkRunning("正在检查默认网络通道并执行 template 握手...");
    }

    /**
     * 启动网络准备流程，完成后切到资源预热流程。
     * @param procedureOwner 流程所属状态机。
     */
    override onUpdate(procedureOwner: procedure.ProcedureOwner): void {
        if (this._completed) {
            this.changeState(procedureOwner, TemplatePreloadProcedure);
            return;
        }

        if (this._started) {
            return;
        }

        this._started = true;
        void this.prepareNetwork();
    }

    /** 异步执行 template 握手流程，并写入共享状态。 */
    private async prepareNetwork(): Promise<void> {
        const snapshot = TemplateLaunchState.snapshot();
        const config = snapshot.bootstrapConfig ?? TemplateConfigService.createFallbackConfig();

        try {
            const result = await TemplateNetworkHandshakeService.performHandshake(
                config,
                config.network.handshakeDelaySeconds,
                (progress) => {
                    TemplateLaunchState.updateNetworkProgress(progress);
                }
            );
            TemplateLaunchState.markNetworkSuccess(
                result,
                `握手完成：通道 ${result.channelId} / ${result.channelState} / ${result.gatewayName}`
            );
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            TemplateLaunchState.markNetworkFailed(`网络准备失败：${errorMessage}`);
        } finally {
            this._completed = true;
        }
    }
}
