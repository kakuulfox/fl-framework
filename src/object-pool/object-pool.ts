import { Constructor } from "../base/data-struct/type";
import { TypeNamePair } from "../base/data-struct/type-name-pair";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkMultiMap } from "../base/framework/core/fl-framework-multi-map";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { LinkedListNode } from "../util/linked-list";
import { FLObject } from "./fl-object";
import { FLObjectBase } from "./fl-object-base";
import { IObjectPool } from "./i-object-pool";
import { FLObjectInfo } from "./fl-object-info";
import { ObjectPoolBase } from "./object-pool-base";
import { ReleaseObjectFilterCallback } from "./release-objectFilter-callback";

/*
 * @Author: Feeling
 * @Date: 2025-03-21 15:10:46
 * @LastEditTime: 2025-03-21 16:59:37
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\object-pool.ts
 * @Description: 
 */
export class ObjectPool<T extends FLObjectBase> extends ObjectPoolBase implements IObjectPool<T> {
    private readonly _objectType: Constructor<T>;
    private readonly _objectNameMap: FLFrameworkMultiMap<string, FLObject<T>>;
    private readonly _idleObjectsByName: Map<string, FLObject<T>[]>;
    private readonly _objectMap: Map<Object, FLObject<T>>;
    private readonly _defaultReleaseObjectFilterCallback: ReleaseObjectFilterCallback<T>;
    private readonly _cacheCanReleaseObjects: T[];
    private readonly _cacheToReleaseObjects: T[];
    private readonly _allowMultiSpawn: boolean;
    private _autoReleaseInterval: number;
    private _capacity: number;
    private _expiredTime: number;
    private _priority: number;
    private _autoReleaseTime: number;

    /**
     * 创建对象池。
     * @param name 对象池名称。
     * @param allowMultiSpawn 对象是否允许多次获取。
     * @param autoReleaseInterval 自动释放间隔时间。
     * @param capacity 对象池容量。
     * @param expireTime 对象过期时间。
     * @param priority 对象优先级。
    */
    constructor(objectType: Constructor<T>, name: string, allowMultiSpawn: boolean, autoReleaseInterval: number, capacity: number, expireTime: number, priority: number) {
        super(name);
        this._objectType = objectType;
        this._objectNameMap = new FLFrameworkMultiMap<string, FLObject<T>>();
        this._idleObjectsByName = new Map<string, FLObject<T>[]>();
        this._objectMap = new Map<T, FLObject<T>>();
        this._defaultReleaseObjectFilterCallback = this.defaultReleaseObjectFilterCallback;
        this._cacheCanReleaseObjects = [];
        this._cacheToReleaseObjects = [];
        this._allowMultiSpawn = allowMultiSpawn;
        this._autoReleaseInterval = autoReleaseInterval;
        this._capacity = capacity;
        this._expiredTime = expireTime;
        this._priority = priority;
        this._autoReleaseTime = 0;

    }

    /**
     * 对象类型。
    */
    public override get objectType(): Constructor<T> {
        return this._objectType;
    }

    /**
     * 获取对象池中对象的数量。
    */
    public override get count(): number {
        return this._objectMap.size;
    }

    /**
     * 可释放对象数量。
    */
    public override get canReleaseCount(): number {
        this.getCanReleaseObjects(this._cacheCanReleaseObjects);
        return this._cacheCanReleaseObjects.length;
    }

    /**
     * 对象是否允许多次获取。
    */
    public override get allowMultiSpawn(): boolean {
        return this._allowMultiSpawn;
    }

    /**
     * 获取或设置对象池自动释放可释放对象的间隔秒数。
    */
    public override get autoReleaseInterval(): number {
        return this._autoReleaseInterval;
    }

    public override set autoReleaseInterval(value: number) {
        this._autoReleaseInterval = value;
        this._autoReleaseTime = value;
    }

    /**
     * 获取或设置对象池的容量。
    */
    public override get capacity(): number {
        return this._capacity;
    }

