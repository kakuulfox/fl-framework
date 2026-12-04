/**
 * `fl-framework/full` 全量聚合入口（面向桌面端 Steam 或无需分包裁剪的单入口项目）。
 * 构建期在各引擎 profile 下自动重导出对应 profile 的精简主包 + `mvvm` + `protobuf` + `profiler`，并默认开启 Profiler 启动钩子。
 */
import { enableRuntimeProfilerBootstrap } from "./fl-framework.profiler";

enableRuntimeProfilerBootstrap(true);

export * from "../../fl-framework-core";
export * as mvvm from "../../mvvm/index";
export * as protobuf from "../../network/extensions/protobuf/index";
export * as datatable from "../../datatable/index";
export * from "./fl-framework.profiler";
