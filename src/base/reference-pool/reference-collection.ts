import { Constructor } from "../data-struct/type";
import { FlFrameworkException } from "../framework/core/fl-framework-exception";
import { IReference } from "./i-reference";

const POOLED_MARK = Symbol("fl.reference.pooled");

type MarkableReference = IReference & {
    [POOLED_MARK]?: boolean;
};

function markReferencePooledState(reference: IReference, isPooled: boolean, fallbackSet: Set<IReference> | null): Set<IReference> | null {
    const markable = reference as MarkableReference;
    if (POOLED_MARK in markable) {
        markable[POOLED_MARK] = isPooled;
        return fallbackSet;
    }
    if (Object.isExtensible(reference)) {
        Object.defineProperty(reference, POOLED_MARK, {
            value: isPooled,
            writable: true,
            enumerable: false,
            configurable: true
        });
        return fallbackSet;
    }
    if (isPooled) {
        const set = fallbackSet ?? new Set<IReference>();
        set.add(reference);
        return set;
    }
    fallbackSet?.delete(reference);
    return fallbackSet;
}

function isReferencePooled(reference: IReference, fallbackSet: Set<IReference> | null): boolean {
    if (!reference) {
        return false;
    }
    const markable = reference as MarkableReference;
    if (markable[POOLED_MARK] === true) {
        return true;
    }
    return fallbackSet !== null && fallbackSet.has(reference);
}

export class ReferenceCollection<T extends Constructor<IReference>> {
    private readonly _freeStack: IReference[];
    private _nonExtensiblePooledSet: Set<IReference> | null;
    private readonly _referenceType: T;
    private _usingReferenceCount: number;
    private _acquireReferenceCount: number;
    private _releaseReferenceCount: number;
    private _addReferenceCount: number;
    private _removeReferenceCount: number;

    constructor(referenceType: T) {
        this._freeStack = [];
        this._nonExtensiblePooledSet = null;
        this._referenceType = referenceType;
        this._usingReferenceCount = 0;
        this._acquireReferenceCount = 0;
        this._releaseReferenceCount = 0;
        this._addReferenceCount = 0;
        this._removeReferenceCount = 0;
    }

    get usingReferenceCount(): number {
        return this._usingReferenceCount;
    }

    get acquireReferenceCount(): number {
        return this._acquireReferenceCount;
    }

    get releaseReferenceCount(): number {
        return this._releaseReferenceCount;
    }

    get addReferenceCount(): number {
        return this._addReferenceCount;
    }

    get removeReferenceCount(): number {
        return this._removeReferenceCount;
    }

    get size(): number {
        return this._freeStack.length;
    }

    get referenceType(): T {
        return this._referenceType;
    }

    acquire(type?: T): InstanceType<T> {
        if (type && type != this._referenceType) {
            throw new FlFrameworkException("Invalid reference type.");
        } else if (!type && !this._referenceType) {
            throw new FlFrameworkException("Reference type is invalid.");
        }
        if (!type) {
            type = this._referenceType;
        }
        this._usingReferenceCount++;
        this._acquireReferenceCount++;
        if (this._freeStack.length > 0) {
            const reference = this._freeStack.pop() as InstanceType<T>;
            this._nonExtensiblePooledSet = markReferencePooledState(reference, false, this._nonExtensiblePooledSet);
            reference.reuse?.();
            return reference;
        }
        this._addReferenceCount++;
        const created = new type() as InstanceType<T>;
        this._nonExtensiblePooledSet = markReferencePooledState(created, false, this._nonExtensiblePooledSet);
        return created;
    }

    release(reference: IReference, enableStrictCheck?: boolean): void {
        if (isReferencePooled(reference, this._nonExtensiblePooledSet)) {
            if (enableStrictCheck) {
                throw new FlFrameworkException("The reference has been repeat released.");
            }
            return;
        }

        let releaseError: unknown = null;
        if (reference) {
            try {
                reference.clear();
            } catch (error) {
                releaseError = error;
            }
        }

        this._releaseReferenceCount++;
        this._usingReferenceCount--;

        if (releaseError != null) {
            throw releaseError;
        }

        if (reference) {
            this._freeStack.push(reference);
            this._nonExtensiblePooledSet = markReferencePooledState(reference, true, this._nonExtensiblePooledSet);
        }
    }

    add(count: number, type?: T): void {
        if (type && type != this._referenceType) {
            throw new FlFrameworkException("Invalid reference type.");
        } else if (!type && !this._referenceType) {
            throw new FlFrameworkException("Reference type is invalid.");
        }

        if (!type) {
            type = this._referenceType;
        }
        this._addReferenceCount += count;
        while (count-- > 0) {
            const instance = new type() as InstanceType<T>;
            this._freeStack.push(instance);
            this._nonExtensiblePooledSet = markReferencePooledState(instance, true, this._nonExtensiblePooledSet);
        }
    }

    remove(count: number): void {
        if (count > this._freeStack.length) {
            count = this._freeStack.length;
        }
        this._removeReferenceCount += count;
        while (count-- > 0) {
            const removed = this._freeStack.pop();
            if (removed) {
                this._nonExtensiblePooledSet = markReferencePooledState(removed, false, this._nonExtensiblePooledSet);
            }
        }
    }

    removeAll(): void {
        const len = this._freeStack.length;
        this._removeReferenceCount += len;
        for (let i = 0; i < len; i++) {
            const item = this._freeStack[i];
            if (item) {
                this._nonExtensiblePooledSet = markReferencePooledState(item, false, this._nonExtensiblePooledSet);
            }
        }
        this._freeStack.length = 0;
        this._nonExtensiblePooledSet?.clear();
    }
}
