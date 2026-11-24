import { Queue } from "../../util/queue";
import { Constructor } from "../data-struct/type";
import { FlFrameworkException } from "../framework/core/fl-framework-exception";
import { IReference } from "./i-reference";

export class ReferenceCollection<T extends Constructor<IReference>> {
    private readonly _referenceQueue: Queue<IReference>;
    private readonly _pooledSet: Set<IReference>;
    private readonly _referenceType: T;
    private _usingReferenceCount: number;
    private _acquireReferenceCount: number;
    private _releaseReferenceCount: number;
    private _addReferenceCount: number;
    private _removeReferenceCount: number;

    constructor(referenceType: T) {
        this._referenceQueue = new Queue<IReference>();
        this._pooledSet = new Set<IReference>();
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
        return this._referenceQueue.size;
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
        if (this._referenceQueue.size > 0) {
            const reference = this._referenceQueue.dequeue() as InstanceType<T>;
            this._pooledSet.delete(reference);
            reference.reuse?.();
            return reference;
        }
        this._addReferenceCount++;
        return new type() as InstanceType<T>;
    }

    release(reference: IReference, enableStrictCheck?: boolean): void {
        if (this._pooledSet.has(reference)) {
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

        if (this._referenceQueue && reference) {
            this._referenceQueue.enqueue(reference);
            this._pooledSet.add(reference);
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
            this._referenceQueue.enqueue(instance);
            this._pooledSet.add(instance);
        }
    }

    remove(count: number): void {
        if (count > this._referenceQueue.size) {
            count = this._referenceQueue.size;
        }
        this._removeReferenceCount += count;
        while (count-- > 0) {
            if (this._referenceQueue.size > 0) {
                const removed = this._referenceQueue.dequeue();
                if (removed) {
                    this._pooledSet.delete(removed);
                }
            }
        }
    }

    removeAll(): void {
        this._removeReferenceCount += this._referenceQueue.size;
        this._referenceQueue.clear();
        this._pooledSet.clear();
    }
}
