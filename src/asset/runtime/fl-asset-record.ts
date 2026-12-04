import { FLAssetRecordState } from "../enum/fl-asset-record-state";
import { IAssetRecordInfo } from "../interface/i-asset-record-info";

export class FLAssetRecord {
    private readonly _ownerRefCounts: Map<string, number> = new Map();
    private readonly _parentAssetKeys: Set<string> = new Set();
    private _refCount = 0;
    private _state = FLAssetRecordState.Loaded;
    private _lastAccessTime = Date.now();
    private _releasedAt: number | null = null;
    private _asset: Object | null;
    private _isBackendRetained = false;

    readonly assetKey: string;
    readonly bundleName: string;
    readonly assetName: string;
    readonly kind: string;
    readonly typeName: string;

    constructor(assetKey: string, bundleName: string, assetName: string, kind: string, typeName: string, asset: Object | null) {
        this.assetKey = assetKey;
        this.bundleName = bundleName;
        this.assetName = assetName;
        this.kind = kind;
        this.typeName = typeName;
        this._asset = asset;
    }

    get asset(): Object | null {
        return this._asset;
    }

    get state(): FLAssetRecordState {
        return this._state;
    }

    get isBackendRetained(): boolean {
        return this._isBackendRetained;
    }

    get refCount(): number {
        return this._refCount;
    }

    get isHistoryRecord(): boolean {
        return this._state === FLAssetRecordState.Released;
    }

    get ownerScopeIds(): string[] {
        return Array.from(this._ownerRefCounts.keys());
    }

    hasOwnerScope(scopeId: string): boolean {
        return (this._ownerRefCounts.get(scopeId) ?? 0) > 0;
    }

    get singleOwnerScopeId(): string | null {
        if (this._ownerRefCounts.size !== 1) {
            return null;
        }
        return this._ownerRefCounts.keys().next().value ?? null;
    }

    get parentAssetKeys(): string[] {
        return Array.from(this._parentAssetKeys.values());
    }

    get lastAccessTime(): number {
        return this._lastAccessTime;
    }

    get releasedAt(): number | null {
        return this._releasedAt;
    }

    updateAsset(asset: Object | null): void {
        this._asset = asset;
        if (!asset) {
            this._isBackendRetained = false;
        }
        this.touch();
        if (asset && this._state === FLAssetRecordState.Released) {
            this.setState(this.refCount > 0 ? FLAssetRecordState.Retained : FLAssetRecordState.Loaded);
        }
        if (!asset && this.refCount <= 0) {
            this.enterReleasedHistory();
            return;
        }
        if (this.refCount <= 0) {
            this.setState(FLAssetRecordState.Loaded);
        }
    }

    setBackendRetained(value: boolean): void {
        this._isBackendRetained = value;
        this.touch();
    }

    setParentAssetKeys(parentAssetKeys: string[]): void {
        this._parentAssetKeys.clear();
        for (const parentAssetKey of parentAssetKeys) {
            if (!parentAssetKey) {
                continue;
            }
            this._parentAssetKeys.add(parentAssetKey);
        }
        this.touch();
    }

    retain(scopeId: string): { refCountBefore: number; refCountAfter: number } {
        const refCountBefore = this._refCount;
        const currentCount = this._ownerRefCounts.get(scopeId) ?? 0;
        this._ownerRefCounts.set(scopeId, currentCount + 1);
        const refCountAfter = refCountBefore + 1;
        this._refCount = refCountAfter;
        this.touch();
        this.setState(FLAssetRecordState.Retained);
        return { refCountBefore, refCountAfter };
    }

    release(scopeId: string): { refCountBefore: number; refCountAfter: number; released: boolean; scopeExhausted: boolean } {
        const currentCount = this._ownerRefCounts.get(scopeId) ?? 0;
        if (currentCount <= 0) {
            return {
                refCountAfter: this._refCount,
                refCountBefore: this._refCount,
                released: false,
                scopeExhausted: false
            };
        }

        const refCountBefore = this._refCount;
        const scopeExhausted = currentCount === 1;
        if (scopeExhausted) {
            this._ownerRefCounts.delete(scopeId);
        } else {
            this._ownerRefCounts.set(scopeId, currentCount - 1);
        }
        const refCountAfter = refCountBefore - 1;
        this._refCount = refCountAfter;
        this.touch();
        this.setState(refCountAfter > 0 ? FLAssetRecordState.Retained : FLAssetRecordState.Idle);
        return { refCountBefore, refCountAfter, released: true, scopeExhausted };
    }

    releaseScope(scopeId: string): { refCountBefore: number; refCountAfter: number; releasedCount: number } {
        const currentCount = this._ownerRefCounts.get(scopeId) ?? 0;
        if (currentCount <= 0) {
            return {
                refCountAfter: this._refCount,
                refCountBefore: this._refCount,
                releasedCount: 0
            };
        }

        const refCountBefore = this._refCount;
        this._ownerRefCounts.delete(scopeId);
        const refCountAfter = refCountBefore - currentCount;
        this._refCount = refCountAfter;
        this.touch();
        this.setState(refCountAfter > 0 ? FLAssetRecordState.Retained : FLAssetRecordState.Idle);
        return { refCountBefore, refCountAfter, releasedCount: currentCount };
    }

    markReleased(): void {
        this._ownerRefCounts.clear();
        this._refCount = 0;
        this._parentAssetKeys.clear();
        this._isBackendRetained = false;
        this.enterReleasedHistory();
    }

    toInfo(): IAssetRecordInfo {
        return {
            asset: this._asset,
            assetKey: this.assetKey,
            assetName: this.assetName,
            bundleName: this.bundleName,
            isHistoryRecord: this.isHistoryRecord,
            isBackendRetained: this._isBackendRetained,
            kind: this.kind,
            lastAccessTime: this._lastAccessTime,
            ownerScopeIds: this.ownerScopeIds,
            parentAssetKeys: this.parentAssetKeys,
            refCount: this.refCount,
            releasedAt: this._releasedAt,
            state: this._state,
            typeName: this.typeName
        };
    }

    private enterReleasedHistory(): void {
        this._state = FLAssetRecordState.Released;
        this._releasedAt = Date.now();
        this._lastAccessTime = this._releasedAt;
    }

    private setState(state: FLAssetRecordState): void {
        this._state = state;
        if (state !== FLAssetRecordState.Released) {
            this._releasedAt = null;
        }
    }

    private touch(): void {
        this._lastAccessTime = Date.now();
    }
}
