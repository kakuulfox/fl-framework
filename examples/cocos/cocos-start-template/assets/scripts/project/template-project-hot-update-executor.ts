import type {
    ITemplateHotUpdateContext,
    ITemplateHotUpdateExecutor
} from "../services/template-hot-update-executor";
import type {
    ITemplateHotUpdateProgress,
    ITemplateHotUpdateResult
} from "../services/template-bootstrap-config";
import { TemplateMockHotUpdateExecutor } from "../services/template-mock-hot-update-executor";
import {
    createCocosNativeHotUpdateService
} from "fl-framework";
import type {
    CocosHotUpdateProgress,
    CocosHotUpdateReleaseGateResult
} from "fl-framework";
import { game, native, sys } from "cc";

/**
 * 项目级热更执行器示例。
 * 这里刻意不直接在 `FrameworkEntry` 中写热更逻辑，而是通过项目侧执行器承接。
 */
export class TemplateProjectHotUpdateExecutor implements ITemplateHotUpdateExecutor {
    private readonly _fallbackExecutor = new TemplateMockHotUpdateExecutor();

    async execute(context: ITemplateHotUpdateContext): Promise<ITemplateHotUpdateResult> {
        const hotUpdateConfig = context.config.hotUpdate;
        context.reportProgress({
            phase: "checking",
            progress: 0.02,
            downloadedBytes: 0,
            totalBytes: hotUpdateConfig.estimatedDownloadBytes,
            currentBundle: null,
            message: "项目级热更执行器已接管，正在准备版本检查。"
        });

        try {
            const result = hotUpdateConfig.useNativeUpdater && sys.isNative
                ? await this.executeNativeCocosHotUpdate(context)
                : await this.executeFallbackHotUpdate(context);
            this.writeValidationReport(context, {
                ok: true,
                result
            });
            this.quitAfterValidation(context);
            return result;
        } catch (error) {
            this.writeValidationReport(context, {
                ok: false,
                error: error instanceof Error ? error.message : String(error)
            });
            this.quitAfterValidation(context);
            throw error;
        }
    }

