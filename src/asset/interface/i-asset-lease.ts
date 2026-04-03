/**
 * 资源持有句柄接口。
 * 表示某个 scope 对某份资源的一次显式持有关系。
 */
export interface IAssetLease<T extends Object = Object> {
    /**
     * 当前持有关系对应的资源记录 key。
     */
    readonly assetKey: string;

    /**
     * 当前持有的资源对象。
     */
    readonly asset: T;

    /**
     * 当前持有关系所属的作用域编号。
     */
    readonly scopeId: string;

    /**
     * 当前持有关系是否已经释放。
     */
    readonly isReleased: boolean;

    /**
     * 释放当前持有关系。
     * @returns 本次调用是否成功释放。
     */
    release(): boolean;
}
