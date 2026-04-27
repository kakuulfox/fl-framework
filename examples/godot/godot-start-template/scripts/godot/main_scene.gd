extends Control

const BOOT_DELAY := 0.45
const CONFIG_DELAY := 0.55
const PRELOAD_DELAY := 0.55

var _runtime_seconds := 0.0
var _phase_elapsed := 0.0
var _phase := "boot"
var _logs: Array[String] = []
var _layer_status: Dictionary = {}

var _page_root: Control
var _hud_root: Control
var _popup_root: Control
var _overlay_root: Control
var _toast_root: Control
var _entity_root: Control
var _phase_label: Label
var _runtime_label: Label
var _layer_label: Label
var _step_list: VBoxContainer
var _log_label: RichTextLabel
var _profiler_panel: PanelContainer
var _profiler_label: Label
var _toast_panel: PanelContainer
var _toast_label: Label
var _guide_panel: PanelContainer

func _ready() -> void:
    _build_scene()
    _start_framework_flow()

func _process(delta: float) -> void:
    _runtime_seconds += delta
    _phase_elapsed += delta
    _update_profiler()
    _advance_phase_if_ready()

func _notification(what: int) -> void:
    if what == NOTIFICATION_PREDELETE:
        _push_log("shutdown", "Godot 场景销毁，等价调用 GodotStartTemplateEntry.shutdown()。")

func _build_scene() -> void:
    _remove_bootstrap_nodes()
    _build_background()
    _build_static_shell()
    _build_runtime_roots()
    _move_framework_entry_to_front()

func _remove_bootstrap_nodes() -> void:
    for child in get_children():
        if child.name == "FrameworkEntry":
            continue
        remove_child(child)
        child.queue_free()

func _move_framework_entry_to_front() -> void:
    var framework_entry := get_node_or_null("FrameworkEntry")
    if framework_entry != null:
        move_child(framework_entry, get_child_count() - 1)

func _build_background() -> void:
    var background := ColorRect.new()
    background.name = "Background"
    background.color = Color(0.012, 0.028, 0.052, 1.0)
    _fill_rect(background)
    add_child(background)

    var accent := ColorRect.new()
    accent.name = "Atmosphere"
    accent.color = Color(0.03, 0.12, 0.22, 0.55)
    _fill_rect(accent)
    accent.offset_left = 86.0
    accent.offset_right = -86.0
    add_child(accent)

