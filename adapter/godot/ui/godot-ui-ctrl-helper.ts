import * as fl from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { disposeGodotNativeNodeLike, instantiateGodotNativeNode } from "../runtime/godot-native-node-handle";
import { GodotUICtrl, GodotUIHandle } from "./godot-ui-ctrl";

/**
 * Godot UI 打开配置注册表。
 */
export interface GodotUIShowConfigRegistry {
    /**
     * UI 配置，以 UIID 为 key。
     */
    [uiid: number]: fl.ui.UIShowConfig & {
        /**
         * 自定义 UI 控制器工厂。
         * @param handle 宿主 UI 句柄。
         * @param uiGroup UI 分组。
         * @param userData 打开 UI 时传入的数据。
         * @returns 自定义 UI 控制器实例。
         */
        ctrlFactory?: (handle: GodotUIHandle, uiGroup: fl.ui.IUIGroup, userData: Object) => fl.ui.IUICtrl;
    };
}

/**
 * Godot UI 控制器帮助器。
 * 负责 UI 配置查询、宿主实例化与默认父节点挂接。
 */
export class GodotUICtrlHelper implements fl.ui.IUICtrlHelper {
    /**
     * 创建 Godot UI 控制器帮助器。
     * @param _registry UI 打开配置注册表。
     * @param _instantiate UI 宿主实例化函数。
     */
    constructor(
        private readonly _registry: GodotUIShowConfigRegistry,
        private readonly _instantiate: (uiCtrlAsset: Object) => GodotUIHandle = instantiateGodotNativeNode
    ) {
    }

    instantiateUICtrl(uiCtrlAsset: Object): Object {
        return this._instantiate(uiCtrlAsset);
    }

    createUICtrl(uiCtrlInstance: Object, uiGroup: fl.ui.IUIGroup, userData: Object, context?: fl.ui.IUICtrlCreateContext): fl.ui.IUICtrl {
        const handle = uiCtrlInstance as GodotUIHandle;
        const resolvedUIID = context?.sourceUIID || context?.UIID || this.findUIIDByAssetPath(context?.prefabPath || this.resolveAssetName(userData));
        const config = resolvedUIID ? this._registry[resolvedUIID] : undefined;
        const ctrl = config?.ctrlFactory?.(handle, uiGroup, userData) ?? new GodotUICtrl(handle);
        if (typeof (ctrl as { setCreateContext?: (ctx?: fl.ui.IUICtrlCreateContext) => void }).setCreateContext === "function") {
            (ctrl as { setCreateContext: (ctx?: fl.ui.IUICtrlCreateContext) => void }).setCreateContext(context);
        }
        handle.reparent?.((uiGroup.groupHelper as { hostRoot?: Object }).hostRoot ?? null);
        return ctrl;
    }

    releaseUICtrl(uiCtrlAsset: Object, uiCtrlInstance: Object): void {
        void uiCtrlAsset;
        if (disposeGodotNativeNodeLike(uiCtrlInstance)) {
            return;
        }

        const handle = uiCtrlInstance as GodotUIHandle;
        handle.reparent?.(null);
        handle.setVisible?.(false);
    }

    getUICtrlShowConfig(UIID: number): fl.ui.UIShowConfig {
        const config = this._registry[UIID];
        if (!config) {
            throw new FlFrameworkException(`Missing Godot UI config mapping for UIID ${UIID}.`);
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

    /**
     * 根据 prefab 路径反查 UIID。
     * @param assetPath prefab 逻辑路径。
     * @returns 匹配到的 UIID，未命中时返回 `0`。
     */
    private findUIIDByAssetPath(assetPath: string): number {
        for (const [key, config] of Object.entries(this._registry)) {
            if (config.prefabPath === assetPath) {
                return Number(key);
            }
        }
        return 0;
    }

    /**
     * 从用户数据中解析 prefab 逻辑名。
     * @param userData 打开 UI 传入的业务参数。
     * @returns prefab 路径或资产名。
     */
    private resolveAssetName(userData: Object): string {
        return (userData as { prefabPath?: string; uiCtrlAssetName?: string } | undefined)?.prefabPath
            ?? (userData as { uiCtrlAssetName?: string } | undefined)?.uiCtrlAssetName
            ?? "";
    }
}
