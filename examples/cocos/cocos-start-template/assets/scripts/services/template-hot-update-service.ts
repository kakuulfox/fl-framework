import type {
    ITemplateBootstrapConfig,
    ITemplateHotUpdateProgress,
    ITemplateHotUpdateResult
} from "./template-bootstrap-config";
import type { ITemplateHotUpdateExecutor } from "./template-hot-update-executor";
import { TemplateMockHotUpdateExecutor } from "./template-mock-hot-update-executor";

/**
 * 示例热更服务。
 * 通过“服务调度 + 可替换执行器”的结构，为真实项目预留热更下载器、清单比对和资源更新接入点。
 */
export class TemplateHotUpdateService {
    /** 当前热更执行器。 */
    private static _executor: ITemplateHotUpdateExecutor | null = null;

    /** 设置热更执行器。 */
    static setExecutor(executor: ITemplateHotUpdateExecutor | null): void {
        this._executor = executor;
    }

    /** 执行示例热更流程。 */
    static async execute(
        config: ITemplateBootstrapConfig,
        onProgress?: (progress: ITemplateHotUpdateProgress) => void
    ): Promise<ITemplateHotUpdateResult> {
        const hotUpdateConfig = config.hotUpdate;
        if (!config.features.enableHotUpdate) {
            onProgress?.({
                phase: "skipped",
                progress: 1,
                downloadedBytes: 0,
                totalBytes: 0,
                currentBundle: null,
                message: "当前配置未启用热更流程，已直接跳过。"
            });
            return {
                state: "disabled",
                currentVersion: hotUpdateConfig.currentVersion,
                targetVersion: hotUpdateConfig.currentVersion,
                manifestVersion: hotUpdateConfig.manifestVersion,
                manifestSource: "disabled",
                packageBaseUrl: hotUpdateConfig.packageBaseUrl,
                changedBundles: [],
                downloadSizeBytes: 0,
                downloadedBytes: 0,
                downloadedBundles: [],
                appliedBundles: [],
                forceRestartAfterUpdate: false,
                message: "当前配置未启用热更流程，已直接跳过。"
            };
        }

        const executor = this._executor ?? new TemplateMockHotUpdateExecutor();
        return executor.execute({
            config,
            reportProgress: onProgress ?? (() => {})
        });
    }
}
