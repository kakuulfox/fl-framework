import { configureTemplateRuntimeServices } from "../services/template-runtime-service-installer";
import { TemplateConfigService } from "../services/template-config-service";
import type { ITemplateBootstrapConfig } from "../services/template-bootstrap-config";
import { TemplateProjectHandshakeExecutor } from "./template-project-handshake-executor";
import { TemplateProjectHotUpdateExecutor } from "./template-project-hot-update-executor";

/**
 * 安装项目级 template 运行时接入点。
 * 这里是示例工程里最接近真实项目“App 启动装配入口”的位置。
 */
export function installTemplateProjectRuntime(): void {
    configureTemplateRuntimeServices({
        bootstrapConfigLoader: loadTemplateProjectBootstrapConfig,
        hotUpdateExecutor: new TemplateProjectHotUpdateExecutor(),
        handshakeExecutor: new TemplateProjectHandshakeExecutor()
    });
}

/**
 * 项目级启动配置加载示例。
 * 先复用 template 内置 JSON，再叠加项目侧环境与功能开关，模拟真实项目的
 * “本地基础配置 + 外部覆盖”模式。
 */
async function loadTemplateProjectBootstrapConfig(): Promise<Partial<ITemplateBootstrapConfig>> {
    const embeddedConfig = await TemplateConfigService.loadEmbeddedBootstrapConfig();
    const projectFeatures = {
        enableHotUpdate: embeddedConfig.features?.enableHotUpdate ?? true,
        enableLocalizationRestore: embeddedConfig.features?.enableLocalizationRestore ?? true,
        enableMockHandshake: false
    };

    return {
        ...embeddedConfig,
        projectName: embeddedConfig.projectName ?? "FL Framework Template Project",
        environment: embeddedConfig.environment ?? "template-project-dev",
        configVersion: embeddedConfig.configVersion ?? "project-default",
        handshakeMessage: "当前已切换到项目级运行时装配入口，后续可在这里接入真实远端配置与鉴权流程。",
        features: projectFeatures
    };
}
