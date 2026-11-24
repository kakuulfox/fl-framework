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
    createCocosJsHotUpdateService,
    createCocosNativeHotUpdateService
} from "fl-framework/hot-update";
import type {
    CocosBootVersionManifestSnapshot,
    CocosHotUpdateCheckResult,
    CocosHotUpdateProgress,
    CocosHotUpdateReleaseGate,
    CocosHotUpdateReleaseGateResult
} from "fl-framework/hot-update";
import { game, native, sys } from "cc";
import type { ITemplateHotUpdateConfig, TemplateHotUpdateBackend } from "../services/template-bootstrap-config";
import { TemplateHotUpdatePrompt } from "../ui/template-hot-update-prompt";

type CocosNativeHotUpdateServiceInstance = ReturnType<typeof createCocosNativeHotUpdateService>;
type CocosNativeHotUpdateActiveVersion = Awaited<ReturnType<CocosNativeHotUpdateServiceInstance["getActiveVersion"]>>;
type CocosNativeHotUpdateVersion = Awaited<ReturnType<CocosNativeHotUpdateServiceInstance["listVersions"]>>[number];
type TemplateHotUpdateBootActivation = {
    readonly activatedAt?: number;
    readonly gate?: CocosHotUpdateReleaseGate | null;
    readonly previousVersionId?: string | null;
    readonly version?: string;
    readonly versionId?: string;
};
type TemplateHotUpdateBootVersionManifest = CocosBootVersionManifestSnapshot;
type TemplateHotUpdateGlobal = typeof globalThis & {
    __FL_HOT_UPDATE_BOOT_ACTIVATION__?: TemplateHotUpdateBootActivation | null;
    __FL_HOT_UPDATE_BOOT_VERSION_MANIFEST__?: TemplateHotUpdateBootVersionManifest | null;
    jsb?: {
        window?: unknown;
    };
    window?: unknown;
};