    public override set capacity(value: number) {
        if (value < 0) {
            throw new FlFrameworkException("Object pool capacity must be greater than or equal to 0.");
        }
        if (this._capacity === value) {
            return;
        }
        this._capacity = value;
        this.release();
    }

    /**
     * 获取或设置对象池对象过期秒数。
    */
    public override get expiredTime(): number {
        return this._expiredTime;
    }

    public override set expiredTime(value: number) {
        if (value < 0) {
            throw new FlFrameworkException("Object pool expired time must be greater than or equal to 0.");
        }
        if (this._expiredTime === value) {
            return;
        }
        this._expiredTime = value;
        this.release();
    }

    /**
     * 获取或设置对象池的优先级。
    */
    public override get priority(): number {
        return this._priority;
    }

    public override set priority(value: number) {
        this._priority = value;
    }

    /**
     * 注册对象。
     * @param object 对象。
     * @param spawned 对象是否已被获取。
    */
    register(object: T, spawned: boolean): void {
        if (!object) {
            throw new FlFrameworkException("Object is invalid.");
        }
        if (this.getObject(object)) {
            throw new FlFrameworkException(`Object ${object.name} is already registered in object pool ${this.fullName}.`);
        }

        const internalObject = FLObject.create(object, spawned);
        const normalizedName = object.name || "";
        internalObject._listNode = this._objectNameMap.add(normalizedName, internalObject);
        this._objectMap.set(object.target, internalObject);
        if (!this._allowMultiSpawn && !spawned) {
            this.pushIdleObject(normalizedName, internalObject);
        }
        if (this.count > this._capacity) {
            this.release();
        }
    }

    /**
     * 检查对象。
     * @param name 对象名称。
     * @returns 要检查的对象是否存在。
    */
    canSpawn(name?: string): boolean {
        const normalizedName = name || "";
        if (this._allowMultiSpawn) {
            return this._objectNameMap.contains(normalizedName);
        }
        const idleList = this._idleObjectsByName.get(normalizedName);
        return idleList !== undefined && idleList.length > 0;
    }

    /**
     * 获取对象。
     * @param name 对象名称。
     * @returns 对象。
    */
    spawn(name?: string): T | null {
        const normalizedName = name || "";
        if (this._allowMultiSpawn) {
            const objRange = this._objectNameMap.get(normalizedName);
            return objRange ? objRange.first.value.spawn() : null;
        }
        const idleList = this._idleObjectsByName.get(normalizedName);
        if (!idleList || idleList.length === 0) {
            return null;
        }
        const internalObject = idleList.pop()!;
        internalObject._idleSlotIndex = -1;
        return internalObject.spawn();
    }

    /**
     * 释放对象。
     * @param target 对象。
    */
    unspawn(target: Object | T): void {
        if (!target) {
            throw new FlFrameworkException("Object is invalid.");
        }
        if (target instanceof FLObjectBase) {
            target = target.target;
        }
        const internalObject = this.getObject(target);
        if (internalObject) {
            internalObject.unspawn();
            if (!this._allowMultiSpawn && !internalObject.isInUse && internalObject._idleSlotIndex < 0) {
                this.pushIdleObject(internalObject.name || "", internalObject);
            }
            if (this.count > this._capacity && internalObject.spawnCount <= 0) {
                this.release();
            }
        } else {
            throw new FlFrameworkException(`Can not find target in object pool ${new TypeNamePair(<Constructor>target.constructor, this.name)}, target type is ${target.constructor.toString()}, target value is ${target.toString()}.`);
        }
    }

    /**
     * 设置对象锁定。
     * @param target 对象。
     * @param locked 是否锁定。
    */
    setLocked(target: T | Object, locked: boolean): void {
        if (!target) {
            throw new FlFrameworkException("Object is invalid.");
        }
        const internalObject = this.getObject(target);
        if (internalObject) {
            internalObject.locked = locked;
        } else {
            throw new FlFrameworkException(`Can not find target in object pool ${new TypeNamePair(<Constructor>target.constructor, this.name)}, target type is '{1}', target value is '{2}'.`);
        }
    }

