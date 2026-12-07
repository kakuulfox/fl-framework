import * as fl from "../../../src/fl-framework-core";
import {
    MiniGameHost,
    MiniGameMemoryWarningResult,
    tryResolveMiniGameHost
} from "../minigame-types";

/**
 * 小游戏系统生命周期与低内存协同绑定配置。
 */
export interface MiniGameLifecycleOptions {
    /** 可选显式注入的小游戏宿主对象（如 `wx` 或 `tt`）。 */
    host?: MiniGameHost | null;

    /** 可选关联的音频模块（不传则自动查询已注册的 `AudioModule`）。 */
    audioModule?: fl.audio.IAudioModule | null;

    /** 可选关联的定时器模块（配合 `pauseTimersOnHide` 使用）。 */
    timerModule?: fl.timer.ITimerModule | null;

    /** 可选关联的资源模块（在收到系统 `onMemoryWarning` 时自动执行低内存清理）。 */
    assetModule?: fl.asset.IFLAssetModule | null;

    /** 退至后台（`onHide`）时是否自动暂停 `TimerModule` 并在切回前台时恢复，默认 `false`。 */
    pauseTimersOnHide?: boolean;

    /** 收到系统低内存告警时是否自动调用 `FLAssetModule.runLowMemoryCleanup`，默认 `true`。 */
    cleanupAssetsOnMemoryWarning?: boolean;

    /** 判定为严重内存告警（`"critical"`）的系统告警阈值，默认 `15`（Android `TRIM_MEMORY_RUNNING_CRITICAL`）。 */
    criticalMemoryWarningLevel?: number;

    /** 可选业务侧前台恢复附加回调。 */
    onShow?: (res?: unknown) => void;

    /** 可选业务侧后台挂起附加回调。 */
    onHide?: () => void;

    /** 可选业务侧低内存告警附加回调。 */
    onMemoryWarning?: (level: fl.asset.AssetLowMemoryLevel, rawLevel?: number) => void;
}

/**
 * 小游戏系统生命周期监听订阅句柄。
 */
export interface MiniGameLifecycleSubscription {
    /**
     * 解绑全部已注册的小游戏生命周期与内存告警回调。
     */
    dispose(): void;
}

/**
 * 将微信/抖音小游戏前后台切换、系统音频打断（来电/激励广告）及低内存告警自动桥接到框架模块。
 * @param options 生命周期桥接参数。
 * @returns 可解绑的订阅句柄。
 */
export function bindMiniGameLifecycle(options: MiniGameLifecycleOptions = {}): MiniGameLifecycleSubscription {
    const host = tryResolveMiniGameHost(options.host);
    if (!host) {
        return {
            dispose(): void {
            }
        };
    }

    let disposed = false;
    let isVisible = true;
    let isAudioInterrupted = false;
    let pausedTimerByHide = false;

    const syncAudioFocus = (): void => {
        const audioMod = options.audioModule !== undefined
            ? options.audioModule
            : (fl.FLFrameworkLaunch.hasModule(fl.AudioModule) ? fl.FLFrameworkLaunch.getModule(fl.AudioModule) : null);
        audioMod?.setAppFocused(isVisible && !isAudioInterrupted);
    };

    const handleShow = (res?: unknown): void => {
        if (disposed) {
            return;
        }
        isVisible = true;
        isAudioInterrupted = false;
        syncAudioFocus();

        if (options.pauseTimersOnHide && pausedTimerByHide) {
            pausedTimerByHide = false;
            const timerMod = options.timerModule !== undefined
                ? options.timerModule
                : (fl.FLFrameworkLaunch.hasModule(fl.TimerModule) ? fl.FLFrameworkLaunch.getModule(fl.TimerModule) : null);
            timerMod?.resume();
        }

        options.onShow?.(res);
    };

    const handleHide = (): void => {
        if (disposed) {
            return;
        }
        isVisible = false;
        syncAudioFocus();

        if (options.pauseTimersOnHide) {
            const timerMod = options.timerModule !== undefined
                ? options.timerModule
                : (fl.FLFrameworkLaunch.hasModule(fl.TimerModule) ? fl.FLFrameworkLaunch.getModule(fl.TimerModule) : null);
            if (timerMod && !timerMod.isPaused) {
                pausedTimerByHide = true;
                timerMod.pause();
            }
        }

        options.onHide?.();
    };

    const handleAudioInterruptionBegin = (): void => {
        if (disposed) {
            return;
        }
        isAudioInterrupted = true;
        syncAudioFocus();
    };

    const handleAudioInterruptionEnd = (): void => {
        if (disposed) {
            return;
        }
        isAudioInterrupted = false;
        syncAudioFocus();
    };

    const handleMemoryWarning = (res?: MiniGameMemoryWarningResult): void => {
        if (disposed) {
            return;
        }
        const rawLevel = typeof res?.level === "number" ? res.level : undefined;
        const criticalThreshold = options.criticalMemoryWarningLevel ?? 15;
        const cleanupLevel: fl.asset.AssetLowMemoryLevel = rawLevel !== undefined && rawLevel >= criticalThreshold
            ? "critical"
            : "warning";

        if (options.cleanupAssetsOnMemoryWarning ?? true) {
            try {
                fl.FLFrameworkLaunch.notifyLowMemory(cleanupLevel);
                if (
                    options.assetModule &&
                    options.assetModule !== fl.FLFrameworkLaunch.tryGetModule(fl.asset.FLAssetModule)
                ) {
                    options.assetModule.runLowMemoryCleanup(cleanupLevel);
                }
            } catch {
                // Keep lifecycle resilient even if a module is tearing down.
            }
        }

        options.onMemoryWarning?.(cleanupLevel, rawLevel);
    };

    host.onShow?.(handleShow);
    host.onHide?.(handleHide);
    host.onAudioInterruptionBegin?.(handleAudioInterruptionBegin);
    host.onAudioInterruptionEnd?.(handleAudioInterruptionEnd);
    host.onMemoryWarning?.(handleMemoryWarning);

    return {
        dispose(): void {
            if (disposed) {
                return;
            }
            disposed = true;
            host.offShow?.(handleShow);
            host.offHide?.(handleHide);
            host.offAudioInterruptionBegin?.(handleAudioInterruptionBegin);
            host.offAudioInterruptionEnd?.(handleAudioInterruptionEnd);
            host.offMemoryWarning?.(handleMemoryWarning);
        }
    };
}
