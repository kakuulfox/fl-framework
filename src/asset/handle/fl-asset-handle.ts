import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { FLLoadAssetStatus } from "../enum/fl-load-asset-status";
import { FLBaseHandle } from "./fl-base-handle";

/**
 * 资源加载完成句柄。
 */
export class FLAssetHandle<T = Object> extends FLBaseHandle<T> {
    static create<T = Object>(asset: Object | null, duration: number, error: Error | null): FLAssetHandle<T> {
        const handle = ReferencePool.acquire(FLAssetHandle<T>);
        handle.asset = asset;
        handle.duration = duration;
        handle.error = error;
        handle.status = error ? FLLoadAssetStatus.NotExist : FLLoadAssetStatus.Success;
        return handle;
    }
}
