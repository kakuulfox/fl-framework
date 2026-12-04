import { Constructor } from "../data-struct/type";

export class FLSingleton<T> {
    private static _instance: any = undefined;
    private static _instanceMapCache: Map<Constructor<any>, any> | null = null;

    private static get _instanceMap(): Map<Constructor<any>, any> {
        return (this._instanceMapCache ??= new Map());
    }

    public static Instance<T>(c: Constructor<T>, ...data: any[]): T {
        let instance = this._instanceMap.get(c) as T | undefined;
        if (instance === undefined) {
            instance = new c(...data);
            this._instanceMap.set(c, instance);
        }

        this._instance = instance;
        return instance;
    }

    public static getInstance<T>(c?: Constructor<T>): T {
        if (c) {
            return this._instanceMap.get(c);
        }
        return this._instance;
    }

    /**
     * 清空全部已缓存的单例实例（在框架 `shutdown()` 时自动调用以保证状态隔离）。
     */
    public static clearAll(): void {
        this._instanceMapCache?.clear();
        this._instance = undefined;
    }
}
