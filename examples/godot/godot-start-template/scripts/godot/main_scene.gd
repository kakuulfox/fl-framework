extends Control

var _godotjs_mode := false

func _ready() -> void:
    _godotjs_mode = get_node_or_null("FrameworkEntry") != null
    if _godotjs_mode:
        _build_godotjs_host_scene()
        set_process(false)
        return

    _build_fallback_scene()
    set_process(false)

func _notification(what: int) -> void:
    if what == NOTIFICATION_PREDELETE and not _godotjs_mode:
        print("[fl-framework][godot-start-template] Godot fallback host shutdown.")

func _build_godotjs_host_scene() -> void:
    _clear_scene_except_framework_entry()
    _build_background()
    _move_framework_entry_to_front()

func _build_fallback_scene() -> void:
    _clear_scene_except_framework_entry()
    _build_background()
    _build_fallback_panel()

func _clear_scene_except_framework_entry() -> void:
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
    move_child(background, 0)

    var atmosphere := ColorRect.new()
    atmosphere.name = "Atmosphere"
    atmosphere.color = Color(0.025, 0.095, 0.17, 0.58)
    _fill_rect(atmosphere)
    atmosphere.offset_left = 86.0
    atmosphere.offset_right = -86.0
    add_child(atmosphere)
    move_child(atmosphere, 1)

func _build_fallback_panel() -> void:
    var shell := PanelContainer.new()
    shell.name = "FallbackShell"
    shell.anchor_left = 0.5
    shell.anchor_top = 0.5
    shell.anchor_right = 0.5
    shell.anchor_bottom = 0.5
    shell.offset_left = -430.0
    shell.offset_top = -230.0
    shell.offset_right = 430.0
    shell.offset_bottom = 230.0
    shell.add_theme_stylebox_override("panel", _panel_style(Color(0.018, 0.045, 0.083, 0.94), Color(0.28, 0.58, 0.98, 1.0), 2))
    add_child(shell)

    var margin := MarginContainer.new()
    margin.add_theme_constant_override("margin_left", 36)
    margin.add_theme_constant_override("margin_top", 30)
    margin.add_theme_constant_override("margin_right", 36)
    margin.add_theme_constant_override("margin_bottom", 30)
    shell.add_child(margin)

    var layout := VBoxContainer.new()
    layout.add_theme_constant_override("separation", 16)
    margin.add_child(layout)

    var title := _make_label("fl-framework Godot Start Template", 30, Color(0.93, 0.96, 1.0, 1.0))
    title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    layout.add_child(title)

    var subtitle := _make_label("未检测到 GodotJS FrameworkEntry，当前显示原生兜底页。", 16, Color(0.70, 0.80, 0.92, 1.0))
    subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    layout.add_child(subtitle)

    var body := _make_label("标准商业接入应由 FrameworkEntry.start() 启动框架，再通过 UIModule 打开 Splash、Home、Profiler HUD 和 Guide Overlay。\n\n如果你看到了这个兜底页，请检查 main.tscn 是否仍挂载 FrameworkEntry 节点，以及 GodotJS 插件是否完成 Install Project Files。", 16, Color(0.86, 0.93, 1.0, 1.0))
    body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    body.custom_minimum_size = Vector2(760, 220)
    layout.add_child(body)

func _fill_rect(control: Control) -> void:
    control.layout_mode = 1
    control.anchors_preset = PRESET_FULL_RECT
    control.anchor_left = 0.0
    control.anchor_top = 0.0
    control.anchor_right = 1.0
    control.anchor_bottom = 1.0
    control.grow_horizontal = Control.GROW_DIRECTION_BOTH
    control.grow_vertical = Control.GROW_DIRECTION_BOTH

func _make_label(text: String, font_size: int, color: Color) -> Label:
    var label := Label.new()
    label.text = text
    label.add_theme_font_size_override("font_size", font_size)
    label.add_theme_color_override("font_color", color)
    return label

func _panel_style(fill: Color, border: Color, border_width: int) -> StyleBoxFlat:
    var style := StyleBoxFlat.new()
    style.bg_color = fill
    style.border_color = border
    style.set_border_width_all(border_width)
    style.set_corner_radius_all(22)
    return style
