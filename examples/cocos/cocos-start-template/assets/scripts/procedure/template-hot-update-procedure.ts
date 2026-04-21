import { procedure } from "fl-framework";
import { TemplateConfigService } from "../services/template-config-service";
import { TemplateHotUpdateService } from "../services/template-hot-update-service";
import { TemplateLaunchState } from "../services/template-launch-state";
import { TemplateNetworkPrepareProcedure } from "./template-network-prepare-procedure";

/**
 * 示例热更流程。
 * 负责承接配置加载后的热更检查，后续项目可以在这里替换成真实的清单校验、下载和资源切换流程。
 */
export class TemplateHotUpdateProcedure extends procedure.ProcedureBase {
    /** 当前热更任务是否已经启动。 */
    private _started = false;

    /** 当前热更任务是否已经完成。 */
    private _completed = false;

    override onEnter(): void {
        this._started = false;
        this._completed = false;
        TemplateLaunchState.markHotUpdateRunning("正在检查热更开关并准备执行 template 热更流程...");
    }

    /**
     * 启动热更流程，完成后切到网络准备流程。
     * @param procedureOwner 流程所属状态机。
     */
    override onUpdate(procedureOwner: procedure.ProcedureOwner): void {
        if (this._completed) {
            this.changeState(procedureOwner, TemplateNetworkPrepareProcedure);
            return;
        }

        if (this._started) {
            return;
        }

        this._started = true;
        void this.runHotUpdate();
    }

    /** 异步执行 template 热更流程，并写入共享状态。 */
    private async runHotUpdate(): Promise<void> {
        const snapshot = TemplateLaunchState.snapshot();
        const config = snapshot.bootstrapConfig ?? TemplateConfigService.createFallbackConfig();

        try {
            const result = await TemplateHotUpdateService.execute(config, (progress) => {
                TemplateLaunchState.updateHotUpdateProgress(progress);
            });
            TemplateLaunchState.markHotUpdateSuccess(
                result,
                `热更结果：${result.state} / ${result.targetVersion} / ${result.message}`
            );
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            TemplateLaunchState.markHotUpdateFailed(`热更阶段失败：${errorMessage}`);
        } finally {
            this._completed = true;
        }
    }
}
