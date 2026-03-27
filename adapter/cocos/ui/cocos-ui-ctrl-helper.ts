import { instantiate, Node, Prefab } from "cc";
import { ui } from "../../../src/fl-framework-core";
import { CocosUICtrl } from "./cocos-ui-ctrl";

/**
 * UI 显示配置注册表。
 */
export interface UIShowConfigRegistry {
    /**
     * UI 编号。
     */
    [uiid: number]: ui.UIShowConfig & {
        /** UI 控制器组件类型。 */
        component?: typeof CocosUICtrl;

        /** 自定义控制器工厂。 */
        ctrlFactory?: (node: Node, uiGroup: ui.IUIGroup, userData: Object) => ui.IUICtrl;
    };
}

/**
 * Cocos UI 控制器辅助器。
 * 负责实例化 prefab、创建控制器并返回给框架。
 */
export class CocosUICtrlHelper implements ui.IUICtrlHelper {
    /**
     * @param _registry UI 配置注册表。
     */
    constructor(private readonly _registry: UIShowConfigRegistry) {
    }

    /**
     * 实例化 UI 资源。
     * @param uiCtrlAssetName UI 资源对象。
     * @returns 实例化后的节点对象。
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
     * @returns UI 控制器实例。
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
     * 获取 UI 显示配置。
     * @param UIID UI 编号。
     * @returns UI 显示配置。
     */
    getUICtrlShowConfig(UIID: number): ui.UIShowConfig {
        const config = this._registry[UIID];
        if (!config) {
            throw new Error(`Missing UI show config for UIID ${UIID}.`);
        }

        return {
            bundleName: config.bundleName,
            prefabPath: config.prefabPath
        };
    }

    /**
     * 根据创建上下文解析注册配置。
     * @param context 控制器创建上下文。
     * @returns 命中的 UI 配置。
     */
    private resolveConfig(context?: ui.IUICtrlCreateContext): UIShowConfigRegistry[number] | null {
        if (!context) {
            return null;
        }

        return this._registry[context.UIID] ?? null;
    }

    /**
     * 解析或挂载控制器组件。
     * @param node UI 节点。
     * @param componentType 指定的组件类型。
     * @returns UI 控制器实例。
     */
    private resolveCtrlComponent(node: Node, componentType?: typeof CocosUICtrl): ui.IUICtrl {
        if (componentType) {
            return node.getComponent(componentType) ?? node.addComponent(componentType);
        }

        return node.getComponent(CocosUICtrl) ?? node.addComponent(CocosUICtrl);
    }
}
