export type GodotTemplateRuntimeProfile = "development" | "staging" | "release";

export interface GodotTemplateRuntimeOptions {
    readonly profile: GodotTemplateRuntimeProfile;
    readonly enableProfilerHud: boolean;
    readonly enableGuideOverlay: boolean;
    readonly enableRuntimeDiagnostics: boolean;
    readonly enableNetworkChannel: boolean;
}

const developmentOptions: GodotTemplateRuntimeOptions = {
    profile: "development",
    enableProfilerHud: true,
    enableGuideOverlay: true,
    enableRuntimeDiagnostics: true,
    enableNetworkChannel: true
};

let currentOptions: GodotTemplateRuntimeOptions = developmentOptions;

export const GodotTemplateRuntimeOptionsStore = {
    configure(options: Partial<GodotTemplateRuntimeOptions> = {}): GodotTemplateRuntimeOptions {
        const profile = options.profile ?? developmentOptions.profile;
        const releaseDefaults = profile === "release"
            ? {
                enableProfilerHud: false,
                enableGuideOverlay: false,
                enableRuntimeDiagnostics: false,
                enableNetworkChannel: true
            }
            : developmentOptions;

        currentOptions = {
            profile,
            enableProfilerHud: options.enableProfilerHud ?? releaseDefaults.enableProfilerHud,
            enableGuideOverlay: options.enableGuideOverlay ?? releaseDefaults.enableGuideOverlay,
            enableRuntimeDiagnostics: options.enableRuntimeDiagnostics ?? releaseDefaults.enableRuntimeDiagnostics,
            enableNetworkChannel: options.enableNetworkChannel ?? releaseDefaults.enableNetworkChannel
        };
        return currentOptions;
    },

    snapshot(): GodotTemplateRuntimeOptions {
        return currentOptions;
    }
};
