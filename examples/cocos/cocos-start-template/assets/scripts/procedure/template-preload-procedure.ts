import { asset, FLFrameworkLaunch, procedure } from "fl-framework";
import {
    TEMPLATE_GUIDE_UI_ID,
    TEMPLATE_HOME_UI_ID,
    TEMPLATE_LOBBY_UI_ID,
    TEMPLATE_LOGIN_UI_ID,
    TEMPLATE_POPUP_UI_ID,
    TEMPLATE_SPLASH_UI_ID,
    TEMPLATE_UI_CONFIGS
} from "../template-config";
import { TemplateConfigService } from "../services/template-config-service";
import { TemplateLaunchState } from "../services/template-launch-state";
import { TemplateHomeProcedure } from "./template-home-procedure";

/**
 * 示例资源预热流程。
 * 负责预加载首页常驻 UI 和 Popup UI，作为首包资源预热的挂点。
 */
export class TemplatePreloadProcedure extends procedure.ProcedureBase {
    /** 当前预热任务是否已经启动。 */
    private _started = false;

    /** 当前预热任务是否已经完成。 */
    private _completed = false;

    /** 当前预热任务是否失败。 */
    private _failed = false;

    override onEnter(): void {
        this._started = false;
        this._completed = false;
        this._failed = false;
    }

    /**
     * 启动首页资源预热，完成后切到首页流程。
     * @param procedureOwner 流程所属状态机。
     */
    override onUpdate(procedureOwner: procedure.ProcedureOwner): void {
        if (this._failed) {
            this.changeState(procedureOwner, TemplateHomeProcedure);
            return;
        }

        if (this._completed) {
            this.changeState(procedureOwner, TemplateHomeProcedure);
            return;
        }

        if (this._started) {
            return;
        }

        this._started = true;
        void this.preloadTemplateAssets();
    }

    /** 异步预热首页与弹窗 prefab。 */
    private async preloadTemplateAssets(): Promise<void> {
        const assetModule = FLFrameworkLaunch.getModule(asset.FLAssetModule);
        const snapshot = TemplateLaunchState.snapshot();
        const config = snapshot.bootstrapConfig ?? TemplateConfigService.createFallbackConfig();
        const preloadUIIds = config.preload.preloadUIIds.length > 0
            ? config.preload.preloadUIIds
            : [
                TEMPLATE_SPLASH_UI_ID,
                TEMPLATE_HOME_UI_ID,
                TEMPLATE_LOGIN_UI_ID,
                TEMPLATE_LOBBY_UI_ID,
                TEMPLATE_GUIDE_UI_ID,
                TEMPLATE_POPUP_UI_ID
            ];

        try {
            for (const bundleName of config.preload.preloadBundles) {
                await assetModule.loadBundleAsync(bundleName);
            }

            for (const uiId of preloadUIIds) {
                const uiConfig = TEMPLATE_UI_CONFIGS[uiId];
                if (!uiConfig) {
                    continue;
                }

                await assetModule.loadPrefabAsync(uiConfig.bundleName, uiConfig.prefabPath);
            }
            this._completed = true;
        } catch {
            this._failed = true;
        }
    }
}
