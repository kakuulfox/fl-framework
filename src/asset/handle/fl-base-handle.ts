import { IReference } from "../../base/reference-pool/i-reference";
import { FLLoadAssetStatus } from "../enum/fl-load-asset-status";

/*
 * @Author: Feeling
 * @Date: 2025-05-18 21:36:22
 * @LastEditTime: 2025-05-19 09:46:16
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\handle\fl-base-handle.ts
 * @Description: 
 */
export abstract class FLBaseHandle<T> implements IReference {

    private _status: FLLoadAssetStatus = FLLoadAssetStatus.NotExist;

    private _asset: Object | null = null;

    private _duration: number = 0;

    private _error: Error | null = null;

    set asset(value: Object | null) {
        this._asset = value;
    }
    get asset(): T {
        return <T>this._asset;
    }
    get status(): FLLoadAssetStatus {
        return this._status;
    }

    set status(value: FLLoadAssetStatus) {
        this._status = value;
    }

    get isSucceed() {
        return this._status == FLLoadAssetStatus.Success;
    }

    get duration(): number {
        return this._duration;
    }

    set duration(value: number) {
        this._duration = value;
    }

    set error(value: Error | null) {
        this._error = value;
    }

    get error(): Error | null {
        return this._error;
    }


    clear(): void {
        this._asset = null;
        this._status = FLLoadAssetStatus.NotExist;
        this._duration = 0;
        this._error = null;
    }

}