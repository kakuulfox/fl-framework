import * as fl from "../../../src/fl-framework-core";

/**
 * 创建 Godot 运行时使用的网络通道。
 * @param channelId 通道编号。
 * @param helper 通道帮助器。
 * @param rpcTimeout RPC 超时时间，单位毫秒。
 * @returns 已注册到 `NetworkModule` 的网络通道。
 */
export function createGodotNetworkChannel(
    channelId: number,
    helper: fl.net.INetChannelHelper,
    rpcTimeout = 10000
): fl.net.INetChannel {
    const networkModule = fl.FLFrameworkLaunch.getModule(fl.net.NetworkModule);
    return networkModule.createNetChannel(channelId, helper, rpcTimeout);
}
