import type { GodotEntityPrefabRegistry } from "fl-framework";

export const GODOT_PAGE_GROUP_NAME = "Page";
export const GODOT_HUD_GROUP_NAME = "HUD";
export const GODOT_POPUP_GROUP_NAME = "Popup";
export const GODOT_OVERLAY_GROUP_NAME = "Overlay";
export const GODOT_TOAST_GROUP_NAME = "Toast";
export const GODOT_ENTITY_GROUP_NAME = "Entity";

export const GODOT_NETWORK_CHANNEL_ID = 1;
export const GODOT_NETWORK_RPC_TIMEOUT = 10000;

export const GODOT_SPLASH_UI_ID = 2001;
export const GODOT_HOME_UI_ID = 2002;
export const GODOT_PROFILER_UI_ID = 2003;
export const GODOT_GUIDE_UI_ID = 2004;
export const GODOT_LOGIN_UI_ID = 2005;
export const GODOT_LOBBY_UI_ID = 2006;
export const GODOT_PROFILER_PANEL_UI_ID = 2007;

export const GODOT_BOOT_DELAY_SECONDS = 0.25;
export const GODOT_CONFIG_DELAY_SECONDS = 0.2;
export const GODOT_PRELOAD_DELAY_SECONDS = 0.2;

export const GODOT_TEMPLATE_ENTITY_PREFABS: GodotEntityPrefabRegistry = {
    player_main: {
        bundleName: "entity",
        prefabPath: "player/player-main"
    },
    npc_guide: {
        bundleName: "entity",
        prefabPath: "npc/npc-guide"
    }
};
