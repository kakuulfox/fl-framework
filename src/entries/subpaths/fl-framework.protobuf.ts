/**
 * `fl-framework/protobuf` 按需子路径入口。
 * 供使用 Protobuf 协议的项目或子包独立引入，避免未使用 Protobuf 的小游戏携带 `protobufjs`。
 */
export * from "../../network/extensions/protobuf/index";
export * as protobuf from "../../network/extensions/protobuf/index";
