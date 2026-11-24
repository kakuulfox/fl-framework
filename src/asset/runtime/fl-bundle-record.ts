import { FLBundleReleasePolicy } from "../enum/fl-bundle-release-policy";
import { IBundleRecordInfo } from "../interface/i-bundle-record-info";

export class FLBundleRecord {
    private readonly _assetKeys: Set<string> = new Set();
    private _bundle: Object | null = null;
    private _isBackendRetained = false;
    private _lastAccessTime = Date.now();
    private _policy: FLBundleReleasePolicy;
    private _refCount = 0;

    readonly bundleName: string;

    constructor(bundleName: string, bundle: Object | null = null, policy = FLBundleReleasePolicy.IdleUnload) {
        this.bundleName = bundleName;
        this._bundle = bundle;
        this._policy = policy;
    }

    get refCount(): number {
        return this._refCount;
    }

    get bundle(): Object | null {
        return this._bundle;
    }

    get isBackendRetained(): boolean {
        return this._isBackendRetained;
    }

    setBackendRetained(value: boolean): void {
        this._isBackendRetained = Boolean(value);
    }

    get lastAccessTime(): number {
        return this._lastAccessTime;
    }

    get policy(): FLBundleReleasePolicy {
        return this._policy;
    }

    get assetKeys(): string[] {
        return Array.from(this._assetKeys.values());
    }

    setPolicy(policy: FLBundleReleasePolicy): void {
        this._policy = policy;
        this.touch();
    }

    updateBundle(bundle: Object | null): void {
        if (bundle) {
            this._bundle = bundle;
        }
        this.touch();
    }

    clearBundle(): void {
        this._bundle = null;
        this._isBackendRetained = false;
        this.touch();
    }

    addAssetKey(assetKey: string): void {
        this._assetKeys.add(assetKey);
        this.touch();
    }

    removeAssetKey(assetKey: string): void {
        if (!this._assetKeys.delete(assetKey)) {
            return;
        }

        this.touch();
    }

    retain(): { refCountBefore: number; refCountAfter: number } {
        const refCountBefore = this._refCount;
        this._refCount++;
        this.touch();
        return { refCountBefore, refCountAfter: this._refCount };
    }

    release(): { refCountBefore: number; refCountAfter: number; released: boolean } {
        if (this._refCount <= 0) {
            return {
                refCountAfter: this._refCount,
                refCountBefore: this._refCount,
                released: false
            };
        }

        const refCountBefore = this._refCount;
        this._refCount--;
        this.touch();
        return { refCountBefore, refCountAfter: this._refCount, released: true };
    }

    canAutoRelease(): boolean {
        return !!this._bundle && this._refCount <= 0 && this._policy === FLBundleReleasePolicy.IdleUnload;
    }

    canManualRelease(force = false): boolean {
        if (!this._bundle || this._refCount > 0) {
            return false;
        }

        if (force) {
            return true;
        }

        return this._policy !== FLBundleReleasePolicy.Persistent;
    }

    toInfo(activeAssetKeys: string[] = [], assetKeys: string[] = this.assetKeys, retainedAssetKeys: string[] = [], isUnloadable = false): IBundleRecordInfo {
        return {
            activeAssetKeys,
            assetKeys,
            bundle: this._bundle,
            bundleName: this.bundleName,
            isUnloadable,
            lastAccessTime: this._lastAccessTime,
            policy: this._policy,
            retainedAssetKeys,
            refCount: this._refCount
        };
    }

    private touch(): void {
        this._lastAccessTime = Date.now();
    }
}
