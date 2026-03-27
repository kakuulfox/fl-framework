import * as fl from "../../../src/fl-framework-core";

export function createGodotNetworkChannel(
    channelId: number,
    helper: fl.net.INetChannelHelper,
    rpcTimeout = 10000
): fl.net.INetChannel {
    const networkModule = fl.FLFrameworkLaunch.getModule(fl.net.NetworkModule);
    return networkModule.createNetChannel(channelId, helper, rpcTimeout);
}

