import { FLFrameworkLaunch } from "../base/fl-framework-launch";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { IRuntimeDiagnosticsModule } from "./i-runtime-diagnostics-module";
import { IRuntimeDiagnosticsProvider } from "./i-runtime-diagnostics-provider";
import { createDefaultRuntimeDiagnosticsProviders } from "./runtime-diagnostics-default-providers";
import { captureRuntimeMemorySnapshot } from "./runtime-memory-sampler";
import {
    RuntimeDiagnosticsCaptureContext,
    RuntimeDiagnosticsCaptureOptions,
    RuntimeDiagnosticsIssue,
    RuntimeDiagnosticsSection,
    RuntimeDiagnosticsSnapshot
} from "./runtime-diagnostics-types";

/**
 * 运行时诊断模块。
 * 负责无副作用采集框架、资源、UI、实体、网络、对象池与内存等运行态快照。
 */
export class RuntimeDiagnosticsModule extends FLFrameworkModule implements IRuntimeDiagnosticsModule {
    private readonly _providerMap: Map<string, IRuntimeDiagnosticsProvider> = new Map();
    private _sequence = 0;
    private _startTime = Date.now();

    public get providerCount(): number {
        return this._providerMap.size;
    }

    public override init(): void {
        this._providerMap.clear();
        this._sequence = 0;
        this._startTime = Date.now();
        for (const provider of createDefaultRuntimeDiagnosticsProviders()) {
            this.registerProvider(provider);
        }
    }

    public override destroy(): void {
        this._providerMap.clear();
    }

    public override get needsUpdate(): boolean {
        return false;
    }

    public override update(_elapseSeconds: number, _realElapseSec: number): void {}

    public registerProvider(provider: IRuntimeDiagnosticsProvider): boolean {
        if (!provider?.id) {
            throw new FlFrameworkException("Runtime diagnostics provider is invalid.");
        }

        if (this._providerMap.has(provider.id)) {
            return false;
        }

        this._providerMap.set(provider.id, provider);
        return true;
    }

    public unregisterProvider(providerId: string): boolean {
        if (!providerId) {
            throw new FlFrameworkException("Runtime diagnostics provider id is invalid.");
        }

        return this._providerMap.delete(providerId);
    }

    public getProviderIds(outList?: string[]): string[] {
        outList = outList || [];
        outList.length = 0;
        outList.push(...this._providerMap.keys());
        outList.sort((a, b) => a.localeCompare(b));
        return outList;
    }

    public captureSnapshot(options?: RuntimeDiagnosticsCaptureOptions): RuntimeDiagnosticsSnapshot {
        const capturedAt = Date.now();
        const sequence = ++this._sequence;
        const context: RuntimeDiagnosticsCaptureContext = {
            capturedAt,
            options: {
                activeAssetsOnly: options?.activeAssetsOnly ?? false,
                includeAssetHistory: options?.includeAssetHistory ?? true
            },
            sequence,
            uptimeMs: Math.max(0, capturedAt - this._startTime)
        };
        const sections: RuntimeDiagnosticsSection[] = [];
        const issues: RuntimeDiagnosticsIssue[] = [];

        for (const provider of this._providerMap.values()) {
            try {
                const section = provider.capture(context);
                if (!section) {
                    continue;
                }
                sections.push(section);
                if (section.issues?.length) {
                    issues.push(...section.issues);
                }
            } catch (error) {
                issues.push(this.createProviderErrorIssue(provider.id, capturedAt, error));
            }
        }

        return {
            capturedAt,
            framework: FLFrameworkLaunch.dumpModuleDiagnosticsSnapshot(),
            issues,
            memory: captureRuntimeMemorySnapshot(),
            sections,
            sequence,
            uptimeMs: context.uptimeMs
        };
    }

    private createProviderErrorIssue(providerId: string, timestamp: number, error: unknown): RuntimeDiagnosticsIssue {
        return {
            details: error,
            id: `diagnostics.provider.${providerId}.capture_failed`,
            message: error instanceof Error ? error.message : String(error),
            severity: "error",
            source: providerId,
            timestamp
        };
    }
}
