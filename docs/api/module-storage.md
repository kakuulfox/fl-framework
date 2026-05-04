# Storage Module

`storage` 模块提供框架级分级键值存储能力，适合统一管理全局配置、账号缓存、角色数据、会话状态和项目自定义本地数据。

## 主要类型

- `StorageModule`：分级存储模块入口。
- `StorageScopeType`：内置层级枚举，包含 `Global`、`Account`、`Character`、`Session`、`Custom`。
- `StorageScopeContext`：描述命名空间、账号、角色、会话和自定义分段。
- `IStorageBackend`：宿主存储后端接口。
- `MemoryStorageBackend`：内存后端。
- `BrowserLocalStorageBackend`：浏览器 `localStorage` 后端。
- `HookStorageBackend`：项目侧 hook 后端基类。

## 典型用法

```ts
const storageModule = FLFrameworkLaunch.getModule(StorageModule);
storageModule.setNamespace("godmud2");

storageModule.setString("volume", "80");
storageModule.setString("token", "abc", {
    scope: StorageScopeType.Account,
    accountId: "account-1"
});
storageModule.setJson("position", { x: 1, y: 2 }, {
    scope: StorageScopeType.Character,
    accountId: "account-1",
    roleId: "role-1"
});
```

## 层级约定

- 全局级：不绑定账号或角色。
- 账号级：需要 `accountId`。
- 角色级：需要 `characterId` 或 `roleId`，可选 `accountId` 用于网游账号隔离。
- 会话级：需要 `sessionId`。
- 自定义级：通过 `scope` 和 `segments` 扩展项目分区。

## 适配器后端

- Cocos：`CocosLocalStorageBackend` 默认接入 `sys.localStorage`。
- Godot：`GodotStorageBackend` 通过项目侧 hook 接入。
- Unity：`UnityStorageBackend` 通过项目侧 hook 接入。
