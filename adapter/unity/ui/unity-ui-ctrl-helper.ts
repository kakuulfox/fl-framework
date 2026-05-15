import * as fl from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { UnityUICtrl, UnityUIHandle } from "./unity-ui-ctrl";

/**
 * Unity UI 显示配置注册表。
 */
export interface UnityUIShowConfigRegistry {
    /**
     * UI 显示配置及其可选控制器工厂。
     */
    [uiid: number]: fl.ui.UIShowConfig & {
        /**
         * 自定义 UI 控制器创建工厂。
         * @param handle Unity 侧 UI 句柄。
         * @param uiGroup 目标 UI 分组。
         * @param userData 打开 UI 时传入的业务参数。
         * @returns 返回业务自定义 UI 控制器。
         */
        ctrlFactory?: (handle: UnityUIHandle, uiGroup: fl.ui.IUIGroup, userData: Object) => fl.ui.IUICtrl;
    };
}

export class UnityUICtrlHelper implements fl.ui.IUICtrlHelper {
    constructor(
        private readonly _registry: UnityUIShowConfigRegistry,
        private readonly _instantiate: (uiCtrlAsset: Object) => UnityUIHandle
    ) {
    }

    instantiateUICtrl(uiCtrlAsset: Object): Object {
        return this._instantiate(uiCtrlAsset);
    }

    createUICtrl(uiCtrlInstance: Object, uiGroup: fl.ui.IUIGroup, userData: Object, context?: fl.ui.IUICtrlCreateContext): fl.ui.IUICtrl {
        const handle = uiCtrlInstance as UnityUIHandle;
        const resolvedUIID = context?.UIID || this.findUIIDByAssetPath(context?.prefabPath || this.resolveAssetName(userData));
        const config = resolvedUIID ? this._registry[resolvedUIID] : undefined;
        const ctrl = config?.ctrlFactory?.(handle, uiGroup, userData);
        handle.setParent?.((uiGroup.groupHelper as { hostRoot?: Object }).hostRoot ?? null);
        return ctrl ?? new UnityUICtrl(handle);
    }

    releaseUICtrl(uiCtrlAsset: Object, uiCtrlInstance: Object): void {
        void uiCtrlAsset;
        (uiCtrlInstance as UnityUIHandle).removeFromParent?.();
        (uiCtrlInstance as UnityUIHandle).setActive?.(false);
    }

    getUICtrlShowConfig(UIID: number): fl.ui.UIShowConfig {
        const config = this._registry[UIID];
        if (!config) {
            throw new FlFrameworkException(`Missing Unity UI config mapping for UIID ${UIID}.`);
        }
        return {
            bundleName: config.bundleName,
            prefabPath: config.prefabPath,
            uiKind: config.uiKind,
            layer: config.layer,
            maskPolicy: config.maskPolicy ? { ...config.maskPolicy } : undefined,
            modalPolicy: config.modalPolicy
                ? {
                    ...config.modalPolicy,
                    affectLayers: config.modalPolicy.affectLayers ? [...config.modalPolicy.affectLayers] : undefined
                }
                : undefined,
            closePolicy: config.closePolicy ? { ...config.closePolicy } : undefined,
            runtimeFeatures: config.runtimeFeatures ? { ...config.runtimeFeatures } : undefined,
            navigationPolicy: config.navigationPolicy ? { ...config.navigationPolicy } : undefined,
            pauseCovered: config.pauseCovered
        };
    }

    private findUIIDByAssetPath(assetPath: string): number {
        for (const [key, config] of Object.entries(this._registry)) {
            if (config.prefabPath === assetPath) {
                return Number(key);
            }
        }
        return 0;
    }

    private resolveAssetName(userData: Object): string {
        return (userData as { prefabPath?: string; uiCtrlAssetName?: string } | undefined)?.prefabPath
            ?? (userData as { uiCtrlAssetName?: string } | undefined)?.uiCtrlAssetName
            ?? "";
    }
}
