import { Constructor } from "../data-struct/type";
import { FlFrameworkException } from "../framework/core/fl-framework-exception";
import { IVariable } from "./i-variable";

/*
 * @Author: Feeling
 * @Date: 2025-03-16 15:03:48
 * @LastEditTime: 2025-03-23 12:46:41
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\variable\generic-variable.ts
 * @Description: 
 */
export abstract class Variable<T extends Object = Object> extends IVariable {

    private _value: T;

    constructor() {
        super();
        this._value = null;
    }

    get type() {
        if (!this._value) {
            throw new FlFrameworkException("Value is invalid.");
        }
        return <Constructor<T>>this._value.constructor;
    }

    set value(value: T) {
        this._value = value;
    }
    get value(): T {
        return this._value;
    }

    getValue(): T {
        return this._value;
    }

    setValue(value: Object): void {
        this._value = <T>value;
    }

    clear(): void {
        this._value = null;
    }

    override toString(): string {
        if (!this._value) {
            throw new FlFrameworkException("Value is invalid.");
        }
        return this._value.toString();
    }
}
