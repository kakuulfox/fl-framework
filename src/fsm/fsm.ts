/*
 * @Author: Feeling
 * @Date: 2025-03-12 23:12:10
 * @LastEditTime: 2025-03-20 22:47:43
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\fsm\fsm.ts
 * @Description: 
 */

import { TypeNamePair } from "../base/data-struct/type-name-pair";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { Constructor } from "../base/data-struct/type";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { Variable } from "../base/variable/generic-variable";
import { FsmBase } from "./fsm-base";
import { FsmState } from "./fsm-state";
import { IFsm } from "./i-fsm";

export class Fsm<T> extends FsmBase implements IFsm<T>{

    private _owner: T;
    private readonly _stateMap: Map<Constructor<FsmState<T>>, FsmState<T>>;
    private _currentState: FsmState<T> | null;
    private _dataMap: Map<string, Variable> | null;
    private _currentStateTime: number;
    private _isDestroyed: boolean;

    constructor() {
        super();
        this._stateMap = new Map();
        this._dataMap = null;
        this._currentStateTime = 0;
        this._isDestroyed = false;
        this._currentState = null;
        this._owner = null!;
    }

    /**
     * 获取有限状态机中状态的数量。
     */
    get fsmStateCount(): number {
        return this._stateMap.size;
    }
    /**
     * 获取有限状态机是否正在运行。
     */
    get isRunning(): boolean {
        return this._currentState != null;
    }
    /**
     * 获取有限状态机是否被销毁。
     */
    get isDestroyed(): boolean {
        return this._isDestroyed;
    }

    get fullName(): string {
        const ownerType = this.ownerType as Constructor<T>;
        return new TypeNamePair(ownerType, this.name).toString();
    }
    /**
     * 获取有限状态机持有者。
     */
    get owner(): T {
        return this._owner;
    }
    /**
     * 获取当前有限状态机状态。
     */
    get currentState(): FsmState<T> | null {
        return this._currentState;
    }

    /**
     * 获取有限状态机持有者类型。与c#的typeof()方法不一致，需要修改。
     */
    get ownerType() {
        return this._owner ? <Constructor<T>>this._owner.constructor : null;
    }
    /**
     * 获取当前有限状态机状态名称。
     */
    get currentStateName() {
        return this._currentState != null ? this._currentState.constructor.name : null;
    }
    /**
     * 获取当前有限状态机状态持续时间。
     */
    get currentStateTime(): number {
        return this._currentStateTime;
    }
    /**
     * 创建有限状态机。
     * @param name 有限状态机名称。
     * @param owner 有限状态机持有者。
     * @param states 有限状态机状态集合。
     * @returns 创建的有限状态机。
     */
    static create<T>(name: string, owner: T, ...states: FsmState<T>[]): Fsm<T> {

        if (!owner) {
            throw new FlFrameworkException("FSM owner is invalid.");
        }
        if (states == null || states.length == 0) {
            throw new FlFrameworkException("FSM state is invalid.");
        }

        const fsm = ReferencePool.acquire(Fsm<T>);
        fsm.name = name;
        fsm._owner = owner;
        fsm._isDestroyed = false;
        try {
            states.forEach((state)=>{
                if(!state){
                    throw new FlFrameworkException("FSM states is invalid.");
                }

                const type = <Constructor<FsmState<T>>>state.constructor;
                if(fsm._stateMap.has(type)){
                    throw new FlFrameworkException(`FSM ${new TypeNamePair(<Constructor<T>>owner.constructor, name).toString()} state ${type.name} is already exist.`);
                }
                state.onInit(fsm);
                fsm._stateMap.set(type,state);
            });
        } catch (error) {
            ReferencePool.release(fsm);
            throw error;
        }
        
        return fsm;
    }

    clear(): void {
        let clearError: unknown = null;

        if (this._currentState) {
            try {
                this._currentState.onExit(this, true);
            } catch (error) {
                clearError ??= error;
            }
        }

        this._stateMap.forEach((state) => {
            try {
                state.onDestroy(this);
            } catch (error) {
                clearError ??= error;
            }
        });

        this.name = "";
        this._owner = null!;
        this._stateMap.clear();

        if (this._dataMap) {
            this._dataMap.forEach((value) => {
                if (!value) {
                    return;
                }
                try {
                    ReferencePool.release(value);
                } catch (error) {
                    clearError ??= error;
                }
            });
            this._dataMap.clear();
        }

        this._currentState = null;
        this._currentStateTime = 0;
        this._isDestroyed = true;

        if (clearError != null) {
            throw clearError;
        }
    }