    /**
     * 设置对象优先级。
     * @param target 对象。
     * @param priority 优先级。
    */
    setPriority(target: T | Object, priority: number): void {
        if (!target) {
            throw new FlFrameworkException("Object is invalid.");
        }
        const internalObject = this.getObject(target);
        if (internalObject) {
            internalObject.priority = priority;
        } else {
            throw new FlFrameworkException(`Can not find target in object pool ${new TypeNamePair(<Constructor>target.constructor, this.name)}, target type is '{1}', target value is '{2}'.`);
        }
    }

    /**
     * 释放对象。
     * @param target 对象。
     * @returns 是否释放成功。
    */
    releaseObject(target: T | Object): boolean {
        if (!target) {
            throw new FlFrameworkException("Object is invalid.");
        }
        const internalObject = this.getObject(target);
        if (!internalObject) {
            return false;
        }
        if (internalObject.isInUse || internalObject.locked || !internalObject.customCanReleaseFlag) {
            return false;
        }
        const normalizedName = internalObject.name || "";
        if (!this._allowMultiSpawn && internalObject._idleSlotIndex >= 0) {
            this.removeIdleObject(normalizedName, internalObject);
        }
        if (internalObject._listNode) {
            this._objectNameMap.removeNode(normalizedName, internalObject._listNode);
            internalObject._listNode = null;
        } else {
            this._objectNameMap.remove(normalizedName, internalObject);
        }
        this._objectMap.delete(<T>internalObject.peek().target);
        internalObject.release(false);
        ReferencePool.release(internalObject);
        return true;
    }

    /**
     * 释放对象。
     * @param toReleaseCount 释放对象数量。
     * @param releaseObjectFilterCallback 释放对象筛选函数。
    */
    override release(toReleaseCount?: number, releaseObjectFilterCallback?: ReleaseObjectFilterCallback<T>): void {
        if (toReleaseCount == null) {
            toReleaseCount = this.count - this._capacity;
        }
        if (!releaseObjectFilterCallback) {
            releaseObjectFilterCallback = this._defaultReleaseObjectFilterCallback;
        }
        if (toReleaseCount < 0) {
            toReleaseCount = 0;
        }
        let expiredTime = 0;
        if (this._expiredTime < Number.MAX_SAFE_INTEGER) {
            expiredTime = Date.now() - this._expiredTime * 1000;
        }
        this._autoReleaseTime = 0;
        this.getCanReleaseObjects(this._cacheCanReleaseObjects);
        let toReleaseObjects: T[] = releaseObjectFilterCallback.call(this, this._cacheCanReleaseObjects, toReleaseCount, expiredTime);
        if (!toReleaseObjects || toReleaseObjects.length <= 0) {
            return;
        }
        toReleaseObjects.forEach((object) => {
            this.releaseObject(object);
        });
    }

    /**
     * 释放所有未使用的对象。
    */
    override releaseAllUnused(): void {
        this._autoReleaseTime = 0;
        this.getCanReleaseObjects(this._cacheCanReleaseObjects);
        this._cacheCanReleaseObjects.forEach((object) => {
            this.releaseObject(object);
        });
    }

    /**
     * 获取所有对象信息。
     * @param outList 输出列表。
     * @returns 所有对象信息。
    */
    override getAllObjectInfos(outList?: FLObjectInfo[]): FLObjectInfo[] {
        const targetList = outList || [];
        targetList.length = 0;
        this._objectNameMap.forEachRange((range) => {
            for (let node: LinkedListNode<FLObject<T>> | null = range.first; node != null && node !== range.terminal; node = node.next) {
                const internalObject = node.value;
                targetList.push(new FLObjectInfo(
                    internalObject.name,
                    internalObject.locked,
                    internalObject.customCanReleaseFlag,
                    internalObject.priority,
                    internalObject.lastUseTime,
                    internalObject.spawnCount
                ));
            }
        });
        return targetList;
    }

