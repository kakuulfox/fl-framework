import * as fl from "../../../src/fl-framework-core";
import { GodotAssetReleaseBackend, GodotAssetReleaseBackendOptions } from "../asset/godot-asset-release-backend";

/**
 * Godot 框架绑定参数。
 * 负责把项目侧实现的资源、UI、Entity 与本地化桥接能力装配到 `fl-framework`。
 */
export interface GodotFrameworkAdapterOptions {
    /** 资源加载帮助器。 */
    assetHelper: fl.asset.IFLLoadAssetAgentHelper;
    /** UI 控制器帮助器。 */
    uiCtrlHelper: fl.ui.IUICtrlHelper;
    /** 实体帮助器。 */
    entityHelper: fl.Entity.IEntityHelper;
    /** 可选的本地化帮助器。 */
    localizationHelper?: fl.localization.ILocalizationHelper;
    /** 直接传入资源释放后端实例。 */
    assetReleaseBackend?: fl.asset.IAssetReleaseBackend | null;
    /** 按参数构建默认 Godot 资源释放后端。 */
    assetReleaseBackendOptions?: GodotAssetReleaseBackendOptions;
}

/**
 * 将 Godot 适配层帮助器绑定到框架模块。
 * @param options Godot 宿主桥接参数。
 */
export function bindGodotFrameworkAdapters(options: GodotFrameworkAdapterOptions): void {
    const assetModule = fl.FLFrameworkLaunch.getModule(fl.asset.FLAssetModule);
    const uiModule = fl.FLFrameworkLaunch.getModule(fl.ui.UIModule);
    const entityModule = fl.FLFrameworkLaunch.getModule(fl.Entity.EntityModule);
    const objectPoolModule = fl.FLFrameworkLaunch.getModule(fl.objectPool.FLObjectPoolModule);
    const localizationModule = fl.FLFrameworkLaunch.getModule(fl.localization.LocalizationModule);

    assetModule.addLoadAssetAgentHelper(options.assetHelper);
    if (options.assetReleaseBackend !== undefined) {
        assetModule.setReleaseBackend(options.assetReleaseBackend);
    } else if (options.assetReleaseBackendOptions) {
        assetModule.setReleaseBackend(new GodotAssetReleaseBackend(options.assetReleaseBackendOptions));
    }

    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule);
    uiModule.setUICtrlHelper(options.uiCtrlHelper);

    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule);
    entityModule.setEntityHelper(options.entityHelper);

    if (options.localizationHelper) {
        localizationModule.setLocalizationHelper(options.localizationHelper);
    }
}
