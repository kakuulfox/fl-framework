import type { ITemplateHotUpdateExecutor } from "./template-hot-update-executor";
import type { ITemplateHandshakeExecutor } from "./template-network-handshake-executor";
import type { TemplateBootstrapConfigLoader } from "./template-config-service";
import { TemplateConfigService } from "./template-config-service";
import { TemplateHotUpdateService } from "./template-hot-update-service";
import { TemplateNetworkHandshakeService } from "./template-network-handshake-service";

/**
 * Template 运行时服务覆盖项。
 * 用于把“配置来源 / 热更执行器 / 握手执行器”收口到单一安装入口。
 */
export interface TemplateRuntimeServiceOverrides {
    /** 自定义启动配置加载器。 */
    bootstrapConfigLoader?: TemplateBootstrapConfigLoader | null;

    /** 自定义热更执行器。 */
    hotUpdateExecutor?: ITemplateHotUpdateExecutor | null;

    /** 自定义握手执行器。 */
    handshakeExecutor?: ITemplateHandshakeExecutor | null;
}

const configuredOverrides: TemplateRuntimeServiceOverrides = {};

/**
 * 配置 template 运行时服务覆盖项。
 * 调用后会立即同步到对应 service，`FrameworkEntry` 启动时也会再次应用一遍。
 */
export function configureTemplateRuntimeServices(overrides: TemplateRuntimeServiceOverrides): void {
    if (Object.prototype.hasOwnProperty.call(overrides, "bootstrapConfigLoader")) {
        configuredOverrides.bootstrapConfigLoader = overrides.bootstrapConfigLoader ?? null;
    }

    if (Object.prototype.hasOwnProperty.call(overrides, "hotUpdateExecutor")) {
        configuredOverrides.hotUpdateExecutor = overrides.hotUpdateExecutor ?? null;
    }

    if (Object.prototype.hasOwnProperty.call(overrides, "handshakeExecutor")) {
        configuredOverrides.handshakeExecutor = overrides.handshakeExecutor ?? null;
    }

    applyConfiguredTemplateRuntimeServices();
}

/** 应用当前已配置的 template 运行时服务。 */
export function applyConfiguredTemplateRuntimeServices(): void {
    if (Object.prototype.hasOwnProperty.call(configuredOverrides, "bootstrapConfigLoader")) {
        TemplateConfigService.setLoader(configuredOverrides.bootstrapConfigLoader ?? null);
    }

    if (Object.prototype.hasOwnProperty.call(configuredOverrides, "hotUpdateExecutor")) {
        TemplateHotUpdateService.setExecutor(configuredOverrides.hotUpdateExecutor ?? null);
    }

    if (Object.prototype.hasOwnProperty.call(configuredOverrides, "handshakeExecutor")) {
        TemplateNetworkHandshakeService.setExecutor(configuredOverrides.handshakeExecutor ?? null);
    }
}

/** 清空 template 运行时服务覆盖项并恢复默认实现。 */
export function resetTemplateRuntimeServices(): void {
    delete configuredOverrides.bootstrapConfigLoader;
    delete configuredOverrides.hotUpdateExecutor;
    delete configuredOverrides.handshakeExecutor;

    TemplateConfigService.setLoader(null);
    TemplateHotUpdateService.setExecutor(null);
    TemplateNetworkHandshakeService.setExecutor(null);
}
