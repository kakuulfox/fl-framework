import { Constructor } from "../data-struct/type";
import { FlFrameworkException } from "../framework/core/fl-framework-exception";
import { IVariable } from "./i-variable";

export abstract class Variable<T extends Object = Object> extends IVariable {
    private _value: T;

    constructor() {
        super();
        this._value = null!;
    }

    get type(): Constructor<T> {
        if (this._value === null || this._value === undefined) {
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
        this._value = null!;
    }

    override toString(): string {
        if (this._value === null || this._value === undefined) {
            throw new FlFrameworkException("Value is invalid.");
        }
        return this._value.toString();
    }
}
