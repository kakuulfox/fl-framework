import { _decorator, Component } from "cc";
import { asset } from "../../../src/fl-framework-core";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { CocosAssetHelper, CocosNodeAssetBindingOptions, CocosRenderAssetBindingOptions } from "./cocos-asset-helper";

const { ccclass } = _decorator;

/**
 * Cocos 节点资源作用域组件。
 * 用于兼容旧项目里的节点 keeper 模式，将节点资源绑定统一迁移到框架 ownership 体系。
 */
@ccclass("CocosAssetScopeComponent")
export class CocosAssetScopeComponent extends Component {
    private static _defaultAssetHelper: CocosAssetHelper | null = null;
    private _assetHelper: CocosAssetHelper | null = null;

    /**
     * 设置默认资源辅助器。
     * 一般由 `bootstrapCocosFramework()` 自动注入。
     * @param assetHelper 默认 Cocos 资源辅助器。
     */
    public static setDefaultAssetHelper(assetHelper: CocosAssetHelper | null): void {
        this._defaultAssetHelper = assetHelper;
    }

    /**
     * 获取当前默认资源辅助器。
     * @returns 默认 Cocos 资源辅助器。
     */
    public static get defaultAssetHelper(): CocosAssetHelper | null {
        return this._defaultAssetHelper;
    }

    /**
     * 设置当前组件使用的资源辅助器。
     * @param assetHelper 当前节点使用的 Cocos 资源辅助器。
     */
    public setAssetHelper(assetHelper: CocosAssetHelper | null): void {
        this._assetHelper = assetHelper;
    }

    /**
     * 获取当前节点绑定的资源作用域。
     * 若尚未创建则自动创建。
     */
    public get assetScope(): asset.IAssetScope | null {
        return this.resolveAssetHelper().bindNodeAssetScope(this.node, true);
    }

    /**
     * 缓存一个已加载资源到当前节点作用域。
     * 兼容旧项目 `cacheAsset` 的使用习惯。
     * @param assetOrKey 已加载资源对象或资源记录 key。
     * @param slot 资源槽位名，默认 `default`。
     * @returns 资源持有句柄；未找到资源时返回 `null`。
     */
    public cacheAsset<T extends Object = Object>(assetOrKey: T | string | null, slot = "default"): asset.IAssetLease<T> | null {
        return this.assignAsset(assetOrKey, { slot });
    }

    /**
     * 将已加载资源绑定到当前节点作用域。
     * @param assetOrKey 已加载资源对象或资源记录 key；传 `null` 表示清空该槽位。
     * @param options 绑定参数。
     * @returns 资源持有句柄；清空或未找到资源时返回 `null`。
     */
    public assignAsset<T extends Object = Object>(assetOrKey: T | string | null, options?: CocosNodeAssetBindingOptions): asset.IAssetLease<T> | null {
        return this.resolveAssetHelper().assignAssetToNode(assetOrKey, this.node, options);
    }

    /**
     * 将资源绑定到当前节点的渲染对象。
     * 默认目标为当前节点上的 `Sprite.spriteFrame`。
     * @param assetOrKey 已加载资源对象或资源记录 key；传 `null` 表示清空渲染资源。
     * @param options 渲染绑定参数。
     * @returns 资源持有句柄；清空或未找到资源时返回 `null`。
     */
    public assignRenderAsset<T extends Object = Object>(assetOrKey: T | string | null, options?: CocosRenderAssetBindingOptions): asset.IAssetLease<T> | null {
        return this.resolveAssetHelper().assignRenderAsset(assetOrKey, this.node, options);
    }

    /**
     * 手动释放当前节点的资源作用域。
     * @returns 本次是否存在可释放的节点资源绑定。
     */
    public disposeScope(): boolean {
        return this.resolveAssetHelper().disposeNodeAssetScope(this.node);
    }

    /**
     * 节点销毁时自动释放节点资源作用域。
     */
    protected override onDestroy(): void {
        const assetHelper = this._assetHelper ?? CocosAssetScopeComponent._defaultAssetHelper;
        assetHelper?.disposeNodeAssetScope(this.node);
    }

    private resolveAssetHelper(): CocosAssetHelper {
        const assetHelper = this._assetHelper ?? CocosAssetScopeComponent._defaultAssetHelper;
        if (!assetHelper) {
            throw new FlFrameworkException("CocosAssetScopeComponent asset helper is invalid.");
        }

        return assetHelper;
    }
}
