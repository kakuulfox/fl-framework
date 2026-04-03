/**
 * 资源作用域调试信息接口。
 */
export interface IAssetScopeInfo {
    /**
     * 作用域唯一编号。
     */
    readonly id: string;

    /**
     * 作用域名称。
     */
    readonly name: string;

    /**
     * 作用域是否已释放。
     */
    readonly isDisposed: boolean;

    /**
     * 当前由该作用域持有的资源记录 key 列表。
     */
    readonly assetKeys: string[];
}
