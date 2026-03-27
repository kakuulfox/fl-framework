import * as fl from "../../../src/fl-framework-core";

export interface UnityFrameworkAdapterOptions {
    assetHelper: fl.asset.IFLLoadAssetAgentHelper;
    uiCtrlHelper: fl.ui.IUICtrlHelper;
    entityHelper: fl.Entity.IEntityHelper;
    localizationHelper?: fl.localization.ILocalizationHelper;
}

export function bindUnityFrameworkAdapters(options: UnityFrameworkAdapterOptions): void {
    const assetModule = fl.FLFrameworkLaunch.getModule(fl.asset.FLAssetModule);
    const uiModule = fl.FLFrameworkLaunch.getModule(fl.ui.UIModule);
    const entityModule = fl.FLFrameworkLaunch.getModule(fl.Entity.EntityModule);
    const objectPoolModule = fl.FLFrameworkLaunch.getModule(fl.objectPool.FLObjectPoolModule);
    const localizationModule = fl.FLFrameworkLaunch.getModule(fl.localization.LocalizationModule);

    assetModule.addLoadAssetAgentHelper(options.assetHelper);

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

