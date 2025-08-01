/*
 * @Author: Feeling
 * @Date: 2025-03-16 17:16:23
 * @LastEditTime: 2025-04-21 19:51:15
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\fsm\fsm-module.ts
 * @Description: 
 */

import { TypeNamePair } from "../base/data-struct/type-name-pair";
import { FsmBase } from "./fsm-base";
import { IFsm } from "./i-fsm";
import { IFsmModule } from "./i-fsm-module";
import { Constructor } from "../base/data-struct/type";
import { Fsm } from "./fsm";
import { FsmState } from "./fsm-state";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";

export class FsmModule extends FLFrameworkModule implements IFsmModule {
    public override init(): void {

    }
    public override destroy(): void {

    }

    private _fsmMap: Map<TypeNamePair, FsmBase>;
    private _tempFsmList: FsmBase[];

    constructor() {
        super();
        this._fsmMap = new Map();
        this._tempFsmList = [];
    }

    /**
     * 获取框架模块优先级
     * 优先级较高的模块会优先轮询，并且关闭操作会后进行
     */
    override get priority() {
        return 60;
    }

    /**
     * 获取有限状态机数量。
     */
    get count(): number {
        return this._fsmMap.size;
    }

    /**
     * 轮询有限状态机。
     * @param elapseSeconds 逻辑流逝时间，以秒为单位。
     * @param realElapseSeconds 真实流逝时间，以秒为单位。
     */
    update(elapseSeconds: number, realElapseSeconds: number): void {
        this._tempFsmList.length = 0;
        if (this._fsmMap.size <= 0) {
            return;
        }
        this._fsmMap.forEach((fsm) => {
            this._tempFsmList.push(fsm);
        });
        for (let i = 0; i < this._tempFsmList.length; i++) {
            const fsm = this._tempFsmList[i];
            fsm.update(elapseSeconds, realElapseSeconds);
        }
    }

    /**
     * 关闭有限状态机管理器。
     */
    shutdown(): void {
        this._fsmMap.forEach((fsm) => {
            fsm.shutdown();
        });
        this._fsmMap.clear();
        this._tempFsmList.length = 0;
    }
    hasFsm<T>(type: Constructor<T>, name?: string): boolean {
        return this.internalHasFsm(new TypeNamePair(type, name));
    }
    getFsm<T>(type: Constructor<T>, name?: string): IFsm<T> {
        return this.internalGetFsm(new TypeNamePair(type, name)) as unknown as IFsm<T>;
    }

    getAllFsms(outList?: FsmBase[]): FsmBase[] {
        if (!outList) {
            return [...this._fsmMap.values()];
        }
        outList.length = 0;
        outList.push(...this._fsmMap.values());
    }

    createFsm<T>(owner: T, ...states: FsmState<T>[]): IFsm<T>;
    createFsm<T>(owner: T, name?: string, ...states: FsmState<T>[]): IFsm<T>;
    createFsm<T>(owner: T, name: string | FsmState<T>, ...states: FsmState<T>[]): IFsm<T> {

        let ownerType: Constructor<T>;
        let fsmName: string;
        if (!owner) {
            throw new Error("Owner must be provided when name is a string.");
        }
        ownerType = <Constructor<T>>owner!.constructor;
        if (typeof name === "string") {
            fsmName = name;
        } else {
            fsmName = ""; // 默认名称为空字符串
            states.unshift(name);
        }

        const typeNamePair = new TypeNamePair(ownerType, fsmName);
        if (this.hasFsm(ownerType)) {
            throw new Error(`FSM ${typeNamePair.name} already exists.`);
        }
        const fsm = Fsm.create<T>(fsmName, owner, ...states);
        this._fsmMap.set(typeNamePair, fsm);
        return fsm;
    }
    destroyFsm<T>(type: Constructor<T>, name?: string): boolean;
    destroyFsm(fsm: FsmBase): boolean;
    destroyFsm<T>(fsm: IFsm<T>): boolean
    destroyFsm<T>(arg1: Constructor<T> | FsmBase | IFsm<T>, arg2?: string): boolean {
        if (arg1 instanceof FsmBase) { // 如果第一个参数是 FsmBase 类型
            return this.internalDestroyFsm(new TypeNamePair(arg1.ownerType, arg1.name));
        } else if (typeof arg1 === "function" && typeof arg2 === "string") { // 如果第一个参数是构造函数，第二个参数是字符串
            return this.internalDestroyFsm(new TypeNamePair(arg1, arg2));
        } else if (typeof arg1 === "function" && arg2 === undefined) { // 如果只有构造函数作为参数
            return this.internalDestroyFsm(new TypeNamePair(arg1, ""));
        }
        throw new Error("Invalid arguments for destroyFsm.");
    }

    internalHasFsm(type: TypeNamePair) {
        return this._fsmMap.has(type);
    }

    internalGetFsm(type: TypeNamePair): FsmBase {
        return this._fsmMap.get(type);
    }
    internalDestroyFsm(type: TypeNamePair): boolean {
        let fsm = this._fsmMap.get(type);
        if (!fsm) {
            return false;
        }
        fsm.shutdown();
        this._fsmMap.delete(type);
        return true;
    }

}