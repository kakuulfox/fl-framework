/**
 * 资源作用域接口。
 * 一个 scope 可以统一持有一组资源，并在 dispose 时一次性释放这些持有关系。
 */
export interface IAssetScope {
    /**
     * 当前作用域唯一编号。
     */
    readonly id: string;

    /**
     * 当前作用域名称。
     */
    readonly name: string;

    /**
     * 当前作用域是否已经释放。
     */
    readonly isDisposed: boolean;

    /**
     * 释放当前作用域持有的全部资源。
     * @returns 本次调用是否成功执行释放。
     */
    dispose(): boolean;
}
