import { Constructor } from "../base/data-struct/type";
import { TypeNamePair } from "../base/data-struct/type-name-pair";
import { FLObjectBase } from "./fl-object-base";
import { FLObjectInfo } from "./fl-object-info";

/*
 * @Author: Feeling
 * @Date: 2025-03-21 11:24:07
 * @LastEditTime: 2025-03-23 12:38:44
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\object-pool-base.ts
 * @Description: 对象池基类。
 */
export abstract class ObjectPoolBase {
    private readonly _name: string;

    constructor(name?: string) {
        this._name = name || '';
    }

    get name(): string {
        return this._name;
    }

    /**
     * 对象池全名
    */
    get fullName(): string {
        return new TypeNamePair(this.objectType, this.name).toString();
    }

    /**
     * 对象类型
    */
    abstract get objectType(): Constructor<FLObjectBase>;

    /**
     * 对象数量
    */
    abstract get count(): number;

    /**
     * 可释放对象数量
    */
    abstract get canReleaseCount(): number;

    /**
     * 是否允许对象被多次获取
    */
    abstract get allowMultiSpawn(): boolean;

    /**
     * 自动释放间隔时间
    */
    abstract get autoReleaseInterval(): number;
    abstract set autoReleaseInterval(value: number);

    /**
     * 对象池容量
    */
    abstract get capacity(): number;
    abstract set capacity(value: number);

    /**
     * 对象过期时间
    */
    abstract get expiredTime(): number;
    abstract set expiredTime(value: number);

    /**
     * 对象优先级
    */
    abstract set priority(value: number);
    abstract get priority(): number;

    /**
     * 释放对象
     * @param toReleaseCount 释放对象数量
    */
    abstract release(toReleaseCount?: number): void;

    /**
     * 释放所有未使用的对象
    */
    abstract releaseAllUnused(): void;

    abstract update(elapseSeconds: number, realElapseSeconds: number): void;

    abstract shutdown(): void;

    /**
     * 获取所有对象信息列表
     * @param outList 输出列表
     * @returns 所有对象信息列表
    */
    abstract getAllObjectInfos(outList?: FLObjectInfo[]): FLObjectInfo[];

}