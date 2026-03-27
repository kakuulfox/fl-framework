import * as fl from "../../../src/fl-framework-core";
import { GodotUICtrl, GodotUIHandle } from "./godot-ui-ctrl";

export interface GodotUIShowConfigRegistry {
    [uiid: number]: fl.ui.UIShowConfig & {
        ctrlFactory?: (handle: GodotUIHandle, uiGroup: fl.ui.IUIGroup, userData: Object) => fl.ui.IUICtrl;
    };
}

export class GodotUICtrlHelper implements fl.ui.IUICtrlHelper {
    constructor(
        private readonly _registry: GodotUIShowConfigRegistry,
        private readonly _instantiate: (uiCtrlAsset: Object) => GodotUIHandle
    ) {
    }

    instantiateUICtrl(uiCtrlAsset: Object): Object {
        return this._instantiate(uiCtrlAsset);
    }

    createUICtrl(uiCtrlInstance: Object, uiGroup: fl.ui.IUIGroup, userData: Object, context?: fl.ui.IUICtrlCreateContext): fl.ui.IUICtrl {
        const handle = uiCtrlInstance as GodotUIHandle;
        const resolvedUIID = context?.UIID || this.findUIIDByAssetPath(context?.prefabPath || this.resolveAssetName(userData));
        const config = resolvedUIID ? this._registry[resolvedUIID] : undefined;
        const ctrl = config?.ctrlFactory?.(handle, uiGroup, userData);
        handle.reparent?.((uiGroup.groupHelper as { hostRoot?: Object }).hostRoot ?? null);
        return ctrl ?? new GodotUICtrl(handle);
    }

    releaseUICtrl(uiCtrlAsset: Object, uiCtrlInstance: Object): void {
        void uiCtrlAsset;
        (uiCtrlInstance as GodotUIHandle).reparent?.(null);
        (uiCtrlInstance as GodotUIHandle).setVisible?.(false);
    }

    getUICtrlShowConfig(UIID: number): fl.ui.UIShowConfig {
        const config = this._registry[UIID];
        if (!config) {
            throw new Error(`Missing Godot UI config mapping for UIID ${UIID}.`);
        }
        return {
            bundleName: config.bundleName,
            prefabPath: config.prefabPath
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

