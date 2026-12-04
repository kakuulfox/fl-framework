/*
 * @Description: Godot 热更新按需子路径入口（包含框架热更服务与 Godot user:// + .pck + 脚本覆盖层后端实现）。
 */

import {
    applyGodotHotUpdateBoot,
    createGodotHotUpdateService,
    getGodotHotUpdateRuntimeState,
    resolveGodotHotUpdateOverlayPath
} from "../../../adapter/godot/hot-update/godot-hot-update-service";

/**
 * Godot 热更新桥接函数门面。
 */
export const godotHotUpdateAdapter = {
    applyGodotHotUpdateBoot,
    createGodotHotUpdateService,
    getGodotHotUpdateRuntimeState,
    resolveGodotHotUpdateOverlayPath
};

export * as hotUpdate from "../../hot-update/index";
export * from "../../hot-update/index";
export * from "../../../adapter/godot/hot-update/index";
