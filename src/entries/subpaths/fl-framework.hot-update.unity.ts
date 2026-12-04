/*
 * @Description: Unity / PuerTS 热更新按需子路径入口（包含框架热更服务与 persistentDataPath + PuerTS 脚本/Bundle/HybridCLR 挂载后端实现）。
 */

import {
    applyUnityHotUpdateBoot,
    createUnityHotUpdateService,
    getUnityHotUpdateRuntimeState,
    resolveUnityHotUpdateModulePath
} from "../../../adapter/unity/hot-update/unity-hot-update-service";

/**
 * Unity 热更新桥接函数门面。
 */
export const unityHotUpdateAdapter = {
    applyUnityHotUpdateBoot,
    createUnityHotUpdateService,
    getUnityHotUpdateRuntimeState,
    resolveUnityHotUpdateModulePath
};

export * as hotUpdate from "../../hot-update/index";
export * from "../../hot-update/index";
export * from "../../../adapter/unity/hot-update/index";