const PROCESSED_RELEASE_GATE_IDS_KEY_PREFIX = "TemplateProcessedReleaseGateIds";
const MAX_PROCESSED_RELEASE_GATE_IDS = 64;
const BOOT_VERSION_MANIFEST_SNAPSHOT_FILE_NAME = "boot-version-manifest-snapshot.json";
const BOOT_ACTIVATION_FILE_NAME = "boot-activation.json";
const PROJECT_HOT_UPDATE_TRACE_FILE_NAME = "project-hot-update-trace.jsonl";
const BOOT_BRIDGE_MAX_AGE_MS = 2 * 60 * 1000;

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
            const backend = this.resolveCocosHotUpdateBackend(hotUpdateConfig);
            const result = backend && sys.isNative
                ? await this.executeNativeCocosHotUpdate(context, backend)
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

    private resolveCocosHotUpdateBackend(config: ITemplateHotUpdateConfig): TemplateHotUpdateBackend | null {
        if (config.backend === "js") {
            return "js";
        }
        if (config.backend === "assets-manager" || config.useNativeUpdater) {
            return "assets-manager";
        }

        return null;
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

    private async executeNativeCocosHotUpdate(
        context: ITemplateHotUpdateContext,
        backend: TemplateHotUpdateBackend
    ): Promise<ITemplateHotUpdateResult> {
        const hotUpdateConfig = context.config.hotUpdate;
        const createService = backend === "js"
            ? createCocosJsHotUpdateService
            : createCocosNativeHotUpdateService;
        const bootVersionManifestSnapshot = this.readBootVersionManifestSnapshot(hotUpdateConfig);
        this.writeProjectHotUpdateTrace(hotUpdateConfig, "execute_native_begin", {
            backend,
            bootSnapshotVersion: bootVersionManifestSnapshot?.version ?? null,
            bootSnapshotGatePhase: bootVersionManifestSnapshot?.releaseGate?.phase ?? null,
            hasBootSnapshot: !!bootVersionManifestSnapshot
        });
        const updater = createService({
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
                setTimeout(() => game.restart(), 100);
            },
            verifyManifest: (manifest) => {
                if (manifest.channel && manifest.channel !== hotUpdateConfig.channel) {
                    return false;
                }

                return true;
            },
            versionManifestSnapshot: bootVersionManifestSnapshot
        });
        const progressSamples: ITemplateHotUpdateProgress[] = [];
        let prompt: TemplateHotUpdatePrompt | null = null;
        let keepPromptUntilRestart = false;
        const unsubscribeProgress = updater.onProgress((progress) => {
            const sample = this.toTemplateProgress(progress, backend);
            this.captureProgressSample(progressSamples, sample);
            prompt?.updateProgress(sample);
            context.reportProgress(sample);
        });

        try {
            await updater.markActiveVersionHealthy();
            const bootActivationResult = await this.consumeNativeBootActivationResult(context, updater, progressSamples);
            if (bootActivationResult) {
                return this.toTemplateResult(context, bootActivationResult, progressSamples, backend);
            }
            const bootGatePreflightResult = await this.evaluateNativeBootReleaseGateBeforeRemoteManifest(
                context,
                updater,
                progressSamples,
                bootVersionManifestSnapshot
            );
            if (bootGatePreflightResult) {
                return this.toTemplateResult(context, bootGatePreflightResult, progressSamples, backend);
            }
            const gateResult = await this.executeNativeReleaseGate(context, updater, progressSamples, (value) => {
                prompt = value;
            });
            keepPromptUntilRestart = !!gateResult.activationResult || !!gateResult.rollbackResult?.restartRequired;
            return this.toTemplateResult(context, gateResult, progressSamples, backend);
        } finally {
            unsubscribeProgress();
            if (!keepPromptUntilRestart) {
                prompt?.close();
            }
            updater.dispose();
        }
    }

    private async consumeNativeBootActivationResult(
        context: ITemplateHotUpdateContext,
        updater: CocosNativeHotUpdateServiceInstance,
        progressSamples: ITemplateHotUpdateProgress[]
    ): Promise<CocosHotUpdateReleaseGateResult | null> {
        const bootActivation = this.readAndClearNativeBootActivation(context.config.hotUpdate);
        this.writeProjectHotUpdateTrace(context.config.hotUpdate, "boot_activation_read", {
            hasBootActivation: !!bootActivation,
            versionId: bootActivation?.versionId ?? null
        });
        if (!bootActivation?.versionId) {
            return null;
        }

        const activeVersion = await updater.getActiveVersion();
        if (!activeVersion || activeVersion.versionId !== bootActivation.versionId) {
            return null;
        }

        const gate = this.resolveNativeBootActivationGate(bootActivation);
        const isRollback = gate.phase === "rollback";
        const result = this.createManualGateResult(
            isRollback ? "rolled_back" : "activated",
            gate.phase,
            isRollback
                ? "已在启动阶段回退到本地缓存版本，本次跳过重复热更检查。"
                : "已在启动阶段激活预下载版本，本次跳过重复热更检查。",
            {
                activationResult: isRollback
                    ? undefined
                    : {
                        activeVersionId: activeVersion.versionId,
                        previousVersionId: bootActivation.previousVersionId ?? null,
                        restartRequired: false
                    },
                rollbackResult: isRollback
                    ? {
                        activeVersionId: activeVersion.versionId,
                        embedded: false,
                        restartRequired: false,
                        rolledBackFrom: bootActivation.previousVersionId ?? null
                    }
                    : undefined,
                targetVersion: gate.targetVersion ?? activeVersion.version ?? bootActivation.version,
                targetVersionId: gate.targetVersionId ?? activeVersion.versionId
            }
        );
        this.markNativeReleaseGateProcessed(context.config.hotUpdate, gate, result);
        this.captureAndReportProgress(progressSamples, context, {
            phase: "completed",
            progress: 1,
            downloadedBytes: 0,
            totalBytes: 0,
            currentBundle: null,
            downloadedFiles: 0,
            totalFiles: 0,
            message: result.message
        });
        return result;
    }

    private readAndClearNativeBootActivation(config: ITemplateHotUpdateConfig): TemplateHotUpdateBootActivation | null {
        let bootActivation: TemplateHotUpdateBootActivation | null = null;
        for (const runtime of this.collectHotUpdateRuntimeGlobals()) {
            const candidate = runtime.__FL_HOT_UPDATE_BOOT_ACTIVATION__;
            if (!bootActivation && candidate && typeof candidate === "object") {
                bootActivation = candidate;
            }
            runtime.__FL_HOT_UPDATE_BOOT_ACTIVATION__ = null;
        }
        if (!bootActivation) {
            const fileActivation = this.readHotUpdateRootJson<TemplateHotUpdateBootActivation>(
                config,
                BOOT_ACTIVATION_FILE_NAME
            );
            if (this.isFreshBootBridgePayload(fileActivation?.activatedAt)) {
                bootActivation = fileActivation;
            }
        }
        this.removeHotUpdateRootFile(config, BOOT_ACTIVATION_FILE_NAME);

        return bootActivation && typeof bootActivation === "object" ? bootActivation : null;
    }

    private readBootVersionManifestSnapshot(config: ITemplateHotUpdateConfig): TemplateHotUpdateBootVersionManifest | null {
        for (const runtime of this.collectHotUpdateRuntimeGlobals()) {
            const snapshot = runtime.__FL_HOT_UPDATE_BOOT_VERSION_MANIFEST__;
            if (snapshot && typeof snapshot === "object") {
                this.writeProjectHotUpdateTrace(config, "boot_snapshot_read", {
                    source: "runtime",
                    version: snapshot.version ?? null
                });
                return snapshot;
            }
        }

        const fileSnapshot = this.readHotUpdateRootJson<TemplateHotUpdateBootVersionManifest>(
            config,
            BOOT_VERSION_MANIFEST_SNAPSHOT_FILE_NAME
        );
        if (this.isFreshBootBridgePayload(fileSnapshot?.fetchedAt)) {
            this.writeProjectHotUpdateTrace(config, "boot_snapshot_read", {
                source: "file",
                version: fileSnapshot?.version ?? null
            });
            return fileSnapshot;
        }

        this.writeProjectHotUpdateTrace(config, "boot_snapshot_read", {
            source: "missing"
        });
        return null;
    }

    private collectHotUpdateRuntimeGlobals(): TemplateHotUpdateGlobal[] {
        const roots: TemplateHotUpdateGlobal[] = [];
        const append = (value: unknown): void => {
            if (!value || typeof value !== "object") {
                return;
            }
            const runtime = value as TemplateHotUpdateGlobal;
            if (!roots.includes(runtime)) {
                roots.push(runtime);
            }
        };

        const root = globalThis as TemplateHotUpdateGlobal;
        append(root);
        append(root.window);
        append(root.jsb?.window);
        return roots;
    }

    private readHotUpdateRootJson<T extends object>(
        config: ITemplateHotUpdateConfig,
        fileName: string
    ): T | null {
        const filePath = this.resolveHotUpdateRootFilePath(config, fileName);
        if (!filePath || !native?.fileUtils?.isFileExist?.(filePath)) {
            return null;
        }

        try {
            const text = native.fileUtils.getStringFromFile(filePath);
            const value: unknown = JSON.parse(text || "null");
            return value && typeof value === "object" && !Array.isArray(value)
                ? value as T
                : null;
        } catch (error) {
            console.warn(`[TemplateHotUpdate] 读取启动热更桥接文件失败：${filePath}`, error);
            return null;
        }
    }

    private removeHotUpdateRootFile(config: ITemplateHotUpdateConfig, fileName: string): void {
        const filePath = this.resolveHotUpdateRootFilePath(config, fileName);
        if (!filePath || !native?.fileUtils?.isFileExist?.(filePath)) {
            return;
        }

        try {
            native.fileUtils.removeFile(filePath);
        } catch (error) {
            console.warn(`[TemplateHotUpdate] 删除启动热更桥接文件失败：${filePath}`, error);
        }
    }

    private writeProjectHotUpdateTrace(
        config: ITemplateHotUpdateConfig,
        eventName: string,
        details: Readonly<Record<string, unknown>>
    ): void {
        const rootPath = this.resolveHotUpdateRootPath(config);
        if (!rootPath || !native?.fileUtils) {
            return;
        }

        const fileUtils = native.fileUtils;
        const enabled = fileUtils.isFileExist?.(this.joinHotUpdatePath(rootPath, "project-hot-update-trace.enabled"))
            || fileUtils.isFileExist?.(this.joinHotUpdatePath(rootPath, "hot-update-trace.enabled"))
            || fileUtils.isFileExist?.(this.joinHotUpdatePath(rootPath, "boot-trace.enabled"));
        if (!enabled) {
            return;
        }

        try {
            const tracePath = this.joinHotUpdatePath(rootPath, PROJECT_HOT_UPDATE_TRACE_FILE_NAME);
            const previous = fileUtils.isFileExist?.(tracePath)
                ? fileUtils.getStringFromFile(tracePath)
                : "";
            const lines = previous
                .split("\n")
                .filter((line) => line.length > 0)
                .slice(-120);
            lines.push(JSON.stringify({
                at: Date.now(),
                details,
                event: eventName
            }));
            fileUtils.writeStringToFile(`${lines.join("\n")}\n`, tracePath);
        } catch (error) {
            console.warn("[TemplateHotUpdate] 写入项目热更 trace 失败。", error);
        }
    }

    private isFreshBootBridgePayload(timestamp: number | undefined): boolean {
        return typeof timestamp === "number"
            && Number.isFinite(timestamp)
            && Math.abs(Date.now() - timestamp) <= BOOT_BRIDGE_MAX_AGE_MS;
    }

    private resolveHotUpdateRootFilePath(config: ITemplateHotUpdateConfig, fileName: string): string {
        const rootPath = this.resolveHotUpdateRootPath(config);
        return rootPath ? this.joinHotUpdatePath(rootPath, fileName) : "";
    }

    private resolveHotUpdateRootPath(config: ITemplateHotUpdateConfig): string {
        const writablePath = native?.fileUtils?.getWritablePath?.() ?? "";
        if (!writablePath) {
            return "";
        }

        return this.joinHotUpdatePath(
            writablePath,
            "fl-framework-hot-update",
            this.sanitizePathSegment(config.appId),
            this.sanitizePathSegment(config.channel)
        );
    }

    private joinHotUpdatePath(...parts: string[]): string {
        return parts
            .filter((part) => part != null && part.length > 0)
            .join("/")
            .replace(/\\/g, "/")
            .replace(/\/+/g, "/");
    }

    private sanitizePathSegment(value: string): string {
        return value.trim().replace(/[^a-zA-Z0-9._-]/g, "_") || "default";
    }

    private resolveNativeBootActivationGate(bootActivation: TemplateHotUpdateBootActivation): CocosHotUpdateReleaseGate {
        const gate = bootActivation.gate;
        if (gate?.phase === "activate" || gate?.phase === "rollback") {
            return {
                ...gate,
                targetVersion: gate.targetVersion ?? bootActivation.version,
                targetVersionId: gate.targetVersionId ?? bootActivation.versionId
            };
        }

        return {
            phase: "activate",
            targetVersion: bootActivation.version,
            targetVersionId: bootActivation.versionId
        };
    }

    private async executeNativeReleaseGate(
        context: ITemplateHotUpdateContext,
        updater: CocosNativeHotUpdateServiceInstance,
        progressSamples: ITemplateHotUpdateProgress[],
        setPrompt: (prompt: TemplateHotUpdatePrompt | null) => void
    ): Promise<CocosHotUpdateReleaseGateResult> {
        const hotUpdateConfig = context.config.hotUpdate;
        const checkResult = await updater.checkForUpdate();
        const releaseGate = this.resolveNativeReleaseGate(hotUpdateConfig, checkResult);
        const activeVersion = await updater.getActiveVersion();
        const preflightResult = this.evaluateNativeReleaseGateBeforeExecute(
            hotUpdateConfig,
            checkResult,
            releaseGate,
            activeVersion
        );
        if (preflightResult) {
            return preflightResult;
        }

        if (releaseGate.phase === "activate") {
            const readyVersion = await this.findNativeReleaseGateReadyVersion(updater, releaseGate);
            if (readyVersion || releaseGate.allowDownloadOnActivate !== true) {
                return this.executeNativeSilentReleaseGate(
                    context,
                    hotUpdateConfig,
                    releaseGate,
                    updater,
                    checkResult,
                    progressSamples
                );
            }
        }
        if (releaseGate.phase === "preload") {
            const readyVersion = await this.findNativeReleaseGateReadyVersion(updater, releaseGate);
            if (readyVersion) {
                const result = this.createManualGateResult(
                    "preloaded",
                    releaseGate.phase,
                    "目标热更资源已预下载完成，本次无需重复下载。",
                    {
                        checkResult,
                        targetVersion: readyVersion.version,
                        targetVersionId: readyVersion.versionId
                    }
                );
                this.markNativeReleaseGateProcessed(hotUpdateConfig, releaseGate, result);
                this.captureAndReportProgress(progressSamples, context, {
                    phase: "completed",
                    progress: 1,
                    downloadedBytes: 0,
                    totalBytes: 0,
                    currentBundle: null,
                    downloadedFiles: 0,
                    totalFiles: 0,
                    message: result.message
                });
                return result;
            }
        }

        if (!this.shouldShowNativeHotUpdatePrompt(releaseGate)) {
            return this.executeNativeSilentReleaseGate(
                context,
                hotUpdateConfig,
                releaseGate,
                updater,
                checkResult,
                progressSamples
            );
        }

        if (!checkResult.supported) {
            return this.createManualGateResult("unsupported", releaseGate.phase, "当前运行环境不支持原生热更。", {
                checkResult
            });
        }

        if (!checkResult.hasUpdate) {
            return this.createManualGateResult("up_to_date", releaseGate.phase, "当前资源已经是最新版本。", {
                checkResult,
                targetVersion: checkResult.remoteVersion
            });
        }

        if (!this.checkResultMatchesGate(checkResult, releaseGate)) {
            return this.createManualGateResult("skipped", releaseGate.phase, "远端热更版本不符合当前发布配置。", {
                checkResult,
                targetVersion: checkResult.remoteVersion,
                targetVersionId: checkResult.remoteVersionId
            });
        }

        const prompt = TemplateHotUpdatePrompt.show({
            currentVersion: checkResult.localVersion || hotUpdateConfig.currentVersion,
            mode: releaseGate.phase === "preload" ? "preload" : "activate",
            requireConfirm: this.shouldAskForNativeHotUpdateConfirm(releaseGate),
            remoteVersion: checkResult.remoteVersion ?? releaseGate.targetVersion ?? "",
            totalBytes: checkResult.totalBytes,
            totalFiles: checkResult.totalFiles
        });
        setPrompt(prompt);
        context.reportProgress({
            phase: "checking",
            progress: 0.08,
            downloadedBytes: 0,
            totalBytes: checkResult.totalBytes,
            currentBundle: null,
            downloadedFiles: 0,
            totalFiles: checkResult.totalFiles,
            message: releaseGate.phase === "preload"
                ? "发现可预下载资源，准备显示预下载进度。"
                : "发现热更资源，等待确认更新。"
        });

        if (releaseGate.phase === "preload") {
            return this.executeNativePreloadWithPrompt(hotUpdateConfig, releaseGate, updater, prompt, checkResult);
        }

        await prompt.waitForConfirm();
        context.reportProgress({
            phase: "downloading",
            progress: 0,
            downloadedBytes: 0,
            totalBytes: checkResult.totalBytes,
            currentBundle: null,
            downloadedFiles: 0,
            totalFiles: checkResult.totalFiles,
            message: "已确认热更，开始下载资源。"
        });

        try {
            const downloadResult = releaseGate.resumeDownload ? await updater.resume() : await updater.preDownload();
            prompt.setApplying("下载完成，正在应用更新...");
            const activationResult = await updater.activate(downloadResult.versionId);
            prompt.setApplying("更新完成，正在重启...");
            const result = this.createManualGateResult("activated", releaseGate.phase, "热更资源已下载并激活。", {
                activationResult,
                checkResult,
                downloadResult,
                targetVersion: downloadResult.version,
                targetVersionId: downloadResult.versionId
            });
            this.markNativeReleaseGateProcessed(hotUpdateConfig, releaseGate, result);
            return result;
        } catch (error) {
            prompt.setFailed(`热更失败：${error instanceof Error ? error.message : String(error)}`);
            throw error;
        }
    }

    private async executeNativePreloadWithPrompt(
        config: ITemplateHotUpdateConfig,
        gate: CocosHotUpdateReleaseGate,
        updater: CocosNativeHotUpdateServiceInstance,
        prompt: TemplateHotUpdatePrompt,
        checkResult: CocosHotUpdateCheckResult
    ): Promise<CocosHotUpdateReleaseGateResult> {
        prompt.setDownloading("正在预下载热更资源，本次启动不会立即生效。");

        try {
            const result = await updater.executeReleaseGate(gate);
            this.markNativeReleaseGateProcessed(config, gate, result);
            if (result.action === "preloaded") {
                prompt.setPreloaded("预下载完成，本次启动继续使用当前版本。");
                await this.delay(800);
            }
            return {
                ...result,
                checkResult: result.checkResult ?? checkResult
            };
        } catch (error) {
            prompt.setFailed(`预下载失败：${error instanceof Error ? error.message : String(error)}`);
            throw error;
        }
    }

    private async executeNativeSilentReleaseGate(
        context: ITemplateHotUpdateContext,
        config: ITemplateHotUpdateConfig,
        gate: CocosHotUpdateReleaseGate,
        updater: CocosNativeHotUpdateServiceInstance,
        checkResult: CocosHotUpdateCheckResult,
        progressSamples: ITemplateHotUpdateProgress[]
    ): Promise<CocosHotUpdateReleaseGateResult> {
        if (this.isNativePreloadedActivationGate(gate)) {
            const readyVersion = await this.findNativeReleaseGateReadyVersion(updater, gate);
            if (!readyVersion) {
                const waitingResult = this.createManualGateResult(
                    "waiting_for_download",
                    gate.phase,
                    "目标版本尚未预下载完成，本次启动继续使用当前版本。",
                    {
                        checkResult,
                        targetVersion: gate.targetVersion ?? checkResult.remoteVersion,
                        targetVersionId: gate.targetVersionId ?? checkResult.remoteVersionId
                    }
                );
                this.captureAndReportProgress(progressSamples, context, {
                    phase: "skipped",
                    progress: 1,
                    downloadedBytes: 0,
                    totalBytes: 0,
                    currentBundle: null,
                    downloadedFiles: 0,
                    totalFiles: 0,
                    message: waitingResult.message
                });
                return waitingResult;
            }

            this.captureAndReportProgress(progressSamples, context, {
                phase: "applying",
                progress: 0.95,
                downloadedBytes: 0,
                totalBytes: 0,
                currentBundle: null,
                downloadedFiles: 0,
                totalFiles: 0,
                message: `已预下载资源，正在登记新版本 ${readyVersion.version}，下次自然启动生效。`
            });

            const activationResult = await updater.activate(readyVersion.versionId, {
                applyRuntime: false,
                restart: false
            });
            const result = this.createManualGateResult(
                "activated",
                gate.phase,
                "预下载版本已登记为下次启动生效，本次不会中途重启。",
                {
                    activationResult,
                    checkResult,
                    targetVersion: readyVersion.version,
                    targetVersionId: readyVersion.versionId
                }
            );
            this.markNativeReleaseGateProcessed(config, gate, result);
            this.captureAndReportProgress(progressSamples, context, {
                phase: "completed",
                progress: 1,
                downloadedBytes: 0,
                totalBytes: 0,
                currentBundle: null,
                downloadedFiles: 0,
                totalFiles: 0,
                message: this.formatSilentActivationMessage(result)
            });
            return result;
        }

        const result = await updater.executeReleaseGate(gate);
        this.markNativeReleaseGateProcessed(config, gate, result);
        return {
            ...result,
            checkResult: result.checkResult ?? checkResult
        };
    }

    private resolveNativeReleaseGate(
        config: ITemplateHotUpdateConfig,
        checkResult: CocosHotUpdateCheckResult
    ): CocosHotUpdateReleaseGate {
        const remoteGate = checkResult.releaseGate;
        if (remoteGate) {
            return {
                allowDownloadOnActivate: remoteGate.allowDownloadOnActivate ?? config.allowDownloadOnActivate,
                appliesToVersionIds: remoteGate.appliesToVersionIds,
                appliesToVersions: remoteGate.appliesToVersions,
                id: remoteGate.id,
                once: remoteGate.once,
                phase: remoteGate.phase,
                resumeDownload: remoteGate.resumeDownload ?? config.resumeDownload,
                targetVersion: remoteGate.targetVersion,
                targetVersionId: remoteGate.targetVersionId
            };
        }

        return {
            allowDownloadOnActivate: config.allowDownloadOnActivate,
            phase: config.releasePhase,
            resumeDownload: config.resumeDownload,
            targetVersion: config.targetVersion,
            targetVersionId: config.targetVersionId || undefined
        };
    }

    private async evaluateNativeBootReleaseGateBeforeRemoteManifest(
        context: ITemplateHotUpdateContext,
        updater: CocosNativeHotUpdateServiceInstance,
        progressSamples: ITemplateHotUpdateProgress[],
        bootVersionManifestSnapshot: TemplateHotUpdateBootVersionManifest | null
    ): Promise<CocosHotUpdateReleaseGateResult | null> {
        const hotUpdateConfig = context.config.hotUpdate;
        const releaseGate = this.resolveNativeReleaseGateFromBootSnapshot(hotUpdateConfig, bootVersionManifestSnapshot);
        this.writeProjectHotUpdateTrace(hotUpdateConfig, "boot_gate_preflight_begin", {
            hasReleaseGate: !!releaseGate,
            phase: releaseGate?.phase ?? null,
            targetVersion: releaseGate?.targetVersion ?? null,
            targetVersionId: releaseGate?.targetVersionId ?? null
        });
        if (!releaseGate) {
            return null;
        }

        const activeVersion = await updater.getActiveVersion();
        const preflightResult = this.evaluateNativeReleaseGateBeforeCheck(
            hotUpdateConfig,
            releaseGate,
            activeVersion
        );
        this.writeProjectHotUpdateTrace(hotUpdateConfig, "boot_gate_preflight_result", {
            action: preflightResult?.action ?? null,
            activeVersion: activeVersion?.version ?? null,
            activeVersionId: activeVersion?.versionId ?? null,
            hasResult: !!preflightResult
        });
        if (!preflightResult) {
            return null;
        }

        this.captureAndReportProgress(progressSamples, context, {
            phase: preflightResult.action === "skipped" ? "skipped" : "completed",
            progress: 1,
            downloadedBytes: 0,
            totalBytes: 0,
            currentBundle: null,
            downloadedFiles: 0,
            totalFiles: 0,
            message: preflightResult.message
        });
        return preflightResult;
    }

    private resolveNativeReleaseGateFromBootSnapshot(
        config: ITemplateHotUpdateConfig,
        bootVersionManifestSnapshot: TemplateHotUpdateBootVersionManifest | null
    ): CocosHotUpdateReleaseGate | null {
        const remoteGate = bootVersionManifestSnapshot?.releaseGate;
        if (!remoteGate) {
            return null;
        }

        return {
            allowDownloadOnActivate: remoteGate.allowDownloadOnActivate ?? config.allowDownloadOnActivate,
            appliesToVersionIds: remoteGate.appliesToVersionIds,
            appliesToVersions: remoteGate.appliesToVersions,
            id: remoteGate.id,
            once: remoteGate.once,
            phase: remoteGate.phase,
            resumeDownload: remoteGate.resumeDownload ?? config.resumeDownload,
            targetVersion: remoteGate.targetVersion,
            targetVersionId: remoteGate.targetVersionId
        };
    }

    private evaluateNativeReleaseGateBeforeCheck(
        config: ITemplateHotUpdateConfig,
        gate: CocosHotUpdateReleaseGate,
        activeVersion: CocosNativeHotUpdateActiveVersion
    ): CocosHotUpdateReleaseGateResult | null {
        if (this.isNativeReleaseGateTargetAlreadyActive(gate, activeVersion)) {
            return this.createManualGateResult("up_to_date", gate.phase, "当前资源已经位于发布门控目标版本。", {
                targetVersion: gate.targetVersion ?? activeVersion?.version ?? null,
                targetVersionId: gate.targetVersionId ?? activeVersion?.versionId ?? null
            });
        }

        if (this.hasNativeReleaseGateProcessed(config, gate)) {
            return this.createManualGateResult("skipped", gate.phase, "一次性发布门控已在本机处理过。", {
                targetVersion: gate.targetVersion ?? null,
                targetVersionId: gate.targetVersionId ?? null
            });
        }

        if (!this.releaseGateAppliesToVersion(
            gate,
            activeVersion?.version || config.currentVersion,
            activeVersion?.versionId || ""
        )) {
            return this.createManualGateResult("skipped", gate.phase, "发布门控不适用于当前资源版本。", {
                targetVersion: gate.targetVersion ?? null,
                targetVersionId: gate.targetVersionId ?? null
            });
        }

        return null;
    }

    private evaluateNativeReleaseGateBeforeExecute(
        config: ITemplateHotUpdateConfig,
        checkResult: CocosHotUpdateCheckResult,
        gate: CocosHotUpdateReleaseGate,
        activeVersion: CocosNativeHotUpdateActiveVersion
    ): CocosHotUpdateReleaseGateResult | null {
        if (!this.releaseGateAppliesToCurrentVersion(config, checkResult, gate, activeVersion)) {
            return this.createManualGateResult("skipped", gate.phase, "发布门控不适用于当前资源版本。", {
                checkResult,
                targetVersion: gate.targetVersion ?? checkResult.remoteVersion,
                targetVersionId: gate.targetVersionId ?? checkResult.remoteVersionId
            });
        }

        if (this.hasNativeReleaseGateProcessed(config, gate)) {
            return this.createManualGateResult("skipped", gate.phase, "一次性发布门控已在本机处理过。", {
                checkResult,
                targetVersion: gate.targetVersion ?? checkResult.remoteVersion,
                targetVersionId: gate.targetVersionId ?? checkResult.remoteVersionId
            });
        }

        if (this.isNativeReleaseGateTargetAlreadyActive(gate, activeVersion)) {
            return this.createManualGateResult("up_to_date", gate.phase, "当前资源已经位于发布门控目标版本。", {
                checkResult,
                targetVersion: gate.targetVersion ?? activeVersion?.version ?? checkResult.remoteVersion,
                targetVersionId: gate.targetVersionId ?? activeVersion?.versionId ?? checkResult.remoteVersionId
            });
        }

        return null;
    }

    private releaseGateAppliesToCurrentVersion(
        config: ITemplateHotUpdateConfig,
        checkResult: CocosHotUpdateCheckResult,
        gate: CocosHotUpdateReleaseGate,
        activeVersion: CocosNativeHotUpdateActiveVersion
    ): boolean {
        const currentVersion = activeVersion?.version || checkResult.localVersion || config.currentVersion;
        const currentVersionId = activeVersion?.versionId || "";
        return this.releaseGateAppliesToVersion(gate, currentVersion, currentVersionId);
    }

    private releaseGateAppliesToVersion(
        gate: CocosHotUpdateReleaseGate,
        currentVersion: string,
        currentVersionId: string
    ): boolean {
        if (gate.appliesToVersions?.length && !gate.appliesToVersions.includes(currentVersion)) {
            return false;
        }
        if (gate.appliesToVersionIds?.length && !currentVersionId) {
            return false;
        }
        if (gate.appliesToVersionIds?.length && !gate.appliesToVersionIds.includes(currentVersionId)) {
            return false;
        }

        return true;
    }

    private isNativeReleaseGateTargetAlreadyActive(
        gate: CocosHotUpdateReleaseGate,
        activeVersion: CocosNativeHotUpdateActiveVersion
    ): boolean {
        if (gate.phase === "rollback_to_embedded") {
            return !activeVersion;
        }

        if (!activeVersion) {
            return false;
        }

        if (gate.targetVersionId && activeVersion.versionId === gate.targetVersionId) {
            return true;
        }
        if (gate.targetVersion && (activeVersion.version === gate.targetVersion || activeVersion.versionId === gate.targetVersion)) {
            return true;
        }

        return false;
    }

    private hasNativeReleaseGateProcessed(config: ITemplateHotUpdateConfig, gate: CocosHotUpdateReleaseGate): boolean {
        if (!gate.once || !gate.id) {
            return false;
        }

        return this.readProcessedReleaseGateIds(config).includes(gate.id);
    }

    private markNativeReleaseGateProcessed(
        config: ITemplateHotUpdateConfig,
        gate: CocosHotUpdateReleaseGate,
        result: CocosHotUpdateReleaseGateResult
    ): void {
        if (!gate.once || !gate.id || (result.action !== "preloaded" && result.action !== "activated" && result.action !== "rolled_back")) {
            return;
        }

        const ids = this.readProcessedReleaseGateIds(config).filter((id) => id !== gate.id);
        ids.push(gate.id);
        const retainedIds = ids.slice(-MAX_PROCESSED_RELEASE_GATE_IDS);
        try {
            sys.localStorage?.setItem(this.getProcessedReleaseGateIdsKey(config), JSON.stringify(retainedIds));
        } catch (error) {
            console.warn("[TemplateHotUpdate] 写入一次性发布门控记录失败。", error);
        }
    }

    private readProcessedReleaseGateIds(config: ITemplateHotUpdateConfig): string[] {
        try {
            const rawValue = sys.localStorage?.getItem(this.getProcessedReleaseGateIdsKey(config));
            const parsed = rawValue ? JSON.parse(rawValue) : [];
            return Array.isArray(parsed)
                ? parsed.filter((item): item is string => typeof item === "string" && item.length > 0)
                : [];
        } catch (error) {
            console.warn("[TemplateHotUpdate] 读取一次性发布门控记录失败。", error);
            return [];
        }
    }

    private getProcessedReleaseGateIdsKey(config: ITemplateHotUpdateConfig): string {
        return `${PROCESSED_RELEASE_GATE_IDS_KEY_PREFIX}:${config.appId}:${config.channel}`;
    }

    private shouldShowNativeHotUpdatePrompt(config: CocosHotUpdateReleaseGate): boolean {
        return config.phase === "preload" || this.shouldAskForNativeHotUpdateConfirm(config);
    }

    private shouldAskForNativeHotUpdateConfirm(config: CocosHotUpdateReleaseGate): boolean {
        return config.phase === "force_activate"
            || (config.phase === "activate" && config.allowDownloadOnActivate);
    }

    private isNativePreloadedActivationGate(config: CocosHotUpdateReleaseGate): boolean {
        return config.phase === "activate";
    }

    private async findNativeReleaseGateReadyVersion(
        updater: CocosNativeHotUpdateServiceInstance,
        gate: CocosHotUpdateReleaseGate
    ): Promise<CocosNativeHotUpdateVersion | null> {
        const versions = await updater.listVersions();
        return versions
            .filter((version) => version.status === "ready" || version.status === "candidate")
            .filter((version) => version.health !== "broken")
            .filter((version) => this.nativeVersionMatchesGateTarget(version, gate))
            .sort((left, right) => right.createdAt - left.createdAt)[0] ?? null;
    }

    private nativeVersionMatchesGateTarget(version: CocosNativeHotUpdateVersion, gate: CocosHotUpdateReleaseGate): boolean {
        if (gate.targetVersionId && version.versionId !== gate.targetVersionId) {
            return false;
        }
        if (gate.targetVersion && version.version !== gate.targetVersion && version.versionId !== gate.targetVersion) {
            return false;
        }
        return true;
    }

    private formatSilentActivationMessage(result: CocosHotUpdateReleaseGateResult): string {
        switch (result.action) {
            case "activated":
                return `预下载资源已登记${result.targetVersion ? `到 ${result.targetVersion}` : ""}，下次自然启动直接生效。`;
            case "waiting_for_download":
                return "目标版本尚未预下载完成，本次启动继续使用当前版本。";
            case "up_to_date":
                return "当前资源已经是发布门控目标版本。";
            case "skipped":
                return "静默激活门控不适用于当前资源版本。";
            default:
                return result.message;
        }
    }

    private checkResultMatchesGate(checkResult: CocosHotUpdateCheckResult, gate: CocosHotUpdateReleaseGate): boolean {
        const candidates = new Set<string>();
        for (const candidate of [
            checkResult.remoteVersion,
            checkResult.remoteVersionId,
            checkResult.manifest?.version,
            checkResult.manifest?.versionId,
            checkResult.manifest?.manifestHash
        ]) {
            if (candidate) {
                candidates.add(candidate);
            }
        }

        if (gate.targetVersion && !candidates.has(gate.targetVersion)) {
            return false;
        }
        if (gate.targetVersionId && !candidates.has(gate.targetVersionId)) {
            return false;
        }

        return true;
    }

    private createManualGateResult(
        action: CocosHotUpdateReleaseGateResult["action"],
        phase: CocosHotUpdateReleaseGateResult["phase"],
        message: string,
        values: Partial<CocosHotUpdateReleaseGateResult> = {}
    ): CocosHotUpdateReleaseGateResult {
        return {
            action,
            message,
            phase,
            targetVersion: values.targetVersion ?? null,
            targetVersionId: values.targetVersionId ?? null,
            activationResult: values.activationResult,
            checkResult: values.checkResult,
            downloadResult: values.downloadResult,
            rollbackResult: values.rollbackResult
        };
    }

    private toTemplateProgress(
        progress: CocosHotUpdateProgress,
        backend: TemplateHotUpdateBackend = "assets-manager"
    ): ITemplateHotUpdateProgress {
        const percent = progress.totalBytes > 0 ? progress.percentByBytes : progress.percentByFile;
        const label = this.formatHotUpdateBackendLabel(backend);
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
            message: `[${label}] ${progress.downloadedFiles}/${progress.totalFiles} files, ${progress.downloadedBytes}/${progress.totalBytes} bytes`
        };
    }

    private captureProgressSample(samples: ITemplateHotUpdateProgress[], sample: ITemplateHotUpdateProgress): void {
        if (samples.length < 160) {
            samples.push(sample);
            return;
        }

        samples[samples.length - 1] = sample;
    }

    private captureAndReportProgress(
        samples: ITemplateHotUpdateProgress[],
        context: ITemplateHotUpdateContext,
        sample: ITemplateHotUpdateProgress
    ): void {
        this.captureProgressSample(samples, sample);
        context.reportProgress(sample);
    }

    private toTemplateResult(
        context: ITemplateHotUpdateContext,
        result: CocosHotUpdateReleaseGateResult,
        progressSamples: ITemplateHotUpdateProgress[],
        backend: TemplateHotUpdateBackend = "assets-manager"
    ): ITemplateHotUpdateResult {
        const hotUpdateConfig = context.config.hotUpdate;
        const label = this.formatHotUpdateBackendLabel(backend);
        const downloadResult = result.downloadResult;
        const checkResult = result.checkResult;
        const state = this.toTemplateResultState(result);
        const downloadedBytes = downloadResult?.downloadedBytes ?? 0;
        const downloadSizeBytes = downloadResult?.totalBytes
            ?? checkResult?.totalBytes
            ?? (result.action === "activated" ? 0 : undefined)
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
            forceRestartAfterUpdate: result.activationResult?.restartRequired === true
                || !!result.rollbackResult?.restartRequired
                || hotUpdateConfig.forceRestartAfterUpdate,
            manifestSource: hotUpdateConfig.manifestUrl || (backend === "js" ? "js-cocos-manifest" : "native-cocos-manifest"),
            manifestVersion: hotUpdateConfig.manifestVersion,
            message: `[${label}] ${result.message}`,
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

    private formatHotUpdateBackendLabel(backend: TemplateHotUpdateBackend): string {
        return backend === "js" ? "JsHotUpdate" : "NativeHotUpdate";
    }

    private delay(milliseconds: number): Promise<void> {
        return new Promise((resolve) => setTimeout(resolve, milliseconds));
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
            backend: this.resolveCocosHotUpdateBackend(context.config.hotUpdate),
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
