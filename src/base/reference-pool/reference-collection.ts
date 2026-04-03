/*
 * @Author: Feeling
 * @Date: 2025-03-13 23:28:25
 * @LastEditTime: 2025-07-23 17:22:27
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\reference-pool\reference-collection.ts
 * @Description: 
 */

import { Queue } from "../../util/queue";
import { Constructor } from "../data-struct/type";
import { FlFrameworkException } from "../framework/core/fl-framework-exception";
import { IReference } from "./i-reference";
import { ReferencePool } from "./reference-pool";

// ReferenceCollection 类
export class ReferenceCollection<T extends Constructor<IReference>> {
    private _referenceQueue: Queue<IReference>;
    private _referenceType: T;
    private _usingReferenceCount: number;
    private _acquireReferenceCount: number;
    private _releaseReferenceCount: number;
    private _addReferenceCount: number;
    private _removeReferenceCount: number;

    constructor(referenceType: T) {
        this._referenceQueue = new Queue<IReference>();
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
            let reference = <InstanceType<T>>this._referenceQueue.dequeue();
            reference.reuse?.();
            return reference;
        }
        this._addReferenceCount++;
        return new type() as InstanceType<T>;
    }

    release(reference: IReference, enableStrictCheck?: boolean): void {
        let releaseError: unknown = null;
        if (reference) {
            try {
                reference.clear();
            } catch (error) {
                releaseError = error;
            }
        }
        if (this._referenceQueue) {
            if (this._referenceQueue.contains(reference)) {
                if (enableStrictCheck) {
                    throw new FlFrameworkException("The reference has been repeat released.");
                }
                return;
            }
            this._referenceQueue.enqueue(reference);
        }

        this._releaseReferenceCount++;
        this._usingReferenceCount--;

        if (releaseError != null) {
            throw releaseError;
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
        while (count--) {
            this._referenceQueue.enqueue(new type() as InstanceType<T>);
        }
    }

    remove(count: number): void {
        if (count > this._referenceQueue.size) {
            count = this._referenceQueue.size;
        }
        this._removeReferenceCount += count;
        while (count--) {
            if (this._referenceQueue.size > 0) {
                this._referenceQueue.dequeue();
            }
        }
    }

    removeAll(): void {
        this._removeReferenceCount += this._referenceQueue.size;
        this._referenceQueue.clear();
    }
}