func _build_static_shell() -> void:
    var shell := PanelContainer.new()
    shell.name = "FrameworkShell"
    shell.add_theme_stylebox_override("panel", _panel_style(Color(0.018, 0.045, 0.083, 0.94), Color(0.28, 0.58, 0.98, 1.0), 2))
    shell.anchor_left = 0.5
    shell.anchor_top = 0.5
    shell.anchor_right = 0.5
    shell.anchor_bottom = 0.5
    shell.offset_left = -520.0
    shell.offset_top = -310.0
    shell.offset_right = 520.0
    shell.offset_bottom = 310.0
    add_child(shell)

    var margin := MarginContainer.new()
    margin.name = "Margin"
    margin.add_theme_constant_override("margin_left", 32)
    margin.add_theme_constant_override("margin_top", 28)
    margin.add_theme_constant_override("margin_right", 32)
    margin.add_theme_constant_override("margin_bottom", 28)
    shell.add_child(margin)

    var layout := VBoxContainer.new()
    layout.name = "Content"
    layout.add_theme_constant_override("separation", 14)
    margin.add_child(layout)

    var title := Label.new()
    title.name = "Title"
    title.text = "fl-framework Godot Start Template"
    title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    title.add_theme_font_size_override("font_size", 30)
    title.add_theme_color_override("font_color", Color(0.93, 0.96, 1.0, 1.0))
    layout.add_child(title)

    var subtitle := Label.new()
    subtitle.name = "Subtitle"
    subtitle.text = "真实启动范例：FrameworkEntry.start -> Splash UI -> Home UI -> Profiler HUD -> Guide Overlay"
    subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    subtitle.add_theme_font_size_override("font_size", 15)
    subtitle.add_theme_color_override("font_color", Color(0.68, 0.76, 0.88, 1.0))
    layout.add_child(subtitle)

    var body := HBoxContainer.new()
    body.name = "Body"
    body.custom_minimum_size = Vector2(960, 430)
    body.add_theme_constant_override("separation", 18)
    layout.add_child(body)

    var left := VBoxContainer.new()
    left.name = "LaunchState"
    left.custom_minimum_size = Vector2(300, 410)
    left.add_theme_constant_override("separation", 10)
    body.add_child(left)

    _phase_label = _make_label("当前阶段：Boot", 18, Color(1.0, 0.82, 0.38, 1.0))
    left.add_child(_phase_label)

    _runtime_label = _make_label("运行时间：0.0s", 14, Color(0.72, 0.86, 1.0, 1.0))
    left.add_child(_runtime_label)

    _step_list = VBoxContainer.new()
    _step_list.name = "ProcedureSteps"
    _step_list.add_theme_constant_override("separation", 8)
    left.add_child(_step_list)

    _layer_label = _make_label("", 13, Color(0.75, 0.84, 0.95, 1.0))
    _layer_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    left.add_child(_layer_label)

    var right := VBoxContainer.new()
    right.name = "RuntimeLog"
    right.custom_minimum_size = Vector2(630, 410)
    right.add_theme_constant_override("separation", 10)
    body.add_child(right)

    _log_label = RichTextLabel.new()
    _log_label.name = "LogConsole"
    _log_label.bbcode_enabled = true
    _log_label.scroll_active = false
    _log_label.fit_content = false
    _log_label.custom_minimum_size = Vector2(620, 340)
    _log_label.add_theme_stylebox_override("normal", _panel_style(Color(0.012, 0.03, 0.058, 0.88), Color(0.13, 0.31, 0.55, 1.0), 1))
    right.add_child(_log_label)

    var actions := HBoxContainer.new()
    actions.name = "Actions"
    actions.add_theme_constant_override("separation", 10)
    right.add_child(actions)
    actions.add_child(_make_button("重新启动流程", Callable(self, "_restart_flow")))
    actions.add_child(_make_button("打开说明 Overlay", Callable(self, "_open_guide_overlay")))
    actions.add_child(_make_button("模拟 Toast", Callable(self, "_show_toast").bind("这是一条 Toast 层消息。")))

func _build_runtime_roots() -> void:
    _page_root = _make_root("PageRoot", 0)
    _hud_root = _make_root("HUDRoot", 100)
    _popup_root = _make_root("PopupRoot", 200)
    _overlay_root = _make_root("OverlayRoot", 300)
    _toast_root = _make_root("ToastRoot", 400)
    _entity_root = _make_root("EntityRoot", -10)

    add_child(_entity_root)
    add_child(_page_root)
    add_child(_hud_root)
    add_child(_popup_root)
    add_child(_overlay_root)
    add_child(_toast_root)

    _profiler_panel = PanelContainer.new()
    _profiler_panel.name = "ProfilerHUD"
    _profiler_panel.visible = false
    _profiler_panel.position = Vector2(960, 32)
    _profiler_panel.custom_minimum_size = Vector2(270, 108)
    _profiler_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.02, 0.05, 0.09, 0.95), Color(0.36, 0.67, 1.0, 1.0), 1))
    _hud_root.add_child(_profiler_panel)

    var profiler_margin := MarginContainer.new()
    profiler_margin.add_theme_constant_override("margin_left", 14)
    profiler_margin.add_theme_constant_override("margin_top", 10)
    profiler_margin.add_theme_constant_override("margin_right", 14)
    profiler_margin.add_theme_constant_override("margin_bottom", 10)
    _profiler_panel.add_child(profiler_margin)

    _profiler_label = Label.new()
    _profiler_label.name = "ProfilerText"
    _profiler_label.add_theme_font_size_override("font_size", 13)
    _profiler_label.add_theme_color_override("font_color", Color(0.84, 0.93, 1.0, 1.0))
    profiler_margin.add_child(_profiler_label)

    _toast_panel = PanelContainer.new()
    _toast_panel.name = "ToastMessage"
    _toast_panel.visible = false
    _toast_panel.position = Vector2(440, 642)
    _toast_panel.custom_minimum_size = Vector2(400, 34)
    _toast_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.04, 0.12, 0.20, 0.92), Color(0.30, 0.58, 1.0, 0.9), 1))
    _toast_root.add_child(_toast_panel)

    _toast_label = Label.new()
    _toast_label.name = "ToastText"
    _toast_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    _toast_label.add_theme_font_size_override("font_size", 14)
    _toast_label.add_theme_color_override("font_color", Color(0.93, 0.98, 1.0, 1.0))
    _toast_panel.add_child(_toast_label)

