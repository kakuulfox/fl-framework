import type {
    ITemplateHotUpdateContext,
    ITemplateHotUpdateExecutor
} from "./template-hot-update-executor";
import type { ITemplateHotUpdateResult } from "./template-bootstrap-config";

/**
 * 示例默认热更执行器。
 * 当前实现提供可替换的 mock 热更骨架，用于演示“配置驱动 + 执行器替换”的接入方式。
 */
export class TemplateMockHotUpdateExecutor implements ITemplateHotUpdateExecutor {
    /** 执行 mock 热更检查。 */
    async execute(context: ITemplateHotUpdateContext): Promise<ITemplateHotUpdateResult> {
        const { config } = context;
        const hotUpdateConfig = config.hotUpdate;
        const changedBundles = hotUpdateConfig.changedBundles.slice();
        const manifestSource = hotUpdateConfig.manifestUrl || `mock-manifest://${config.environment}/${config.projectName}`;
        const releasePhase = hotUpdateConfig.releasePhase;
        const hasUpdate = hotUpdateConfig.targetVersion !== hotUpdateConfig.currentVersion
            || changedBundles.length > 0
            || hotUpdateConfig.estimatedDownloadBytes > 0;

        if (releasePhase === "disabled") {
            context.reportProgress({
                phase: "skipped",
                progress: 1,
                downloadedBytes: 0,
                totalBytes: 0,
                currentBundle: null,
                message: "热更发布门控为 disabled，已跳过。"
            });
            return {
                state: "disabled",
                currentVersion: hotUpdateConfig.currentVersion,
                targetVersion: hotUpdateConfig.currentVersion,
                manifestVersion: hotUpdateConfig.manifestVersion,
                manifestSource,
                packageBaseUrl: hotUpdateConfig.packageBaseUrl,
                changedBundles,
                downloadSizeBytes: 0,
                downloadedBytes: 0,
                downloadedBundles: [],
                appliedBundles: [],
                forceRestartAfterUpdate: false,
                message: "热更发布门控为 disabled，已跳过 mock 热更。"
            };
        }

        if (releasePhase === "rollback" || releasePhase === "rollback_to_embedded") {
            context.reportProgress({
                phase: "applying",
                progress: 0.6,
                downloadedBytes: 0,
                totalBytes: 0,
                currentBundle: null,
                message: releasePhase === "rollback" ? "正在模拟回滚到本地上一版本。" : "正在模拟回滚到包体内置资源。"
            });
            await this.delay(160);
            context.reportProgress({
                phase: "completed",
                progress: 1,
                downloadedBytes: 0,
                totalBytes: 0,
                currentBundle: null,
                message: "mock 回滚流程已完成。"
            });
            return {
                state: "rolled-back",
                currentVersion: hotUpdateConfig.currentVersion,
                targetVersion: hotUpdateConfig.targetVersion,
                manifestVersion: hotUpdateConfig.manifestVersion,
                manifestSource,
                packageBaseUrl: hotUpdateConfig.packageBaseUrl,
                changedBundles,
                downloadSizeBytes: 0,
                downloadedBytes: 0,
                downloadedBundles: [],
                appliedBundles: [],
                forceRestartAfterUpdate: hotUpdateConfig.forceRestartAfterUpdate,
                message: releasePhase === "rollback"
                    ? "已完成 mock 本地版本槽回滚。"
                    : "已完成 mock 包体内置资源回滚。"
            };
        }

        context.reportProgress({
            phase: "checking",
            progress: 0.1,
            downloadedBytes: 0,
            totalBytes: hotUpdateConfig.estimatedDownloadBytes,
            currentBundle: null,
            message: `正在检查热更清单：${hotUpdateConfig.manifestVersion}`
        });
        await this.delay(180);

        if (!hasUpdate) {
            context.reportProgress({
                phase: "completed",
                progress: 1,
                downloadedBytes: 0,
                totalBytes: 0,
                currentBundle: null,
                message: "版本检查完成，当前无需更新资源。"
            });
            return {
                state: "up-to-date",
                currentVersion: hotUpdateConfig.currentVersion,
                targetVersion: hotUpdateConfig.currentVersion,
                manifestVersion: hotUpdateConfig.manifestVersion,
                manifestSource,
                packageBaseUrl: hotUpdateConfig.packageBaseUrl,
                changedBundles,
                downloadSizeBytes: 0,
                downloadedBytes: 0,
                downloadedBundles: [],
                appliedBundles: [],
                forceRestartAfterUpdate: false,
                message: "已完成 mock 热更检查，当前无需更新资源。"
            };
        }

        if (releasePhase === "activate" && !hotUpdateConfig.allowDownloadOnActivate) {
            context.reportProgress({
                phase: "completed",
                progress: 1,
                downloadedBytes: 0,
                totalBytes: hotUpdateConfig.estimatedDownloadBytes,
                currentBundle: null,
                message: `目标版本 ${hotUpdateConfig.targetVersion} 尚未预下载，等待下次预下载完成后激活。`
            });
            return {
                state: "waiting",
                currentVersion: hotUpdateConfig.currentVersion,
                targetVersion: hotUpdateConfig.targetVersion,
                manifestVersion: hotUpdateConfig.manifestVersion,
                manifestSource,
                packageBaseUrl: hotUpdateConfig.packageBaseUrl,
                changedBundles,
                downloadSizeBytes: hotUpdateConfig.estimatedDownloadBytes,
                downloadedBytes: 0,
                downloadedBundles: [],
                appliedBundles: [],
                forceRestartAfterUpdate: false,
                message: `发布门控进入 activate，但 mock 本地没有 ready 版本，且不允许边下边激活。`
            };
        }

        const totalBytes = hotUpdateConfig.estimatedDownloadBytes;
        let downloadedBytes = 0;
        const downloadedBundles: string[] = [];
        const bundleCount = Math.max(1, changedBundles.length);
        for (let index = 0; index < changedBundles.length; index++) {
            const bundleName = changedBundles[index];
            const targetDownloadedBytes = Math.round(totalBytes * ((index + 1) / bundleCount));
            const chunkBytes = Math.max(1, targetDownloadedBytes - downloadedBytes);
            const stepCount = 3;
            for (let stepIndex = 1; stepIndex <= stepCount; stepIndex++) {
                const nextDownloadedBytes = stepIndex === stepCount
                    ? targetDownloadedBytes
                    : downloadedBytes + Math.round(chunkBytes / stepCount);
                downloadedBytes = Math.min(totalBytes, nextDownloadedBytes);
                context.reportProgress({
                    phase: "downloading",
                    progress: totalBytes <= 0 ? 0.6 : Math.min(0.9, downloadedBytes / totalBytes),
                    downloadedBytes,
                    totalBytes,
                    currentBundle: bundleName,
                    message: `正在下载 bundle：${bundleName}，${this.formatBytes(downloadedBytes)} / ${this.formatBytes(totalBytes)}`
                });
                await this.delay(120);
            }

            downloadedBundles.push(bundleName);
        }

        if (releasePhase === "preload") {
            context.reportProgress({
                phase: "completed",
                progress: 1,
                downloadedBytes: totalBytes,
                totalBytes,
                currentBundle: null,
                message: `预下载完成，共下载 ${downloadedBundles.length} 个 bundle，等待服务端激活门控。`
            });

            return {
                state: "preloaded",
                currentVersion: hotUpdateConfig.currentVersion,
                targetVersion: hotUpdateConfig.targetVersion,
                manifestVersion: hotUpdateConfig.manifestVersion,
                manifestSource,
                packageBaseUrl: hotUpdateConfig.packageBaseUrl,
                changedBundles,
                downloadSizeBytes: totalBytes,
                downloadedBytes: totalBytes,
                downloadedBundles,
                appliedBundles: [],
                forceRestartAfterUpdate: false,
                message: `已完成 mock 预下载，共下载 ${downloadedBundles.length} 个 bundle，尚未激活。`
            };
        }

        const appliedBundles: string[] = [];
        for (const bundleName of changedBundles) {
            context.reportProgress({
                phase: "applying",
                progress: 0.92 + (appliedBundles.length / Math.max(1, changedBundles.length)) * 0.07,
                downloadedBytes: totalBytes,
                totalBytes,
                currentBundle: bundleName,
                message: `正在应用热更资源：${bundleName}`
            });
            await this.delay(140);
            appliedBundles.push(bundleName);
        }

        context.reportProgress({
            phase: "completed",
            progress: 1,
            downloadedBytes: totalBytes,
            totalBytes,
            currentBundle: null,
            message: `热更资源已应用完成，共更新 ${appliedBundles.length} 个 bundle。`
        });

        return {
            state: "activated",
            currentVersion: hotUpdateConfig.currentVersion,
            targetVersion: hotUpdateConfig.targetVersion,
            manifestVersion: hotUpdateConfig.manifestVersion,
            manifestSource,
            packageBaseUrl: hotUpdateConfig.packageBaseUrl,
            changedBundles,
            downloadSizeBytes: totalBytes,
            downloadedBytes: totalBytes,
            downloadedBundles,
            appliedBundles,
            forceRestartAfterUpdate: hotUpdateConfig.forceRestartAfterUpdate,
            message: `已完成 mock 热更下载与激活，共更新 ${appliedBundles.length} 个 bundle，实际下载 ${this.formatBytes(totalBytes)}。`
        };
    }

    /** 模拟热更阶段等待。 */
    private delay(milliseconds: number): Promise<void> {
        return new Promise((resolve) => {
            setTimeout(resolve, milliseconds);
        });
    }

    /** 将字节数格式化为可读文本。 */
    private formatBytes(bytes: number): string {
        if (bytes >= 1024 * 1024) {
            return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
        }

        if (bytes >= 1024) {
            return `${(bytes / 1024).toFixed(2)} KB`;
        }

        return `${bytes} B`;
    }
}
