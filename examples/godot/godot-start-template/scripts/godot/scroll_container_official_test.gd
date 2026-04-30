extends Control

# Godot 官方 ScrollContainer 最小用法验证场景。
# 目标：不经过 fl-framework、GodotJS、Profiler 或虚拟列表，只验证原生滚动条拖拽。

var _drag_scroll: ScrollContainer
var _drag_start_y := 0.0
var _drag_start_scroll := 0
var _dragging := false

func _ready() -> void:
    _build_scene()

func _build_scene() -> void:
    var background := ColorRect.new()
    background.name = "Background"
    background.color = Color(0.012, 0.018, 0.028, 1.0)
    background.mouse_filter = Control.MOUSE_FILTER_IGNORE
    _fill(background)
    add_child(background)

    var shell := PanelContainer.new()
    shell.name = "Shell"
    shell.mouse_filter = Control.MOUSE_FILTER_IGNORE
    shell.anchor_left = 0.5
    shell.anchor_top = 0.5
    shell.anchor_right = 0.5
    shell.anchor_bottom = 0.5
    shell.offset_left = -430.0
    shell.offset_top = -280.0
    shell.offset_right = 430.0
    shell.offset_bottom = 280.0
    add_child(shell)

    var margin := MarginContainer.new()
    margin.mouse_filter = Control.MOUSE_FILTER_IGNORE
    margin.add_theme_constant_override("margin_left", 28)
    margin.add_theme_constant_override("margin_top", 24)
    margin.add_theme_constant_override("margin_right", 28)
    margin.add_theme_constant_override("margin_bottom", 24)
    shell.add_child(margin)

    var layout := VBoxContainer.new()
    layout.mouse_filter = Control.MOUSE_FILTER_IGNORE
    layout.add_theme_constant_override("separation", 14)
    margin.add_child(layout)

    var title := Label.new()
    title.mouse_filter = Control.MOUSE_FILTER_IGNORE
    title.text = "Godot ScrollContainer 官方最小测试"
    title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    title.add_theme_font_size_override("font_size", 26)
    layout.add_child(title)

    var hint := Label.new()
    hint.mouse_filter = Control.MOUSE_FILTER_IGNORE
    hint.text = "只使用 ScrollContainer + VBoxContainer + Label。请用鼠标左键拖动右侧滚动条。"
    hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    hint.add_theme_font_size_override("font_size", 15)
    layout.add_child(hint)

    var scroll := ScrollContainer.new()
    scroll.name = "OfficialScrollContainer"
    scroll.mouse_filter = Control.MOUSE_FILTER_STOP
    scroll.custom_minimum_size = Vector2(780, 420)
    scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
    scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
    scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
    scroll.gui_input.connect(_on_scroll_gui_input.bind(scroll))
    layout.add_child(scroll)
    _drag_scroll = scroll

    var list := VBoxContainer.new()
    list.name = "OfficialVBoxContent"
    list.mouse_filter = Control.MOUSE_FILTER_IGNORE
    list.custom_minimum_size = Vector2(740, 80 * 30)
    list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    list.add_theme_constant_override("separation", 6)
    scroll.add_child(list)

    var vbar := scroll.get_v_scroll_bar()
    vbar.mouse_filter = Control.MOUSE_FILTER_STOP
    vbar.custom_minimum_size = Vector2(28, 0)
    vbar.value_changed.connect(_on_scrollbar_value_changed)
    vbar.gui_input.connect(_on_scrollbar_gui_input)

    for index in range(1, 81):
        var row := Label.new()
        row.mouse_filter = Control.MOUSE_FILTER_IGNORE
        row.text = "%02d. 官方布局测试行：ScrollContainer 子节点自然撑高，拖拽滚动条应直接移动内容。" % index
        row.custom_minimum_size = Vector2(740, 24)
        row.add_theme_font_size_override("font_size", 14)
        list.add_child(row)

    call_deferred("_print_scroll_debug", scroll, list, vbar)

func _on_scroll_gui_input(event: InputEvent, scroll: ScrollContainer) -> void:
    if event is InputEventMouseButton:
        print("[scroll-test] ScrollContainer mouse button index=", event.button_index, " pressed=", event.pressed, " scroll_vertical=", scroll.scroll_vertical)
    elif event is InputEventMouseMotion:
        print("[scroll-test] ScrollContainer mouse motion buttons=", event.button_mask, " relative=", event.relative, " scroll_vertical=", scroll.scroll_vertical)

func _on_scrollbar_gui_input(event: InputEvent) -> void:
    if event is InputEventMouseButton:
        print("[scroll-test] VScrollBar mouse button index=", event.button_index, " pressed=", event.pressed)
    elif event is InputEventMouseMotion:
        print("[scroll-test] VScrollBar mouse motion buttons=", event.button_mask, " relative=", event.relative)

func _on_scrollbar_value_changed(value: float) -> void:
    print("[scroll-test] VScrollBar value_changed=", value)

func _input(event: InputEvent) -> void:
    if _drag_scroll == null:
        return

    if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
        if event.pressed and _drag_scroll.get_global_rect().has_point(event.global_position) and not _is_on_scrollbar(event.global_position):
            _drag_start_y = event.global_position.y
            _drag_start_scroll = _drag_scroll.scroll_vertical
            _dragging = false
        elif not event.pressed:
            _dragging = false
    elif event is InputEventMouseMotion and event.button_mask & MOUSE_BUTTON_MASK_LEFT:
        var delta_y: float = event.global_position.y - _drag_start_y
        if abs(delta_y) >= 4.0:
            _dragging = true
        if _dragging:
            _drag_scroll.scroll_vertical = max(0, _drag_start_scroll - int(delta_y))

func _is_on_scrollbar(global_position: Vector2) -> bool:
    var rect := _drag_scroll.get_global_rect()
    return global_position.x >= rect.position.x + rect.size.x - 32.0

func _print_scroll_debug(scroll: ScrollContainer, list: VBoxContainer, vbar: VScrollBar) -> void:
    await get_tree().process_frame
    print("[scroll-test] scroll rect=", scroll.get_global_rect(), " content min=", list.custom_minimum_size, " content combined=", list.get_combined_minimum_size())
    print("[scroll-test] vbar rect=", vbar.get_global_rect(), " visible=", vbar.visible, " min=", vbar.min_value, " max=", vbar.max_value, " page=", vbar.page, " value=", vbar.value)

func _fill(control: Control) -> void:
    control.layout_mode = 1
    control.anchors_preset = PRESET_FULL_RECT
    control.anchor_right = 1.0
    control.anchor_bottom = 1.0
    control.grow_horizontal = Control.GROW_DIRECTION_BOTH
    control.grow_vertical = Control.GROW_DIRECTION_BOTH