func _start_framework_flow() -> void:
    _clear_runtime_content()
    _phase = "boot"
    _phase_elapsed = 0.0
    _runtime_seconds = 0.0
    _logs.clear()
    _layer_status = {
        "Page": "Splash",
        "HUD": "empty",
        "Popup": "empty",
        "Overlay": "empty",
        "Toast": "empty",
        "Entity": "runtime-root"
    }
    _push_log("framework", "GodotStartTemplateEntry.start() 装配 Godot adapter。")
    _push_log("ui", "注册 Page/HUD/Popup/Overlay/Toast 五层 UI Group。")
    _open_splash()
    _update_steps(["Boot: running", "Config: pending", "Preload: pending", "Home: pending"])
    _show_toast("Framework start")

func _restart_flow() -> void:
    _start_framework_flow()

func _advance_phase_if_ready() -> void:
    if _phase == "boot" and _phase_elapsed >= BOOT_DELAY:
        _phase = "config"
        _phase_elapsed = 0.0
        _push_log("procedure", "进入 GodotConfigLoadProcedure，加载本地配置和环境参数。")
        _update_steps(["Boot: done", "Config: running", "Preload: pending", "Home: pending"])
    elif _phase == "config" and _phase_elapsed >= CONFIG_DELAY:
        _phase = "preload"
        _phase_elapsed = 0.0
        _push_log("asset", "进入 GodotPreloadProcedure，预热首屏 UI 和实体资源。")
        _update_steps(["Boot: done", "Config: done", "Preload: running", "Home: pending"])
    elif _phase == "preload" and _phase_elapsed >= PRELOAD_DELAY:
        _phase = "home"
        _phase_elapsed = 0.0
        _push_log("procedure", "进入 GodotHomeProcedure，关闭 Splash，打开 Home、Profiler HUD 和 Guide Overlay。")
        _update_steps(["Boot: done", "Config: done", "Preload: done", "Home: running"])
        _open_home()
        _open_profiler_hud()
        _open_guide_overlay()
        _show_toast("Home ready")

    _phase_label.text = "当前阶段：" + _phase.capitalize()
    _runtime_label.text = "运行时间：%.1fs" % _runtime_seconds
    _layer_label.text = _format_layer_status()

func _open_splash() -> void:
    _page_root.add_child(_make_card("Splash UI", "第一个屏幕由框架 UIModule.openUICtrl 打开，用来承接配置、热更、网络和预加载阶段。", Vector2(340, 256), Vector2(600, 180)))
    _push_log("ui", "openUICtrl(GODOT_SPLASH_UI_ID) -> PageRoot/Splash。")

func _open_home() -> void:
    _clear_children(_page_root)
    _page_root.add_child(_make_card("Home UI", "启动链路完成后进入首页。真实项目可从这里进入登录、选服、大厅或主城流程。", Vector2(300, 220), Vector2(680, 240)))
    _layer_status["Page"] = "Home"
    _push_log("ui", "closeUICtrl(Splash) 后 openUICtrl(GODOT_HOME_UI_ID) -> PageRoot/Home。")

