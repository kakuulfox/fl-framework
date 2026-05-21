import { JsonAsset } from "cc";
import { asset, FLFrameworkLaunch } from "fl-framework";
import {
    TEMPLATE_BOOTSTRAP_CONFIG_ASSET_PATH,
    TEMPLATE_BOOTSTRAP_CONFIG_BUNDLE_NAME,
    TEMPLATE_HANDSHAKE_DELAY_SECONDS,
    TEMPLATE_HOME_UI_ID,
    TEMPLATE_NETWORK_CHANNEL_ID,
    TEMPLATE_POPUP_UI_ID
} from "../template-config";
import type {
    ITemplateBootstrapConfig,
    ITemplateFeatureFlags,
    ITemplateHotUpdateConfig,
    ITemplateNetworkConfig,
    ITemplateNetworkEndpointConfig,
    ITemplatePreloadConfig
} from "./template-bootstrap-config";

export type TemplateBootstrapConfigLoader = () =>
    Promise<Partial<ITemplateBootstrapConfig> | ITemplateBootstrapConfig | null | undefined>
    | Partial<ITemplateBootstrapConfig>
    | ITemplateBootstrapConfig
    | null
    | undefined;

/** 示例启动配置服务。 */
export class TemplateConfigService {
    private static _loader: TemplateBootstrapConfigLoader | null = null;

    static setLoader(loader: TemplateBootstrapConfigLoader | null): void {
        this._loader = loader;
    }

    static async loadBootstrapConfig(): Promise<ITemplateBootstrapConfig> {
        if (this._loader) {
            return this.normalizeBootstrapConfig(this._loader());
        }

        return this.normalizeBootstrapConfig(this.loadEmbeddedBootstrapConfig());
    }

    static async loadEmbeddedBootstrapConfig(): Promise<Partial<ITemplateBootstrapConfig>> {
        const assetModule = FLFrameworkLaunch.getModule(asset.FLAssetModule);
        const handle = await assetModule.loadAssetAsync(
            TEMPLATE_BOOTSTRAP_CONFIG_BUNDLE_NAME,
            TEMPLATE_BOOTSTRAP_CONFIG_ASSET_PATH,
            JsonAsset
        );

        const jsonAsset = handle.asset as JsonAsset | null;
        return (jsonAsset?.json ?? {}) as Partial<ITemplateBootstrapConfig>;
    }

    static createFallbackConfig(): ITemplateBootstrapConfig {
        return {
            projectName: "FL Framework Template",
            configVersion: "fallback",
            environment: "local",
            defaultLanguage: "zh-CN",
            handshakeMessage: "使用默认本地配置完成握手。",
            network: {
                defaultChannelId: TEMPLATE_NETWORK_CHANNEL_ID,
                handshakeProtocol: "template/local-handshake",
                handshakeDelaySeconds: TEMPLATE_HANDSHAKE_DELAY_SECONDS,
                gateway: {
                    name: "local-gateway",
                    url: "ws://127.0.0.1:18080/mock-gateway",
                    secure: false,
                    protocols: ["template-local"]
                },
                backupGateways: []
            },
            preload: {
                preloadUIIds: [TEMPLATE_HOME_UI_ID, TEMPLATE_POPUP_UI_ID],
                preloadBundles: ["resources"]
            },
            hotUpdate: {
                appId: "godmud-template",
                channel: "local",
                currentVersion: "1.1.0",
                backend: "js",
                useNativeUpdater: false,
                localManifestUrl: "project.manifest",
                targetVersion: "",
                targetVersionId: "",
                releasePhase: "preload",
                manifestVersion: "baseline-1.1.0",
                manifestUrl: "https://cdn.godmud.local/hotupdate/dev/project.manifest",
                packageBaseUrl: "https://cdn.godmud.local/hotupdate/dev",
                changedBundles: [],
                estimatedDownloadBytes: 0,
                forceRestartAfterUpdate: false,
                allowDownloadOnActivate: false,
                resumeDownload: true,
                maxConcurrentTask: 6,
                nativeVersion: "100",
                engineVersion: "3.8",
                validationReportPath: "",
                validationAutoQuit: false
            },
            features: {
                enableHotUpdate: false,
                enableLocalizationRestore: true,
                enableMockHandshake: true
            }
        };
    }

