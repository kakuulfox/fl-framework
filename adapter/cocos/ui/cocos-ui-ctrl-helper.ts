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
         * 控制器组件类型，或已注册的 ccclass 名称。
         */
        component: typeof CocosUICtrl | string;

        /**
         * 可选自定义控制器创建工厂。
         */
        ctrlFactory?: (node: Node, uiGroup: ui.IUIGroup, userData: Object, context?: ui.IUICtrlCreateContext) => ui.IUICtrl;
    };
}

/**
 * Cocos UI 控制器辅助器。
 */
export class CocosUICtrlHelper implements ui.IUICtrlHelper {
    /**
     * @param _registry UI 配置注册表。
     */
    constructor(private readonly _registry: UIShowConfigRegistry) {
    }

    /**
     * 实例化 UI 预制体。
     * @param uiCtrlAssetName UI 预制体资源。
     * @returns 实例化后的节点。
     */
    instantiateUICtrl(uiCtrlAssetName: Object): Object {
        return instantiate(uiCtrlAssetName as Prefab);
    }

    /**
     * 创建 UI 控制器实例。
     * @param uiCtrlInstance UI 实例对象。
     * @param uiGroup UI 分组。
     * @param userData 用户数据。
     * @param context 创建上下文。
     * @returns 创建后的 UI 控制器。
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
     * 释放 UI 控制器实例。
     * @param uiCtrlAsset UI 资源对象。
     * @param uiCtrlInstance UI 实例对象。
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
     * 根据 UI 编号解析显示配置。
     * @param UIID UI 编号。
     * @returns UI 显示配置。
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
            navigationPolicy: config.navigationPolicy ? { ...config.navigationPolicy } : undefined,
            pauseCovered: config.pauseCovered
        };
    }

    /**
     * 从创建上下文解析注册项。
     * @param context 控制器创建上下文。
     * @returns 匹配的 UI 配置；未命中时返回 `null`。
     */
    private resolveConfig(context?: ui.IUICtrlCreateContext): UIShowConfigRegistry[number] | null {
        if (!context) {
            return null;
        }

        return this._registry[context.sourceUIID ?? context.UIID] ?? null;
    }

    /**
     * 将配置中的组件声明解析为组件构造器。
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
     * 解析或挂载控制器组件。
     * @param node UI 节点。
     * @param componentType 显式组件类型。
     * @returns UI 控制器实例。
     */
    private resolveCtrlComponent(node: Node, componentType?: typeof CocosUICtrl): ui.IUICtrl {
        if (componentType) {
            return node.getComponent(componentType) ?? node.addComponent(componentType);
        }

        return node.getComponent(CocosUICtrl) ?? node.addComponent(CocosUICtrl);
    }
}