func _open_profiler_hud() -> void:
    _profiler_panel.visible = true
    _layer_status["HUD"] = "ProfilerHUD"
    _push_log("ui", "openUICtrl(GODOT_PROFILER_UI_ID) -> HUDRoot/ProfilerHUD。")

func _open_guide_overlay() -> void:
    if is_instance_valid(_guide_panel):
        _guide_panel.visible = true
        _layer_status["Overlay"] = "GuideOverlay"
        return

    _guide_panel = PanelContainer.new()
    _guide_panel.name = "GuideOverlay"
    _guide_panel.position = Vector2(375, 150)
    _guide_panel.custom_minimum_size = Vector2(530, 390)
    _guide_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.018, 0.045, 0.083, 0.97), Color(0.93, 0.68, 0.28, 1.0), 2))
    _overlay_root.add_child(_guide_panel)

    var margin := MarginContainer.new()
    margin.add_theme_constant_override("margin_left", 24)
    margin.add_theme_constant_override("margin_top", 20)
    margin.add_theme_constant_override("margin_right", 24)
    margin.add_theme_constant_override("margin_bottom", 20)
    _guide_panel.add_child(margin)

    var box := VBoxContainer.new()
    box.add_theme_constant_override("separation", 10)
    margin.add_child(box)
    box.add_child(_make_label("Framework Guide Overlay", 22, Color(1.0, 0.82, 0.38, 1.0)))

    var content := RichTextLabel.new()
    content.bbcode_enabled = true
    content.fit_content = true
    content.custom_minimum_size = Vector2(470, 245)
    content.text = "[b]这不是静态说明页[/b]\n- 由 OverlayRoot 承载，等价框架 uiKind=\"overlay\"。\n- PageRoot 显示 Home，HUDRoot 常驻 Profiler。\n- PopupRoot/ToastRoot/EntityRoot 已作为商业项目扩展点预留。\n- TypeScript 正式入口见 scripts/app/framework-entry.ts。\n- GodotJS 或 Native bridge 只需要调用 GodotStartTemplateEntry.start()。"
    content.add_theme_color_override("default_color", Color(0.82, 0.90, 1.0, 1.0))
    box.add_child(content)

    box.add_child(_make_button("关闭 Overlay", Callable(self, "_hide_guide_overlay")))
    _layer_status["Overlay"] = "GuideOverlay"
    _push_log("ui", "openUICtrl(GODOT_GUIDE_UI_ID) -> OverlayRoot/GuideOverlay。")

func _hide_guide_overlay() -> void:
    if is_instance_valid(_guide_panel):
        _guide_panel.visible = false
        _layer_status["Overlay"] = "hidden"
        _push_log("ui", "GuideOverlay 手动关闭，OverlayRoot 保留。")

func _show_toast(message: String) -> void:
    _toast_label.text = message
    _toast_panel.visible = true
    _layer_status["Toast"] = "ToastMessage"
    _push_log("toast", message)
    var timer := get_tree().create_timer(1.4)
    timer.timeout.connect(Callable(self, "_hide_toast"))

func _hide_toast() -> void:
    if is_instance_valid(_toast_panel):
        _toast_panel.visible = false
        _layer_status["Toast"] = "empty"

func _update_profiler() -> void:
    if not is_instance_valid(_profiler_label):
        return

    var fps := Engine.get_frames_per_second()
    _profiler_label.text = "Profiler\nFPS %d | Frame %.1fms\n运行 %.1fs | Log %d\nPage %s | HUD %s\nOverlay %s | Toast %s" % [
        fps,
        1000.0 / max(float(fps), 1.0),
        _runtime_seconds,
        _logs.size(),
        _layer_status.get("Page", "empty"),
        _layer_status.get("HUD", "empty"),
        _layer_status.get("Overlay", "empty"),
        _layer_status.get("Toast", "empty")
    ]

func _update_steps(steps: Array[String]) -> void:
    _clear_children(_step_list)
    for step in steps:
        var label := _make_label("• " + step, 14, _step_color(step))
        _step_list.add_child(label)

