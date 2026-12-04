/*
 * @Description: 全引擎聚合热更新按需子路径入口（供 all profile 使用，同时包含 Cocos / Godot / Unity 热更后端）。
 */

import { applyCocosHotUpdateSearchPaths } from "../../../adapter/cocos/hot-update/cocos-hot-update-boot";
import { createCocosJsHotUpdateService } from "../../../adapter/cocos/hot-update/cocos-js-hot-update-service";
import { createCocosNativeHotUpdateService } from "../../../adapter/cocos/hot-update/cocos-native-hot-update-service";
import {
    applyGodotHotUpdateBoot,
    createGodotHotUpdateService,
    getGodotHotUpdateRuntimeState,
    resolveGodotHotUpdateOverlayPath
} from "../../../adapter/godot/hot-update/godot-hot-update-service";
import {
    applyUnityHotUpdateBoot,
    createUnityHotUpdateService,
    getUnityHotUpdateRuntimeState,
    resolveUnityHotUpdateModulePath
} from "../../../adapter/unity/hot-update/unity-hot-update-service";

/**
 * Cocos 热更新桥接函数门面。
 */
export const cocosHotUpdateAdapter = {
    applyCocosHotUpdateSearchPaths,
    createCocosJsHotUpdateService,
    createCocosNativeHotUpdateService
};

/**
 * Godot 热更新桥接函数门面。
 */
export const godotHotUpdateAdapter = {
    applyGodotHotUpdateBoot,
    createGodotHotUpdateService,
    getGodotHotUpdateRuntimeState,
    resolveGodotHotUpdateOverlayPath
};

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
export * from "../../../adapter/cocos/hot-update/index";
export * from "../../../adapter/godot/hot-update/index";
export * from "../../../adapter/unity/hot-update/index";