    private async executeFallbackHotUpdate(context: ITemplateHotUpdateContext): Promise<ITemplateHotUpdateResult> {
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

    private async executeNativeCocosHotUpdate(context: ITemplateHotUpdateContext): Promise<ITemplateHotUpdateResult> {
        const hotUpdateConfig = context.config.hotUpdate;
        const updater = createCocosNativeHotUpdateService({
            appId: hotUpdateConfig.appId,
            channel: hotUpdateConfig.channel,
            engineVersion: hotUpdateConfig.engineVersion,
            localManifestUrl: hotUpdateConfig.localManifestUrl,
            localVersion: hotUpdateConfig.currentVersion,
            maxConcurrentTask: hotUpdateConfig.maxConcurrentTask,
            nativeVersion: hotUpdateConfig.nativeVersion,
            restart: () => {
                if (hotUpdateConfig.validationAutoQuit) {
                    return;
                }
                game.restart();
            },
            verifyManifest: (manifest) => {
                if (manifest.channel && manifest.channel !== hotUpdateConfig.channel) {
                    return false;
                }

                return !hotUpdateConfig.targetVersion || manifest.version === hotUpdateConfig.targetVersion;
            }
        });
        const progressSamples: ITemplateHotUpdateProgress[] = [];
        const unsubscribeProgress = updater.onProgress((progress) => {
            const sample = this.toTemplateProgress(progress);
            this.captureProgressSample(progressSamples, sample);
            context.reportProgress(sample);
        });

        try {
            await updater.markActiveVersionHealthy();
            const gateResult = await updater.executeReleaseGate({
                allowDownloadOnActivate: hotUpdateConfig.allowDownloadOnActivate,
                phase: hotUpdateConfig.releasePhase,
                resumeDownload: hotUpdateConfig.resumeDownload,
                targetVersion: hotUpdateConfig.targetVersion,
                targetVersionId: hotUpdateConfig.targetVersionId || undefined
            });
            return this.toTemplateResult(context, gateResult, progressSamples);
        } finally {
            unsubscribeProgress();
            updater.dispose();
        }
    }

    private toTemplateProgress(progress: CocosHotUpdateProgress): ITemplateHotUpdateProgress {
        const percent = progress.totalBytes > 0 ? progress.percentByBytes : progress.percentByFile;
        return {
            currentBundle: progress.currentAssetId || null,
            downloadedBytes: progress.downloadedBytes,
            phase: progress.phase === "activate" || progress.phase === "rollback" || progress.phase === "verify"
                ? "applying"
                : progress.phase === "check_version" || progress.phase === "download_manifest"
                    ? "checking"
                    : "downloading",
            progress: Math.max(0, Math.min(1, percent)),
            totalBytes: progress.totalBytes,
            downloadedFiles: progress.downloadedFiles,
            estimatedRemainingSeconds: progress.estimatedRemainingSeconds,
            isResuming: progress.isResuming,
            retryCount: progress.retryCount,
            speedBytesPerSecond: progress.speedBytesPerSecond,
            totalFiles: progress.totalFiles,
            message: `[NativeHotUpdate] ${progress.downloadedFiles}/${progress.totalFiles} files, ${progress.downloadedBytes}/${progress.totalBytes} bytes`
        };
    }

    private captureProgressSample(samples: ITemplateHotUpdateProgress[], sample: ITemplateHotUpdateProgress): void {
        if (samples.length < 160) {
            samples.push(sample);
            return;
        }

        samples[samples.length - 1] = sample;
    }

    private toTemplateResult(
        context: ITemplateHotUpdateContext,
        result: CocosHotUpdateReleaseGateResult,
        progressSamples: ITemplateHotUpdateProgress[]
    ): ITemplateHotUpdateResult {
        const hotUpdateConfig = context.config.hotUpdate;
        const downloadResult = result.downloadResult;
        const checkResult = result.checkResult;
        const state = this.toTemplateResultState(result);
        const downloadedBytes = downloadResult?.downloadedBytes ?? 0;
        const downloadSizeBytes = downloadResult?.totalBytes
            ?? checkResult?.totalBytes
            ?? hotUpdateConfig.estimatedDownloadBytes;
        const retryCountMax = progressSamples.reduce((max, sample) => Math.max(max, sample.retryCount ?? 0), 0);
        const sawResuming = progressSamples.some((sample) => sample.isResuming === true) || !!downloadResult?.resumed;
        const sawRetry = retryCountMax > 0 || (downloadResult?.failedAssets?.length ?? 0) > 0;

        return {
            appliedBundles: result.activationResult ? [result.activationResult.activeVersionId] : [],
            activeVersionId: result.activationResult?.activeVersionId ?? result.rollbackResult?.activeVersionId ?? null,
            changedBundles: hotUpdateConfig.changedBundles.slice(),
            currentVersion: hotUpdateConfig.currentVersion,
            downloadedBundles: downloadResult ? [downloadResult.versionId] : [],
            downloadedBytes,
            downloadedFiles: downloadResult?.downloadedFiles ?? checkResult?.totalFiles ?? 0,
            downloadSizeBytes,
            failedAssets: downloadResult ? [...downloadResult.failedAssets] : [],
            forceRestartAfterUpdate: !!result.activationResult || !!result.rollbackResult?.restartRequired || hotUpdateConfig.forceRestartAfterUpdate,
            manifestSource: hotUpdateConfig.manifestUrl || "native-cocos-manifest",
            manifestVersion: hotUpdateConfig.manifestVersion,
            message: `[NativeHotUpdate] ${result.message}`,
            packageBaseUrl: hotUpdateConfig.packageBaseUrl,
            previousVersionId: result.activationResult?.previousVersionId ?? result.rollbackResult?.rolledBackFrom ?? null,
            progressSamples,
            resumed: downloadResult?.resumed ?? sawResuming,
            retryCountMax,
            rollback: result.rollbackResult
                ? {
                    activeVersionId: result.rollbackResult.activeVersionId,
                    embedded: result.rollbackResult.embedded,
                    restartRequired: result.rollbackResult.restartRequired,
                    rolledBackFrom: result.rollbackResult.rolledBackFrom
                }
                : undefined,
            sawResuming,
            sawRetry,
            state,
            targetVersionId: result.targetVersionId,
            totalFiles: downloadResult?.totalFiles ?? checkResult?.totalFiles ?? 0,
            targetVersion: result.targetVersion ?? hotUpdateConfig.targetVersion
        };
    }

    private toTemplateResultState(result: CocosHotUpdateReleaseGateResult): ITemplateHotUpdateResult["state"] {
        switch (result.action) {
            case "up_to_date":
                return "up-to-date";
            case "preloaded":
                return "preloaded";
            case "activated":
                return "activated";
            case "rolled_back":
                return "rolled-back";
            case "waiting_for_download":
                return "waiting";
            case "skipped":
            case "unsupported":
                return "disabled";
            default:
                return "waiting";
        }
    }

    private writeValidationReport(
        context: ITemplateHotUpdateContext,
        payload: { ok: boolean; result?: ITemplateHotUpdateResult; error?: string }
    ): void {
        const reportPath = context.config.hotUpdate.validationReportPath;
        if (!reportPath || !sys.isNative || !native?.fileUtils?.writeStringToFile) {
            return;
        }

        const body = {
            ...payload,
            appId: context.config.hotUpdate.appId,
            channel: context.config.hotUpdate.channel,
            currentVersion: context.config.hotUpdate.currentVersion,
            generatedAt: new Date().toISOString(),
            native: sys.isNative,
            releasePhase: context.config.hotUpdate.releasePhase,
            targetVersion: context.config.hotUpdate.targetVersion
        };
        const ok = native.fileUtils.writeStringToFile(JSON.stringify(body, null, 2), reportPath);
        console.info(`[FL_HOT_UPDATE_VALIDATION] report ${ok ? "written" : "failed"}: ${reportPath}`);
    }

    private quitAfterValidation(context: ITemplateHotUpdateContext): void {
        if (!context.config.hotUpdate.validationAutoQuit || !sys.isNative) {
            return;
        }

        setTimeout(() => game.end(), 100);
    }
}
