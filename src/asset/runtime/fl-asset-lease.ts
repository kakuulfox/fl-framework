import { IAssetLease } from "../interface/i-asset-lease";

export class FLAssetLease<T extends Object = Object> implements IAssetLease<T> {
    private _isReleased = false;

    readonly assetKey: string;
    readonly asset: T;
    readonly scopeId: string;

    constructor(assetKey: string, asset: T, scopeId: string, private readonly _onRelease: () => boolean) {
        this.assetKey = assetKey;
        this.asset = asset;
        this.scopeId = scopeId;
    }

    get isReleased(): boolean {
        return this._isReleased;
    }

    markReleased(): void {
        this._isReleased = true;
    }

    release(): boolean {
        if (this._isReleased) {
            return false;
        }

        const released = this._onRelease();
        if (released) {
            this.markReleased();
        }
        return released;
    }
}
