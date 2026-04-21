import type {
    ITemplateBootstrapConfig,
    ITemplateHotUpdateProgress,
    ITemplateHotUpdateResult
} from "./template-bootstrap-config";

/** 示例热更上下文。 */
export interface ITemplateHotUpdateContext {
    /** 启动配置。 */
    config: ITemplateBootstrapConfig;

    /** 热更阶段进度回调。 */
    reportProgress: (progress: ITemplateHotUpdateProgress) => void;
}

/**
 * 示例热更执行器接口。
 * 项目组可以替换默认实现，把 template 级 mock 热更切换成真实下载与清单校验流程。
 */
export interface ITemplateHotUpdateExecutor {
    /** 执行热更检查。 */
    execute(context: ITemplateHotUpdateContext): Promise<ITemplateHotUpdateResult>;
}
