/*
 * @Author: Feeling
 * @Date: 2025-03-19 17:58:33
 * @LastEditTime: 2025-03-19 18:01:10
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\data-struct\identifiable .ts
 * @Description: 唯一type类型标识，替代c# Type.getHash
 */
// 基类定义
export abstract class Identifiable {
    // 静态符号存储
    private static readonly _typeSymbols = new WeakMap<Function, symbol>()

    // 获取类标识符（类方法）
    static get typeId(): symbol {
        if (!this._typeSymbols.has(this)) {
            this._typeSymbols.set(this, Symbol(this.name))
        }
        return this._typeSymbols.get(this)!
    }

    // 实例访问类标识符
    get typeId(): symbol {
        return (this.constructor as typeof Identifiable).typeId;
    }
}

