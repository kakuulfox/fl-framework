import { createAuditFixesRegressionCases } from "./audit-fixes.suite";
import { createGodotPureJsAdapterRegressionCases } from "./godot-pure-js-adapter.suite";
import { createNetworkStreamAndSocketRegressionCases } from "./network-stream-and-socket.suite";
import { createSubpathExportsRegressionCases } from "./subpath-exports.suite";
import { createTimerAndAudioRegressionCases } from "./timer-and-audio.suite";
import { RegressionTestCase } from "./types";
import { createUtf8AndHttpRegressionCases } from "./utf8-and-http.suite";
import { createV2OptimizationsRegressionCases } from "./v2-optimizations.suite";
import { createV3PerformanceHardeningRegressionCases } from "./v3-performance-hardening.suite";
import { createV4EcosystemCompletenessRegressionCases } from "./v4-ecosystem-completeness.suite";
import { createV6ClientMechanismsRegressionCases } from "./v6-client-mechanisms.suite";

export type { RegressionTestCase } from "./types";

/**
 * 汇总跨引擎重构与新增运行时机制的模块化回归测试集。
 */
export function createCrossEngineRefactoringRegressionCases(): RegressionTestCase[] {
    return [
        ...createUtf8AndHttpRegressionCases(),
        ...createNetworkStreamAndSocketRegressionCases(),
        ...createGodotPureJsAdapterRegressionCases(),
        ...createSubpathExportsRegressionCases(),
        ...createAuditFixesRegressionCases(),
        ...createTimerAndAudioRegressionCases(),
        ...createV2OptimizationsRegressionCases(),
        ...createV3PerformanceHardeningRegressionCases(),
        ...createV4EcosystemCompletenessRegressionCases(),
        ...createV6ClientMechanismsRegressionCases()
    ];
}