    private static async normalizeBootstrapConfig(
        source: Promise<Partial<ITemplateBootstrapConfig> | ITemplateBootstrapConfig | null | undefined>
            | Partial<ITemplateBootstrapConfig>
            | ITemplateBootstrapConfig
            | null
            | undefined
    ): Promise<ITemplateBootstrapConfig> {
        const fallback = this.createFallbackConfig();
        const raw = (await source ?? {}) as Partial<ITemplateBootstrapConfig>;
        return {
            projectName: raw.projectName || fallback.projectName,
            configVersion: raw.configVersion || "1.0.0",
            environment: raw.environment || fallback.environment,
            defaultLanguage: raw.defaultLanguage || fallback.defaultLanguage,
            handshakeMessage: raw.handshakeMessage || fallback.handshakeMessage,
            network: this.normalizeNetworkConfig(raw.network, fallback.network),
            preload: this.normalizePreloadConfig(raw.preload, fallback.preload),
            hotUpdate: this.normalizeHotUpdateConfig(raw.hotUpdate, fallback.hotUpdate),
            features: this.normalizeFeatureFlags(raw.features, fallback.features)
        };
    }

    private static normalizeNetworkConfig(
        raw: Partial<ITemplateNetworkConfig> | undefined,
        fallback: ITemplateNetworkConfig
    ): ITemplateNetworkConfig {
        return {
            defaultChannelId: raw?.defaultChannelId ?? fallback.defaultChannelId,
            handshakeProtocol: raw?.handshakeProtocol || fallback.handshakeProtocol,
            handshakeDelaySeconds: this.normalizePositiveSeconds(raw?.handshakeDelaySeconds, fallback.handshakeDelaySeconds),
            gateway: this.normalizeNetworkEndpoint(raw?.gateway, fallback.gateway),
            backupGateways: this.normalizeNetworkEndpointList(raw?.backupGateways, fallback.backupGateways)
        };
    }

    private static normalizePreloadConfig(
        raw: Partial<ITemplatePreloadConfig> | undefined,
        fallback: ITemplatePreloadConfig
    ): ITemplatePreloadConfig {
        return {
            preloadUIIds: this.normalizeIntegerList(raw?.preloadUIIds, fallback.preloadUIIds),
            preloadBundles: this.normalizeStringList(raw?.preloadBundles, fallback.preloadBundles)
        };
    }

    private static normalizeHotUpdateConfig(
        raw: Partial<ITemplateHotUpdateConfig> | undefined,
        fallback: ITemplateHotUpdateConfig
    ): ITemplateHotUpdateConfig {
        return {
            appId: raw?.appId || fallback.appId,
            channel: raw?.channel || fallback.channel,
            currentVersion: raw?.currentVersion || fallback.currentVersion,
            backend: raw?.backend ?? fallback.backend,
            useNativeUpdater: raw?.useNativeUpdater ?? fallback.useNativeUpdater,
            localManifestUrl: raw?.localManifestUrl || fallback.localManifestUrl,
            targetVersion: raw?.targetVersion ?? fallback.targetVersion,
            targetVersionId: raw?.targetVersionId ?? fallback.targetVersionId,
            releasePhase: this.normalizeHotUpdateReleasePhase(raw?.releasePhase, fallback.releasePhase),
            manifestVersion: raw?.manifestVersion || fallback.manifestVersion,
            manifestUrl: raw?.manifestUrl || fallback.manifestUrl,
            packageBaseUrl: raw?.packageBaseUrl || fallback.packageBaseUrl,
            changedBundles: this.normalizeStringList(raw?.changedBundles, fallback.changedBundles),
            estimatedDownloadBytes: this.normalizeNonNegativeInteger(
                raw?.estimatedDownloadBytes,
                fallback.estimatedDownloadBytes
            ),
            forceRestartAfterUpdate: raw?.forceRestartAfterUpdate ?? fallback.forceRestartAfterUpdate,
            allowDownloadOnActivate: raw?.allowDownloadOnActivate ?? fallback.allowDownloadOnActivate,
            resumeDownload: raw?.resumeDownload ?? fallback.resumeDownload,
            maxConcurrentTask: this.normalizePositiveInteger(raw?.maxConcurrentTask, fallback.maxConcurrentTask),
            nativeVersion: raw?.nativeVersion || fallback.nativeVersion,
            engineVersion: raw?.engineVersion || fallback.engineVersion,
            validationReportPath: raw?.validationReportPath || fallback.validationReportPath,
            validationAutoQuit: raw?.validationAutoQuit ?? fallback.validationAutoQuit
        };
    }

