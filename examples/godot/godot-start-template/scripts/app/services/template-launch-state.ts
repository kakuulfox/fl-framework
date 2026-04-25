export type GodotTemplateStageStatus = "pending" | "running" | "success" | "failed";

export interface GodotTemplateLaunchSnapshot {
    readonly config: GodotTemplateStageStatus;
    readonly preload: GodotTemplateStageStatus;
    readonly network: GodotTemplateStageStatus;
    readonly currentProcedure: string;
    readonly openedScreens: readonly string[];
    readonly startedAt: number;
    readonly updatedAt: number;
}

const openedScreens = new Set<string>();
let startedAt = Date.now();
let config: GodotTemplateStageStatus = "pending";
let preload: GodotTemplateStageStatus = "pending";
let network: GodotTemplateStageStatus = "pending";
let currentProcedure = "未启动";
let updatedAt = startedAt;

export const GodotTemplateLaunchState = {
    reset(): void {
        openedScreens.clear();
        startedAt = Date.now();
        updatedAt = startedAt;
        config = "pending";
        preload = "pending";
        network = "pending";
        currentProcedure = "未启动";
    },

    setConfigStatus(status: GodotTemplateStageStatus): void {
        config = status;
        updatedAt = Date.now();
    },

    setPreloadStatus(status: GodotTemplateStageStatus): void {
        preload = status;
        updatedAt = Date.now();
    },

    setNetworkStatus(status: GodotTemplateStageStatus): void {
        network = status;
        updatedAt = Date.now();
    },

    setCurrentProcedure(name: string): void {
        currentProcedure = name;
        updatedAt = Date.now();
    },

    markScreenOpened(name: string): void {
        openedScreens.add(name);
        updatedAt = Date.now();
    },

    snapshot(): GodotTemplateLaunchSnapshot {
        return {
            config,
            preload,
            network,
            currentProcedure,
            openedScreens: Array.from(openedScreens),
            startedAt,
            updatedAt
        };
    }
};
