import type {
    ITemplateHotUpdateContext,
    ITemplateHotUpdateExecutor
} from "../services/template-hot-update-executor";
import type { ITemplateHotUpdateResult } from "../services/template-bootstrap-config";
import { TemplateMockHotUpdateExecutor } from "../services/template-mock-hot-update-executor";

/**
 * 项目级热更执行器示例。
 * 这里刻意不直接在 `FrameworkEntry` 中写热更逻辑，而是通过项目侧执行器承接。
 */
export class TemplateProjectHotUpdateExecutor implements ITemplateHotUpdateExecutor {
    private readonly _fallbackExecutor = new TemplateMockHotUpdateExecutor();

    async execute(context: ITemplateHotUpdateContext): Promise<ITemplateHotUpdateResult> {
        context.reportProgress({
            phase: "checking",
            progress: 0.02,
            downloadedBytes: 0,
            totalBytes: context.config.hotUpdate.estimatedDownloadBytes,
            currentBundle: null,
            message: "项目级热更执行器已接管，正在准备版本检查。"
        });

        const result = await this._fallbackExecutor.execute({
            ...context,
            reportProgress: (progress) => {
                context.reportProgress({
                    ...progress,
                    message: `[ProjectHotUpdate] ${progress.message}`
                });
            }
        });

        return {
            ...result,
            manifestSource: result.manifestSource.startsWith("mock-manifest://")
                ? `project-hot-update://${context.config.environment}/${context.config.projectName}`
                : result.manifestSource,
            message: `[ProjectHotUpdate] ${result.message}`
        };
    }
}
