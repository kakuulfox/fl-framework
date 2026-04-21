import { IRuntimeDiagnosticsProvider } from "./i-runtime-diagnostics-provider";
import { RuntimeDiagnosticsCaptureOptions, RuntimeDiagnosticsSnapshot } from "./runtime-diagnostics-types";

/**
 * 运行时诊断模块接口。
 */
export interface IRuntimeDiagnosticsModule {
    /**
     * 获取当前已注册 provider 数量。
     * @returns Provider 数量。
     */
    get providerCount(): number;

    /**
     * 注册诊断 provider。
     * @param provider 诊断 provider。
     * @returns 注册成功时返回 `true`，编号重复时返回 `false`。
     */
    registerProvider(provider: IRuntimeDiagnosticsProvider): boolean;

    /**
     * 注销诊断 provider。
     * @param providerId Provider 编号。
     * @returns 成功注销时返回 `true`。
     */
    unregisterProvider(providerId: string): boolean;

    /**
     * 获取全部 provider 编号。
     * @param outList 输出列表，传入后会复用。
     * @returns Provider 编号列表。
     */
    getProviderIds(outList?: string[]): string[];

    /**
     * 捕获当前运行时诊断总快照。
     * @param options 采集选项。
     * @returns 当前运行时诊断快照。
     */
    captureSnapshot(options?: RuntimeDiagnosticsCaptureOptions): RuntimeDiagnosticsSnapshot;
}
