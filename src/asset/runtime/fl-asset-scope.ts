import { IAssetScope } from "../interface/i-asset-scope";

export class FLAssetScope implements IAssetScope {
    private _isDisposed = false;

    readonly id: string;
    readonly name: string;

    constructor(id: string, name: string, private readonly _onDispose: (scopeId: string) => boolean) {
        this.id = id;
        this.name = name;
    }

    get isDisposed(): boolean {
        return this._isDisposed;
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
