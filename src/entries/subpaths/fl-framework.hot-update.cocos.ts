/*
 * @Description: Cocos / 全量热更新按需子路径入口（包含框架热更服务与 Cocos Native / JS 双后端实现，物理隔离出小游戏首包）。
 */

import { applyCocosHotUpdateSearchPaths } from "../../../adapter/cocos/hot-update/cocos-hot-update-boot";
import { createCocosJsHotUpdateService } from "../../../adapter/cocos/hot-update/cocos-js-hot-update-service";
import { createCocosNativeHotUpdateService } from "../../../adapter/cocos/hot-update/cocos-native-hot-update-service";

/**
 * Cocos 热更新桥接函数门面。
 */
export const cocosHotUpdateAdapter = {
    applyCocosHotUpdateSearchPaths,
    createCocosJsHotUpdateService,
    createCocosNativeHotUpdateService
};

export * as hotUpdate from "../../hot-update/index";
export * from "../../hot-update/index";
export * from "../../../adapter/cocos/hot-update/index";
