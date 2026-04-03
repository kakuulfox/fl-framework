import { instantiate, Node, Prefab } from "cc";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { ui } from "../../../src/fl-framework-core";
import { CocosUICtrl } from "./cocos-ui-ctrl";

/**
 * Cocos UI 显示配置注册表。
 */
export interface UIShowConfigRegistry {
    /**
     * UI 显示配置及其可选控制器扩展。
     */
    [uiid: number]: ui.UIShowConfig & {
        /** 可选控制器组件类型。 */
        component?: typeof CocosUICtrl;

        /** 可选自定义控制器创建工厂。 */
        ctrlFactory?: (node: Node, uiGroup: ui.IUIGroup, userData: Object) => ui.IUICtrl;
    };
}

/**
 * Cocos UI controller helper.
 */
export class CocosUICtrlHelper implements ui.IUICtrlHelper {
    /**
     * @param _registry UI config registry.
     */
    constructor(private readonly _registry: UIShowConfigRegistry) {
    }

    /**
     * Instantiate a UI prefab.
     * @param uiCtrlAssetName UI prefab asset.
     * @returns Instantiated node.
     */
    instantiateUICtrl(uiCtrlAssetName: Object): Object {
        return instantiate(uiCtrlAssetName as Prefab);
    }

    /**
     * Create a UI controller instance.
     * @param uiCtrlInstance UI instance object.
     * @param uiGroup UI group.
     * @param userData User data.
     * @param context Creation context.
     * @returns Created UI controller.
     */
    createUICtrl(uiCtrlInstance: Object, uiGroup: ui.IUIGroup, userData: Object, context?: ui.IUICtrlCreateContext): ui.IUICtrl {
        const node = uiCtrlInstance as Node;
        const config = this.resolveConfig(context);
        const ctrl = config?.ctrlFactory?.(node, uiGroup, userData)
            ?? this.resolveCtrlComponent(node, config?.component);

        node.setParent((uiGroup.groupHelper as { root?: Node }).root ?? null);
        return ctrl;
    }

    /**
     * Release a UI controller instance.
     * @param uiCtrlAsset UI asset object.
     * @param uiCtrlInstance UI instance object.
     */
    releaseUICtrl(uiCtrlAsset: Object, uiCtrlInstance: Object): void {
        void uiCtrlAsset;
        const node = uiCtrlInstance as Node | null;
        if (!node) {
            return;
        }

        node.destroy();
    }

    /**
     * Resolve a show config by UI id.
     * @param UIID UI identifier.
     * @returns UI show config.
     */
    getUICtrlShowConfig(UIID: number): ui.UIShowConfig {
        const config = this._registry[UIID];
        if (!config) {
            throw new FlFrameworkException(`Missing Cocos UI config mapping for UIID ${UIID}.`);
        }

        return {
            bundleName: config.bundleName,
            prefabPath: config.prefabPath
        };
    }

    /**
     * Resolve a registry item from the creation context.
     * @param context Controller creation context.
     * @returns Matched UI config or `null`.
     */
    private resolveConfig(context?: ui.IUICtrlCreateContext): UIShowConfigRegistry[number] | null {
        if (!context) {
            return null;
        }

        return this._registry[context.UIID] ?? null;
    }

    /**
     * Resolve or attach a controller component.
     * @param node UI node.
     * @param componentType Explicit component type.
     * @returns UI controller instance.
     */
    private resolveCtrlComponent(node: Node, componentType?: typeof CocosUICtrl): ui.IUICtrl {
        if (componentType) {
            return node.getComponent(componentType) ?? node.addComponent(componentType);
        }

        return node.getComponent(CocosUICtrl) ?? node.addComponent(CocosUICtrl);
    }
}