    private static normalizeFeatureFlags(
        raw: Partial<ITemplateFeatureFlags> | undefined,
        fallback: ITemplateFeatureFlags
    ): ITemplateFeatureFlags {
        return {
            enableHotUpdate: raw?.enableHotUpdate ?? fallback.enableHotUpdate,
            enableLocalizationRestore: raw?.enableLocalizationRestore ?? fallback.enableLocalizationRestore,
            enableMockHandshake: raw?.enableMockHandshake ?? fallback.enableMockHandshake
        };
    }

    private static normalizeNetworkEndpoint(
        raw: Partial<ITemplateNetworkEndpointConfig> | undefined,
        fallback: ITemplateNetworkEndpointConfig
    ): ITemplateNetworkEndpointConfig {
        return {
            name: raw?.name || fallback.name,
            url: raw?.url || fallback.url,
            secure: raw?.secure ?? fallback.secure,
            protocols: this.normalizeStringList(raw?.protocols, fallback.protocols)
        };
    }

    private static normalizeNetworkEndpointList(
        raw: ITemplateNetworkEndpointConfig[] | undefined,
        fallback: ITemplateNetworkEndpointConfig[]
    ): ITemplateNetworkEndpointConfig[] {
        if (!Array.isArray(raw) || raw.length <= 0) {
            return fallback.slice();
        }

        return raw.map((item, index) =>
            this.normalizeNetworkEndpoint(item, fallback[index] ?? fallback[0] ?? {
                name: `backup-${index + 1}`,
                url: "",
                secure: false,
                protocols: []
            })
        );
    }

    private static normalizeIntegerList(list: number[] | undefined, fallback: number[]): number[] {
        if (!Array.isArray(list) || list.length <= 0) {
            return fallback.slice();
        }

        const values = list.filter((item) => Number.isInteger(item) && item > 0);
        return values.length > 0 ? values : fallback.slice();
    }

    private static normalizeStringList(list: string[] | undefined, fallback: string[]): string[] {
        if (!Array.isArray(list) || list.length <= 0) {
            return fallback.slice();
        }

        const values = list.filter((item) => typeof item === "string" && item.length > 0);
        return values.length > 0 ? values : fallback.slice();
    }

    private static normalizePositiveSeconds(value: number | undefined, fallback: number): number {
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
            return fallback;
        }

        return value;
    }

    private static normalizeNonNegativeInteger(value: number | undefined, fallback: number): number {
        if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value) || value < 0) {
            return fallback;
        }

        return value;
    }

    private static normalizePositiveInteger(value: number | undefined, fallback: number): number {
        if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value) || value <= 0) {
            return fallback;
        }

        return value;
    }

    private static normalizeHotUpdateReleasePhase(
        value: string | undefined,
        fallback: ITemplateHotUpdateConfig["releasePhase"]
    ): ITemplateHotUpdateConfig["releasePhase"] {
        switch (value) {
            case "disabled":
            case "preload":
            case "activate":
            case "force_activate":
            case "rollback":
            case "rollback_to_embedded":
                return value;
            default:
                return fallback;
        }
    }
}
