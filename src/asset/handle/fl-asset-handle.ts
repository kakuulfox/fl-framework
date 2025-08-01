/*
 * @Author: Feeling
 * @Date: 2025-05-19 09:37:49
 * @LastEditTime: 2025-06-09 21:53:10
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\handle\fl-asset-handle.ts
 * @Description: 
*/

import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { FLLoadAssetStatus } from "../enum/fl-load-asset-status";
import { FLBaseHandle } from "./fl-base-handle";
export class FLAssetHandle<T extends Object = Object> extends FLBaseHandle<T> {

    static create<T>(asset: Object, duration: number, error: Error): FLAssetHandle<T> {
        let handle = ReferencePool.acquire(FLAssetHandle<T>);
        handle.asset = asset;
        handle.duration = duration;
        handle.error = error;
        handle.status = error ? FLLoadAssetStatus.NotExist : FLLoadAssetStatus.Success;
        return handle;
    }
}
