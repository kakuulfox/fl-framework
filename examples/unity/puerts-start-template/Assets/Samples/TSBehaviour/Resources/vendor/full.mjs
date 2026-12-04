import './text-encoding-shim';
import { enableRuntimeProfilerBootstrap } from "./profiler.mjs";
enableRuntimeProfilerBootstrap(true);
export * from "./fl-framework.mjs";
export * as mvvm from "./mvvm.mjs";
export * as protobuf from "./protobuf.mjs";
export * as minigame from "./minigame.mjs";
export * from "./profiler.mjs";
export * from "./hot-update.mjs";
