import { RuntimeDiagnosticsCaptureContext, RuntimeDiagnosticsSection } from "./runtime-diagnostics-types";

/**
 * 运行时诊断 provider。
 */
export interface IRuntimeDiagnosticsProvider<TData = unknown> {
    /**
     * Provider 唯一编号。
     */
    readonly id: string;

    /**
     * Provider 展示标题。
     */
    readonly title?: string;

    /**
     * 捕获当前 provider 对应的诊断区块。
     * @param context 当前采集上下文。
     * @returns 诊断区块；返回 `null` 表示本次无输出。
     */
    capture(context: RuntimeDiagnosticsCaptureContext): RuntimeDiagnosticsSection<TData> | null | undefined;
}
