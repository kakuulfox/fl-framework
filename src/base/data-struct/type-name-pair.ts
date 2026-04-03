import { Constructor } from "./type";
import { IEquatable } from "./i-equatable";
import { FlFrameworkException } from "../framework/core/fl-framework-exception";

/*
 * @Author: Feeling
 * @Date: 2025-03-16 17:18:57
 * @LastEditTime: 2025-03-16 17:49:30
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\data-struct\type-name-pair.ts
 * @Description: 
 */
export class TypeNamePair implements IEquatable<TypeNamePair> {
    
    /**
     * 类型名称。
     */
    private readonly _name: string;
    /**
     * 类型。
     */
    private readonly _type: Constructor<unknown>;

    constructor(type: Constructor<unknown>, name?: string) {
        if (!type || !type.constructor) {
            throw new FlFrameworkException("type is null");
        }
        this._type = type;
        this._name = name || "";
    }

    get name(): string {
        return this._name;
    }

    get type(): Constructor<unknown> {
        return this._type;
    }
    equals(other: TypeNamePair): boolean;
    equals(other: Object): boolean;
    equals(other: any): boolean {
        return other instanceof TypeNamePair && other.type === this._type && other.name === this._name;
    }

    toString(): string {
        if(!this._type){
            throw new FlFrameworkException("Type is invalid.");
        }
        const typeName = this._type.name;
        return this._name?`${typeName}.${this._name}`:typeName;
    }

    // getHashCode(): number {
    //     // return this._name.hashCode;
    // }
}
