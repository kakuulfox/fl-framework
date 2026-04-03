import * as fl from "../../../src/fl-framework-core";
import { UnityAssetReleaseBackend, UnityAssetReleaseBackendOptions } from "../asset/unity-asset-release-backend";

/**
 * Unity 适配器绑定参数。
 */
export interface UnityFrameworkAdapterOptions {
    /**
     * 资源加载助手实现。
     */
    assetHelper: fl.asset.IFLLoadAssetAgentHelper;
    /**
     * UI 控制器助手实现。
     */
    uiCtrlHelper: fl.ui.IUICtrlHelper;
    /**
     * 实体助手实现。
     */
    entityHelper: fl.Entity.IEntityHelper;
    /**
     * 本地化助手实现。
     */
    localizationHelper?: fl.localization.ILocalizationHelper;
    /**
     * 资源释放后端实例。
     */
    assetReleaseBackend?: fl.asset.IAssetReleaseBackend | null;
    /**
     * 资源释放后端构建参数。
     */
    assetReleaseBackendOptions?: UnityAssetReleaseBackendOptions;
}

export function bindUnityFrameworkAdapters(options: UnityFrameworkAdapterOptions): void {
    const assetModule = fl.FLFrameworkLaunch.getModule(fl.asset.FLAssetModule);
    const uiModule = fl.FLFrameworkLaunch.getModule(fl.ui.UIModule);
    const entityModule = fl.FLFrameworkLaunch.getModule(fl.Entity.EntityModule);
    const objectPoolModule = fl.FLFrameworkLaunch.getModule(fl.objectPool.FLObjectPoolModule);
    const localizationModule = fl.FLFrameworkLaunch.getModule(fl.localization.LocalizationModule);

    assetModule.addLoadAssetAgentHelper(options.assetHelper);
    if (options.assetReleaseBackend !== undefined) {
        assetModule.setReleaseBackend(options.assetReleaseBackend);
    } else if (options.assetReleaseBackendOptions) {
        assetModule.setReleaseBackend(new UnityAssetReleaseBackend(options.assetReleaseBackendOptions));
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