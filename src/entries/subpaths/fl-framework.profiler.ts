import { FLFrameworkLaunch } from "../../base/fl-framework-launch";
import { setDefaultRuntimeProfilerBootstrapResolver } from "../../base/fl-runtime-profiler-trace";
import { RuntimeProfilerModule } from "../../diagnostics/runtime-profiler-module";

/**
 * 按需获取或安装 `RuntimeProfilerModule` 单例。
 * 可直接传入 `bootstrapCocosFramework({ profilerModule: installRuntimeProfiler })` 或 `bootstrapGodotFramework({ profilerModule: installRuntimeProfiler })`。
 * @returns `RuntimeProfilerModule` 实例。
 */
export function installRuntimeProfiler(): RuntimeProfilerModule {
    return FLFrameworkLaunch.getModule(RuntimeProfilerModule);
}

/**
 * 启用或关闭全局默认 RuntimeProfiler 启动挂载钩子。
 * 开启后，`bootstrapCocosFramework` 与 `bootstrapGodotFramework` 在未显式传 `profilerModule: null` 时会自动挂载 `RuntimeProfilerModule`。
 * @param enabled 是否启用，默认 `true`。
 */
export function enableRuntimeProfilerBootstrap(enabled = true): void {
    setDefaultRuntimeProfilerBootstrapResolver(enabled ? installRuntimeProfiler : null);
}

export * from "../../diagnostics/runtime-command-registry";
export * from "../../diagnostics/runtime-profiler-module";
export * from "../../diagnostics/runtime-profiler-inspector-view";
export * from "../../diagnostics/runtime-profiler-default-sinks";
export * from "../../diagnostics/runtime-profiler-types";