    /**
     * 启动有限状态机。
     * @param stateType 有限状态机状态类型。
     */
    start<TState extends Constructor<FsmState<T>>>(stateType:TState): void {
        if(this.isRunning){
            throw new FlFrameworkException("FSM is running.");
        }
        const state = this.getState(stateType);
        if(!state){
            throw new FlFrameworkException("FSM state is invalid.");
        }
        const previousState = this._currentState;
        const previousStateTime = this._currentStateTime;
        this._currentStateTime = 0;
        this._currentState = state;
        try {
            state.onEnter(this);
        } catch (error) {
            this._currentState = previousState;
            this._currentStateTime = previousStateTime;
            throw error;
        }
    }

    /**
     * 获取有限状态机状态。
     * @param stateType 有限状态机状态类型。
     * @returns 有限状态机状态。
     */
    hasState<TState extends Constructor<FsmState<T>>>(stateType:TState): boolean {
        return this._stateMap.has(stateType);
    }

    /**
     * 获取有限状态机状态。
     * @param stateType 有限状态机状态类型。
     * @returns 有限状态机状态。
     */
    getState<TState extends Constructor<FsmState<T>>>(state: TState): FsmState<T> | null {
        return this._stateMap.get(state) ?? null;
    }

    /**
     * 获取有限状态机状态集合。
     * @returns 有限状态机状态集合。
     */
    getAllStates(outList?:FsmState<T>[]): FsmState<T>[] {
        if(!outList){
            return [...this._stateMap.values()];
        }
        outList.length = 0;
        outList.push(...this._stateMap.values());
        return outList;
    }

    /**
     * 获取有限状态机数据。
     * @param key 有限状态机数据键。
     * @returns 有限状态机数据。
     */
    hasData(key: string): boolean {
        if(!key){
            throw new FlFrameworkException("FSM data key is invalid.");
        }
        if(!this._dataMap){
            return false;
        }
        return this._dataMap.has(key);
    }
    
    /**
     * 获取有限状态机数据。
     * @param key 有限状态机数据键。
     * @returns 有限状态机数据。
     */
    getData<TData extends Variable = Variable>(key: string): TData | null {
        if(!key){
            throw new FlFrameworkException("FSM data key is invalid.");
        }
        if(!this._dataMap){
            return null;
        }
        return (this._dataMap.get(key) as TData | undefined) ?? null;
    }

    /**
     * 设置有限状态机数据。
     * @param key 有限状态机数据键。
     * @param value 有限状态机数据。
     */
    setData<TData extends Variable = Variable>(key: string, value: TData) {
        if(!key){
            throw new FlFrameworkException("FSM data key is invalid.");
        }
        if(!this._dataMap){
            this._dataMap = new Map<string,Variable>();
        }
        const oldData = this.getData(key);
        if(oldData && oldData !== value){
            ReferencePool.release(oldData);
        }
        this._dataMap.set(key,value);
    }

    /**
     * 移除有限状态机数据。
     * @param key 有限状态机数据键。
     * @returns 是否移除成功。
     */
    removeData(key: string): boolean {
        if(!key){
            throw new FlFrameworkException("FSM data key is invalid.");
        }
        if(!this._dataMap){
            return false;
        }

        const oldData = this.getData(key);
        if(oldData){
            ReferencePool.release(oldData);
        }
        return this._dataMap.delete(key);
    }

    /**
     * 更新有限状态机。
     * @param elapseSeconds 逻辑流逝时间。
     * @param realElapseSeconds 真实流逝时间。
     */
    update(elapseSeconds: number, realElapseSeconds: number): void {
        if(!this._currentState){
            return;
        }
        this._currentStateTime += elapseSeconds;
        this._currentState.onUpdate(this,elapseSeconds,realElapseSeconds);
    }

    /**
     * 销毁有限状态机。
     */
    shutdown(): void {
        ReferencePool.release(this);
    }

    changeState<TState extends Constructor<FsmState<T>>>(stateType:TState){
        if(!this._currentState){
            throw new FlFrameworkException("FSM current state is invalid.");
        }
        const state = this.getState(stateType);
        if(!state){
            throw new FlFrameworkException("FSM state is invalid.");
        }
        const previousState = this._currentState;
        const previousStateTime = this._currentStateTime;
        previousState.onExit(this,false);
        this._currentStateTime = 0;
        this._currentState = state;
        try {
            state.onEnter(this);
        } catch (error) {
            this._currentState = previousState;
            this._currentStateTime = previousStateTime;
            previousState.onEnter(this);
            throw error;
        }
    }

    
    

    
    
    
    
   

   

}