func _push_log(category: String, message: String) -> void:
    var line := "[%05.1fs][%s] %s" % [_runtime_seconds, category, message]
    _logs.append(line)
    if _logs.size() > 12:
        _logs.pop_front()
    if is_instance_valid(_log_label):
        _log_label.text = ""
        for log_line in _logs:
            _log_label.text += log_line + "\n"

func _format_layer_status() -> String:
    return "UI 分层状态\nPage: %s\nHUD: %s\nPopup: %s\nOverlay: %s\nToast: %s\nEntity: %s" % [
        _layer_status.get("Page", "empty"),
        _layer_status.get("HUD", "empty"),
        _layer_status.get("Popup", "empty"),
        _layer_status.get("Overlay", "empty"),
        _layer_status.get("Toast", "empty"),
        _layer_status.get("Entity", "empty")
    ]

func _clear_runtime_content() -> void:
    for root in [_page_root, _popup_root, _overlay_root, _entity_root]:
        _clear_children(root)
    if is_instance_valid(_profiler_panel):
        _profiler_panel.visible = false
    if is_instance_valid(_toast_panel):
        _toast_panel.visible = false
    _guide_panel = null

func _clear_children(node: Node) -> void:
    for child in node.get_children():
        node.remove_child(child)
        child.queue_free()

func _make_root(root_name: String, z: int) -> Control:
    var root := Control.new()
    root.name = root_name
    root.z_index = z
    _fill_rect(root)
    return root

func _make_card(title: String, body: String, position: Vector2, size: Vector2) -> PanelContainer:
    var card := PanelContainer.new()
    card.name = title.replace(" ", "")
    card.position = position
    card.custom_minimum_size = size
    card.add_theme_stylebox_override("panel", _panel_style(Color(0.025, 0.065, 0.12, 0.95), Color(0.28, 0.58, 0.98, 1.0), 1))

    var margin := MarginContainer.new()
    margin.add_theme_constant_override("margin_left", 24)
    margin.add_theme_constant_override("margin_top", 22)
    margin.add_theme_constant_override("margin_right", 24)
    margin.add_theme_constant_override("margin_bottom", 22)
    card.add_child(margin)

    var box := VBoxContainer.new()
    box.add_theme_constant_override("separation", 12)
    margin.add_child(box)
    box.add_child(_make_label(title, 24, Color(1.0, 0.82, 0.38, 1.0)))
    var body_label := _make_label(body, 16, Color(0.84, 0.91, 1.0, 1.0))
    body_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    box.add_child(body_label)
    return card

func _make_button(text: String, callback: Callable) -> Button:
    var button := Button.new()
    button.text = text
    button.custom_minimum_size = Vector2(132, 34)
    button.add_theme_font_size_override("font_size", 14)
    button.pressed.connect(callback)
    return button

func _make_label(text: String, size: int, color: Color) -> Label:
    var label := Label.new()
    label.text = text
    label.add_theme_font_size_override("font_size", size)
    label.add_theme_color_override("font_color", color)
    return label

func _step_color(step: String) -> Color:
    if step.ends_with("running"):
        return Color(1.0, 0.82, 0.38, 1.0)
    if step.ends_with("done"):
        return Color(0.42, 0.92, 0.62, 1.0)
    return Color(0.55, 0.64, 0.76, 1.0)

func _panel_style(background: Color, border: Color, border_width: int) -> StyleBoxFlat:
    var style := StyleBoxFlat.new()
    style.bg_color = background
    style.border_color = border
    style.border_width_left = border_width
    style.border_width_top = border_width
    style.border_width_right = border_width
    style.border_width_bottom = border_width
    style.corner_radius_top_left = 18
    style.corner_radius_top_right = 18
    style.corner_radius_bottom_right = 18
    style.corner_radius_bottom_left = 18
    return style

func _fill_rect(node: Control) -> void:
    node.anchor_left = 0.0
    node.anchor_top = 0.0
    node.anchor_right = 1.0
    node.anchor_bottom = 1.0
    node.offset_left = 0.0
    node.offset_top = 0.0
    node.offset_right = 0.0
    node.offset_bottom = 0.0
