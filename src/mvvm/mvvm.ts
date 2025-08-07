/*
 * @Author: Feeling
 * @Date: 2025-08-07 14:22:37
 * @LastEditTime: 2025-08-07 16:24:08
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\mvvm\mvvm.ts
 * @Description: 
 */

export module MVVM {

    /**属性键 */
    export type FLPropertyKey = PropertyKey;

    /**监听路径 */
    export type FLWatchPath = string | string[];

    /**监听回调 */
    export type FLWatchCallback<T> = {
        /**旧值 */
        oldValue?: T,
        /**新值 */
        newValue: T,

        watchPath?: FLWatchPath,
    }

    export type FLUnWatchCallback = () => void;

    /**监听对象 */
    export type FLMvvmObject<T> = {
        /**监听回调 */
        watchCallback: FLWatchCallback<T>,
        /**取消监听回调 */
        unWatchCallback?: FLUnWatchCallback,
        /**监听路径 */
        watchPath?: FLWatchPath,
        /**监听对象 */
        target?: Object,
        /**是否一次 */
        isOnce?: boolean

        /**是否禁用 */
        disable?: boolean
    }

    /**监听数据 */
    export type FLMvvmHandlerData<T = any> = {
        mvvmObject: FLMvvmObject<T>,
        target: Object,
        key: FLPropertyKey,
    }

    export type FLMvvmHandler<T = any> = {
        handlers: FLMvvmHandlerData<T>[],

        /**
         *是否禁用该监听 
        */
        disable?: boolean
    }

    export type FLMvvmPropertyHandler = {
        /** 属性描述符 */
        descriptor: PropertyDescriptor,
        handlers?: FLMvvmHandler[],
        /**
        *是否禁用该监听 
       */
        disable?: boolean
    }

    export class MVVM {
        private _mvvmDataMap: Map<any, Map<FLPropertyKey, FLMvvmPropertyHandler>> = new Map();
        private _mvvmHandlerMap: Map<any, FLMvvmHandler> = new Map();

        observe<T, K extends keyof T>(watchData: T, propertyKey: K, callback: FLWatchCallback<T[K]>, target?: Object): FLWatchCallback<T[K]>;
        observe<T, K extends keyof T>(watchData: T, propertyKey: K, callback: FLWatchCallback<T[K]>, unWatchCallback: FLUnWatchCallback, target?: Object): FLWatchCallback<T[K]>;
        observe<T, K extends keyof T>(watchData: T, propertyKey: K, callback: FLWatchCallback<T[K]>, unWatchCallback: FLUnWatchCallback, target?: Object): FLWatchCallback<T[K]> {
            const _unWatchCallback = typeof unWatchCallback === 'function' ? unWatchCallback : undefined;
            const _target = target ?? (typeof unWatchCallback === 'function' ? unWatchCallback : undefined);


        }

        private _observe<T, K extends keyof T>(watchData: T, propertyKey: K, callback: FLWatchCallback<T[K]>, unWatchCallback: FLUnWatchCallback, target?: Object): FLWatchCallback<T[K]> {

        }

        private _getMvvmData<T, K extends keyof T>(watchData: T, propertyKey: K, isCreate: boolean = false) {
            let dataMap = this._mvvmDataMap.get(watchData);
            if (!dataMap) {
                dataMap = new Map();
                this._mvvmDataMap.set(watchData, dataMap);
            }

            let data = dataMap.get(propertyKey);
            if (data) {
                return data;
            }

            if (!isCreate) {
                return null;
            }

            const descriptor = Object.getOwnPropertyDescriptor(watchData, propertyKey);
            if (!descriptor) {
                return null;
            }

            dataMap.set(propertyKey, Object.create({ descriptor }));

            //值
            let value = watchData[propertyKey];

            let canUpdate = false;
            let oldValue: T[K] = null;
            let updateTimer: number = null;

            //监听数据
            Object.defineProperty(watchData, propertyKey, {
                get: () => {
                    return data.descriptor.get?.call(watchData) || value;
                }
            });
        }

    }
}



