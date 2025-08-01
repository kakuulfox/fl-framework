import { FsmBase } from "./fsm-base";
import { IFsm } from "./i-fsm";

/*
 * @Author: Feeling
 * @Date: 2025-03-16 16:30:43
 * @LastEditTime: 2025-04-21 20:06:44
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\fsm\i-fsm-module.ts
 * @Description: 
 */
import { Constructor } from "../base/data-struct/type";
import { FsmState } from "./fsm-state";
export interface IFsmModule {

    /**
     * 获取有限状态机数量。
     */
    get count(): number;

    hasFsm<T>(type: Constructor<T>, name?: string): boolean;

    /**
     * 获取有限状态机。
     * @param name 有限状态机名称。
     * @returns 有限状态机。
     */
    getFsm<T>(type: Constructor<T>, name?: string): IFsm<T>;

    /**
     * 获取所有有限状态机。
     * @param outList 有限状态机列表。
     * @returns 有限状态机列表。
     */
    getAllFsms(outList: FsmBase[]): FsmBase[];

    /**
     * 创建有限状态机。
     * @param owner 有限状态机拥有者。
     * @param states 有限状态机状态。
     * @returns 有限状态机。
    */

    createFsm<T>(owner: T, ...states: FsmState<T>[]): IFsm<T>;
    createFsm<T>(owner: T, name?: string, ...states: FsmState<T>[]): IFsm<T>;

    /**
     * 销毁有限状态机。
     * @param type 有限状态机类型。
     * @param name 有限状态机名称。
     * @returns 是否销毁成功。
    */
    destroyFsm<T>(type: Constructor<T>, name?: string): boolean;
    destroyFsm(fsm: FsmBase): boolean;
    destroyFsm<T>(fsm: IFsm<T>): boolean
    // destroyFsm<T>(arg1: Constructor<T> | FsmBase, arg2?: string): boolean

}