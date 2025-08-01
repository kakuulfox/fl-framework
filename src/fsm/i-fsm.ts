
/*
 * @Author: Feeling
 * @Date: 2025-03-12 18:08:59
 * @LastEditTime: 2025-03-21 16:26:45
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\fsm\i-fsm.ts
 * @Description: 
 */

import { Constructor } from '../base/data-struct/type';
import { Variable } from '../base/variable/generic-variable';
import { FsmState } from './fsm-state';
export interface IFsm<T> {
    get name(): string,
    get fullName(): string,
    get owner(): T,
    get fsmStateCount(): number,
    get isRunning(): boolean,
    get isDestroyed(): boolean,
    get currentState(): FsmState<T>,
    get currentStateTime(): number,


    start<TState extends Constructor<FsmState<T>>>(state: TState): void,
    hasState<TState extends Constructor<FsmState<T>>>(state: TState): boolean,
    getState<TState extends Constructor<FsmState<T>>>(state: TState): FsmState<T>,
    getAllStates(): FsmState<T>[],

    hasData(key: string): boolean,
    getData<TData extends Variable = Variable>(key: string): TData,
    setData<TData extends Variable = Variable>(key: string, value: TData): void,
    removeData(key: string): boolean,
} 
