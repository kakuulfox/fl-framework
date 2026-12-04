/**
 * 唯一类型标识基类（替代 C# `Type` 哈希标识）。
 */
export abstract class Identifiable {
    private static _typeSymbolsCache: WeakMap<Function, symbol> | null = null;

    private static get _typeSymbols(): WeakMap<Function, symbol> {
        return (Identifiable._typeSymbolsCache ??= new WeakMap<Function, symbol>());
    }

    /** 获取当前构造函数对应的唯一类型 `symbol`。 */
    static get typeId(): symbol {
        const map = Identifiable._typeSymbols;
        let sym = map.get(this);
        if (!sym) {
            sym = Symbol(this.name);
            map.set(this, sym);
        }
        return sym;
    }

    /** 实例访问所属类的唯一类型 `symbol`。 */
    get typeId(): symbol {
        return (this.constructor as typeof Identifiable).typeId;
    }
}
