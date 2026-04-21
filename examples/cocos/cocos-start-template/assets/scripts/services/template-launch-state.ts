import type {
    ITemplateBootstrapConfig,
    ITemplateHandshakeProgress,
    ITemplateHandshakeResult,
    ITemplateHotUpdateProgress,
    ITemplateHotUpdateResult,
    TemplateStageStatus
} from "./template-bootstrap-config";

/**
 * 模板启动阶段快照。
 */
export interface ITemplateLaunchSnapshot {
    configStatus: TemplateStageStatus;
    hotUpdateStatus: TemplateStageStatus;
    networkStatus: TemplateStageStatus;
    configMessage: string;
    hotUpdateMessage: string;
    hotUpdateProgress: ITemplateHotUpdateProgress;
    networkMessage: string;
    networkProgress: ITemplateHandshakeProgress;
    bootstrapConfig: ITemplateBootstrapConfig | null;
    handshakeResult: ITemplateHandshakeResult | null;
    hotUpdateResult: ITemplateHotUpdateResult | null;
}

/**
 * 模板启动共享状态。
 */
export class TemplateLaunchState {
    private static _configStatus: TemplateStageStatus = "idle";
    private static _networkStatus: TemplateStageStatus = "idle";
    private static _hotUpdateStatus: TemplateStageStatus = "idle";
    private static _configMessage = "未开始";
    private static _hotUpdateMessage = "未开始";
    private static _networkMessage = "未开始";
    private static _hotUpdateProgress: ITemplateHotUpdateProgress = {
        phase: "idle",
        progress: 0,
        downloadedBytes: 0,
        totalBytes: 0,
        currentBundle: null,
        message: "未开始"
    };
    private static _networkProgress: ITemplateHandshakeProgress = {
        phase: "idle",
        progress: 0,
        currentGateway: null,
        message: "未开始"
    };
    private static _bootstrapConfig: ITemplateBootstrapConfig | null = null;
    private static _handshakeResult: ITemplateHandshakeResult | null = null;
    private static _hotUpdateResult: ITemplateHotUpdateResult | null = null;
    private static _startupGuideOpened = false;

    static reset(): void {
        this._configStatus = "idle";
        this._hotUpdateStatus = "idle";
        this._networkStatus = "idle";
        this._configMessage = "未开始";
        this._hotUpdateMessage = "未开始";
        this._networkMessage = "未开始";
        this._hotUpdateProgress = {
            phase: "idle",
            progress: 0,
            downloadedBytes: 0,
            totalBytes: 0,
            currentBundle: null,
            message: "未开始"
        };
        this._networkProgress = {
            phase: "idle",
            progress: 0,
            currentGateway: null,
            message: "未开始"
        };
        this._bootstrapConfig = null;
        this._handshakeResult = null;
        this._hotUpdateResult = null;
        this._startupGuideOpened = false;
    }

    static markConfigRunning(message: string): void {
        this._configStatus = "running";
        this._configMessage = message;
    }

    static markConfigSuccess(config: ITemplateBootstrapConfig, message: string): void {
        this._configStatus = "success";
        this._configMessage = message;
        this._bootstrapConfig = config;
    }

    static markConfigFailed(config: ITemplateBootstrapConfig, message: string): void {
        this._configStatus = "failed";
        this._configMessage = message;
        this._bootstrapConfig = config;
    }

    static markHotUpdateRunning(message: string): void {
        this._hotUpdateStatus = "running";
        this._hotUpdateMessage = message;
        this._hotUpdateResult = null;
        this._hotUpdateProgress = {
            phase: "checking",
            progress: 0,
            downloadedBytes: 0,
            totalBytes: 0,
            currentBundle: null,
            message
        };
    }

    static updateHotUpdateProgress(progress: ITemplateHotUpdateProgress): void {
        this._hotUpdateProgress = progress;
        this._hotUpdateMessage = progress.message;
    }

    static markHotUpdateSuccess(result: ITemplateHotUpdateResult, message: string): void {
        this._hotUpdateStatus = "success";
        this._hotUpdateMessage = message;
        this._hotUpdateResult = result;
        this._hotUpdateProgress = {
            phase: result.state === "disabled" ? "skipped" : "completed",
            progress: 1,
            downloadedBytes: result.downloadedBytes,
            totalBytes: result.downloadSizeBytes,
            currentBundle: null,
            message
        };
    }

    static markHotUpdateFailed(message: string): void {
        this._hotUpdateStatus = "failed";
        this._hotUpdateMessage = message;
        this._hotUpdateResult = null;
        this._hotUpdateProgress = {
            ...this._hotUpdateProgress,
            message
        };
    }

    static markNetworkRunning(message: string): void {
        this._networkStatus = "running";
        this._networkMessage = message;
        this._networkProgress = {
            phase: "discovering",
            progress: 0,
            currentGateway: null,
            message
        };
    }

    static updateNetworkProgress(progress: ITemplateHandshakeProgress): void {
        this._networkProgress = progress;
        this._networkMessage = progress.message;
    }

    static markNetworkSuccess(result: ITemplateHandshakeResult, message: string): void {
        this._networkStatus = "success";
        this._networkMessage = message;
        this._handshakeResult = result;
        this._networkProgress = {
            phase: "ready",
            progress: 1,
            currentGateway: result.gatewayName,
            message
        };
    }

    static markNetworkFailed(message: string): void {
        this._networkStatus = "failed";
        this._networkMessage = message;
        this._handshakeResult = null;
        this._networkProgress = {
            ...this._networkProgress,
            message
        };
    }

    static snapshot(): ITemplateLaunchSnapshot {
        return {
            configStatus: this._configStatus,
            hotUpdateStatus: this._hotUpdateStatus,
            networkStatus: this._networkStatus,
            configMessage: this._configMessage,
            hotUpdateMessage: this._hotUpdateMessage,
            hotUpdateProgress: this._hotUpdateProgress,
            networkMessage: this._networkMessage,
            networkProgress: this._networkProgress,
            bootstrapConfig: this._bootstrapConfig,
            handshakeResult: this._handshakeResult,
            hotUpdateResult: this._hotUpdateResult
        };
    }

    static tryMarkStartupGuideOpened(): boolean {
        if (this._startupGuideOpened) {
            return false;
        }

        this._startupGuideOpened = true;
        return true;
    }
}
