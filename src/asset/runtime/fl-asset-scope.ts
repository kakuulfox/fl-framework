import { IAssetScope } from "../interface/i-asset-scope";

export class FLAssetScope implements IAssetScope {
    private _isDisposed = false;
    private readonly _ownedAssetKeys = new Set<string>();

    readonly id: string;
    readonly name: string;

    constructor(id: string, name: string, private readonly _onDispose: (scopeId: string) => boolean) {
        this.id = id;
        this.name = name;
    }

    get isDisposed(): boolean {
        return this._isDisposed;
    }

    get ownedAssetKeys(): ReadonlySet<string> {
        return this._ownedAssetKeys;
    }

    addAssetKey(assetKey: string): void {
        if (assetKey) {
            this._ownedAssetKeys.add(assetKey);
        }
    }

    removeAssetKey(assetKey: string): void {
        this._ownedAssetKeys.delete(assetKey);
    }

    clearAssetKeys(): void {
        this._ownedAssetKeys.clear();
    }

    markDisposed(): void {
        this._isDisposed = true;
    }

    dispose(): boolean {
        if (this._isDisposed) {
            return false;
        }

        return this._onDispose(this.id);
    }
}