    /**
     * 
     * @param elapseSeconds 
     * @param realElapseSeconds 
     */
    override update(elapseSeconds: number, realElapseSeconds: number): void {
        if (this._autoReleaseInterval <= 0) {
            return;
        }

        this._autoReleaseTime += realElapseSeconds;
        if (this._autoReleaseTime < this._autoReleaseInterval) {
            return;
        }
        this.release();
    }

    /**
     * 关闭对象池。
    */
    override shutdown(): void {
        for (const [_, objectInMap] of this._objectMap) {
            objectInMap.release(true);
            ReferencePool.release(objectInMap);
        }
        this._objectMap.clear();
        this._objectNameMap.clear();
        this._idleObjectsByName.clear();
        this._cacheCanReleaseObjects.length = 0;
        this._cacheToReleaseObjects.length = 0;
    }

    getObject(object: Object | T) {
        if (!object) {
            throw new FlFrameworkException("Object is invalid.");
        }
        return this._objectMap.get(this.normalizeTarget(object));
    }

    getCanReleaseObjects(results: T[]) {
        if (!results) {
            throw new FlFrameworkException("Results is invalid.");
        }
        results.length = 0;
        this._objectNameMap.forEachRange((range) => {
            for (let node: LinkedListNode<FLObject<T>> | null = range.first; node != null && node !== range.terminal; node = node.next) {
                const internalObject = node.value;
                if (internalObject.isInUse || internalObject.locked || !internalObject.customCanReleaseFlag) {
                    continue;
                }
                results.push(internalObject.peek());
            }
        });
    }

    defaultReleaseObjectFilterCallback(candidateObjects: T[], toReleaseCount: number, expiredTime: number): T[] {
        this._cacheToReleaseObjects.length = 0;
        if (expiredTime > 0) {
            let writeIndex = 0;
            for (let index = 0; index < candidateObjects.length; index++) {
                const obj = candidateObjects[index];
                if (obj.lastUseTime < expiredTime) {
                    this._cacheToReleaseObjects.push(obj);
                    continue;
                }

                candidateObjects[writeIndex++] = obj;
            }
            candidateObjects.length = writeIndex;
            toReleaseCount -= this._cacheToReleaseObjects.length;
        }

        if (toReleaseCount <= 0) {
            return this._cacheToReleaseObjects;
        }

        candidateObjects.sort((left, right) => {
            const priorityDelta = left.priority - right.priority;
            if (priorityDelta !== 0) {
                return priorityDelta;
            }
            return left.lastUseTime - right.lastUseTime;
        });
        for (let index = 0; toReleaseCount > 0 && index < candidateObjects.length; index++) {
            this._cacheToReleaseObjects.push(candidateObjects[index]);
            toReleaseCount--;
        }
        return this._cacheToReleaseObjects;
    }

    private normalizeTarget(target: T | Object): Object {
        return target instanceof FLObjectBase ? target.target : target;
    }

    private pushIdleObject(normalizedName: string, internalObject: FLObject<T>): void {
        let idleList = this._idleObjectsByName.get(normalizedName);
        if (!idleList) {
            idleList = [];
            this._idleObjectsByName.set(normalizedName, idleList);
        }
        internalObject._idleSlotIndex = idleList.length;
        idleList.push(internalObject);
    }

    private removeIdleObject(normalizedName: string, internalObject: FLObject<T>): void {
        const slotIndex = internalObject._idleSlotIndex;
        if (slotIndex < 0) {
            return;
        }
        internalObject._idleSlotIndex = -1;
        const idleList = this._idleObjectsByName.get(normalizedName);
        if (!idleList || slotIndex >= idleList.length) {
            return;
        }
        const tail = idleList.pop()!;
        if (slotIndex < idleList.length) {
            idleList[slotIndex] = tail;
            tail._idleSlotIndex = slotIndex;
        } else if (idleList.length === 0) {
            this._idleObjectsByName.delete(normalizedName);
        }
    }

}
