import { instantiate, js, Node, Prefab } from "cc";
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
        /**
         * 可选控制器组件类型，或已注册的 ccclass 名称。
         */
        component?: typeof CocosUICtrl | string;

        /**
         * 可选自定义控制器创建工厂。
         */
        ctrlFactory?: (node: Node, uiGroup: ui.IUIGroup, userData: Object, context?: ui.IUICtrlCreateContext) => ui.IUICtrl;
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
        const ctrl = config?.ctrlFactory?.(node, uiGroup, userData, context)
            ?? this.resolveCtrlComponent(node, this.resolveConfiguredComponentType(config?.component));

        node.setParent((uiGroup.groupHelper as { root?: Node }).root ?? null);
        if (ctrl instanceof CocosUICtrl) {
            ctrl.setCreateContext(context);
        }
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
            defaultPauseCoveredUIForm: config.defaultPauseCoveredUIForm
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
     * Resolve a configured component declaration into a component constructor.
     * @param component 组件构造器或 ccclass 名称。
     * @returns 可用于 `getComponent/addComponent` 的控制器类型。
     */
    private resolveConfiguredComponentType(component?: typeof CocosUICtrl | string): typeof CocosUICtrl | undefined {
        if (!component) {
            return undefined;
        }

        if (typeof component !== "string") {
            return component;
        }

        const resolvedType = js.getClassByName(component) as typeof CocosUICtrl | undefined;
        if (!resolvedType) {
            throw new FlFrameworkException(`Missing Cocos UI controller class "${component}". Ensure the script is loaded and decorated with @ccclass.`);
        }

        if (resolvedType !== CocosUICtrl && !(resolvedType.prototype instanceof CocosUICtrl)) {
            throw new FlFrameworkException(`Cocos UI controller class "${component}" must extend CocosUICtrl.`);
        }

        return resolvedType;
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
