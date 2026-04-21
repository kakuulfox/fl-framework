import { procedure } from "fl-framework";
import { TemplateConfigService } from "../services/template-config-service";
import { TemplateLaunchState } from "../services/template-launch-state";
import { TemplateHotUpdateProcedure } from "./template-hot-update-procedure";

/**
 * 示例配置加载流程。
 * 负责加载并校验 template 启动配置，作为热更、远程配置和表数据初始化的前置步骤。
 */
export class TemplateConfigLoadProcedure extends procedure.ProcedureBase {
    /** 当前配置加载任务是否已经启动。 */
    private _started = false;

    /** 当前配置加载任务是否已经完成。 */
    private _completed = false;

    override onEnter(): void {
        this._started = false;
        this._completed = false;
        TemplateLaunchState.markConfigRunning("正在加载 template 启动配置...");
    }

    /**
     * 启动配置加载流程，完成后切到热更流程。
     * @param procedureOwner 流程所属状态机。
     */
    override onUpdate(procedureOwner: procedure.ProcedureOwner): void {
        if (this._completed) {
            this.changeState(procedureOwner, TemplateHotUpdateProcedure);
            return;
        }

        if (this._started) {
            return;
        }

        this._started = true;
        void this.loadBootstrapConfig();
    }

    /** 异步加载 template 启动配置，并写入共享状态。 */
    private async loadBootstrapConfig(): Promise<void> {
        try {
            const config = await TemplateConfigService.loadBootstrapConfig();
            TemplateLaunchState.markConfigSuccess(
                config,
                `配置已加载：${config.projectName} / ${config.environment} / ${config.configVersion}`
            );
        } catch (error) {
            const fallback = TemplateConfigService.createFallbackConfig();
            const errorMessage = error instanceof Error ? error.message : String(error);
            TemplateLaunchState.markConfigFailed(
                fallback,
                `配置加载失败，已回退到默认配置：${errorMessage}`
            );
        } finally {
            this._completed = true;
        }
    }
}
