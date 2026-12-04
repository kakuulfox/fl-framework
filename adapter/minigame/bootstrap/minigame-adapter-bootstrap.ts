import * as fl from "../../../src/fl-framework-core";
import { MiniGameHttpTransportBackend } from "../http/minigame-http-transport-backend";
import {
    bindMiniGameLifecycle,
    MiniGameLifecycleOptions,
    MiniGameLifecycleSubscription
} from "../lifecycle/minigame-lifecycle-binder";
import { MiniGameHost, tryResolveMiniGameHost } from "../minigame-types";
import { createMiniGameSocketFactory } from "../network/minigame-net-socket";
import { MiniGameStorageBackend } from "../storage/minigame-storage-backend";

/**
 * 一键装配微信/抖音小游戏跨宿主薄适配层的配置项。
 */
export interface MiniGameAdapterBootstrapOptions {
    /** 可选显式传入的小游戏宿主对象（如 `wx` 或 `tt`）；未传时自动探测全局宿主。 */
    host?: MiniGameHost | null;

    /** 是否将 `MiniGameHttpTransportBackend` 注入到 `HttpModule`，默认 `true`。 */
    bindHttp?: boolean;

    /** 是否将独立 `SocketTask` 工厂注入到 `NetworkModule`，默认 `true`。 */
    bindNetworkSocket?: boolean;

    /** 是否将 `MiniGameStorageBackend` 注入到 `StorageModule`，默认 `true`。 */
    bindStorage?: boolean;

    /** 是否自动绑定前后台焦点、音频中断恢复与低内存清理生命周期，默认 `true`。 */
    bindLifecycle?: boolean | Omit<MiniGameLifecycleOptions, "host">;
}

/**
 * 小游戏适配层一键安装返回句柄。
 */
export interface MiniGameAdapterBootstrapHandle {
    /** 本次是否成功检测到小游戏宿主并完成挂载。 */
    readonly installed: boolean;
    /** 检测到的宿主对象或 `null`。 */
    readonly host: MiniGameHost | null;
    /** 生命周期监听订阅句柄。 */
    readonly lifecycle: MiniGameLifecycleSubscription | null;
    /**
     * 解绑小游戏系统生命周期监听。
     */
    dispose(): void;
}

/**
 * 按需为当前进程安装微信/抖音小游戏传输、存储与生命周期适配（在非小游戏 H5/Native 环境下若未显式传入 `host` 则安全空转返回 `installed: false`）。
 * @param options 装配选项。
 * @returns 安装结果与生命周期解绑句柄。
 */
export function installMiniGameAdapters(options: MiniGameAdapterBootstrapOptions = {}): MiniGameAdapterBootstrapHandle {
    const host = tryResolveMiniGameHost(options.host);
    if (!host) {
        return {
            installed: false,
            host: null,
            lifecycle: null,
            dispose(): void {
            }
        };
    }

    if (options.bindHttp ?? true) {
        const httpModule = fl.FLFrameworkLaunch.getModule(fl.http.HttpModule);
        httpModule.setTransportBackend(new MiniGameHttpTransportBackend({ host }));
    }

    if (options.bindNetworkSocket ?? true) {
        const networkModule = fl.FLFrameworkLaunch.getModule(fl.net.NetworkModule);
        networkModule.setSocketFactory(createMiniGameSocketFactory({ host }));
    }

    if (options.bindStorage ?? true) {
        const storageModule = fl.FLFrameworkLaunch.getModule(fl.StorageModule);
        storageModule.setBackend(new MiniGameStorageBackend({ host }));
    }

    let lifecycle: MiniGameLifecycleSubscription | null = null;
    if (options.bindLifecycle ?? true) {
        const lifecycleOpts = typeof options.bindLifecycle === "object" ? options.bindLifecycle : {};
        lifecycle = bindMiniGameLifecycle({
            ...lifecycleOpts,
            host
        });
    }

    return {
        installed: true,
        host,
        lifecycle,
        dispose(): void {
            lifecycle?.dispose();
        }
    };
}
