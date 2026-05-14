# UI 重构文档 — MyTodoist Visual & Interaction Redesign

## 问题与改进方案

### 1. 整体视觉风格

| 问题 | 当前 | 改进方案 |
|------|------|---------|
| 背景色偏冷 | `#f7f5f1` 偏灰 | 改为暖米色 `#F7F5EF`，主卡片 `#FFFEFA` |
| 阴影偏重 | `0 8px 24px rgba(0,0,0,0.03)` | 改为 `0 2px 12px rgba(15,23,42,0.04)` |
| 边框偏深 | `rgba(32,36,43,0.08)` | 改为 `rgba(15,23,42,0.06)` |
| 分割线偏重 | `rgba(32,36,43,0.06)` | 改为 `rgba(15,23,42,0.05)` |
| 全局圆角偏大 | `--radius-shell: 24px` | 保持或微调，保持层级分明 |

**Design Tokens 方案**：
```css
--bg-app: #F7F5EF;
--bg-surface: #FFFEFA;
--bg-surface-muted: #F3F0E8;
--bg-nav: #F0EDE5;
--border-subtle: rgba(15,23,42,0.07);
--border-soft: rgba(15,23,42,0.04);
--text-primary: #1C1E23;
--text-secondary: #5C6170;
--text-muted: #969AA6;
--accent: #5B6B8A;
--accent-soft: rgba(91,107,138,0.10);
--danger: #B86B66;
--success: #5E8B6A;
--radius-lg: 22px;
--radius-md: 14px;
--radius-sm: 10px;
--radius-pill: 999px;
--shadow-soft: 0 2px 12px rgba(15,23,42,0.04);
--shadow-drawer: 0 8px 32px rgba(15,23,42,0.08);
```

---

### 2. 字体和字号层级

| 位置 | 当前字号 | 目标字号 | 当前 weight | 目标 weight |
|------|---------|---------|------------|------------|
| 页面主标题（今天、设置） | 46px / 32px | 30-32px | 700 | 700 |
| 周视图日期范围 | 18px | 22-24px | 650 | 700 |
| 卡片标题 | 20px | 16-18px | 650 | 600 |
| 导航文字 | 14px | 14px | 500 | 500 |
| 正文 | 15px | 14px | 400-500 | 400 |
| 辅助文字 | 12-13px | 12-13px | 400 | 400 |
| 按钮文字 | 13px | 13px | 550 | 500 |
| 输入框 | 14px | 14px | 400 | 400 |

字体栈：`Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif`

---

### 3. 周视图布局（核心问题）

**当前问题**：点击创建日程后右侧面板硬挤压主日历，标题换行，日期列变窄。

**改进方案**：
- 周视图三段布局：sidebar(240px) + calendar(minmax(600px, 1fr)) + drawer(380px)
- 日历主体设置 `min-width: 580px`，在空间不足时 drawer 改为 `position: fixed` overlay
- drawer 宽度 380px，右侧贴边，带 `--shadow-drawer` 和左侧浅边框
- drawer 进入动画：`translateX(16px) → 0, opacity: 0 → 1, 200ms ease-out`
- drawer 关闭动画：`translateX(0) → 16px, opacity: 1 → 0, 160ms ease-in`
- 日历主体不被压窄，drawer 覆盖其上，背景加淡灰色遮罩（`rgba(15,23,42,0.03)`）
- 周视图日期范围必须单行，使用 `clamp()` 或压缩间距

---

### 4. 周视图日历网格

| 问题 | 改进方案 |
|------|---------|
| 网格线太明显 | 改为 `rgba(15,23,42,0.04)`，小时线更淡 |
| 时间轴字号偏大 | 改为 10px，颜色 `--text-muted` |
| 今天高亮太重 | 改为 `rgba(91,107,138,0.08)` 淡蓝灰背景 |
| 每列都有"点击创建"虚线按钮 | 默认隐藏，hover 日期列时显示淡 + 按钮 |
| 日期头部边框太重 | 去掉头部下边框，改用底部极淡分隔 |

**创建入口改进**：
- 日期列默认无"点击创建日程"文字
- hover 日期列时显示淡蓝色小 "+" 按钮（`opacity: 0 → 0.6, 120ms`）
- 点击整个日期列触发创建，避免每个时间槽都有按钮

---

### 5. 今日页优化

| 问题 | 改进方案 |
|------|---------|
| 主标题 46px 过大 | 改为 30px |
| 顶部信息区太松散 | 压缩间距，总高度减少 |
| 输入框高度 | 控制在 44px |
| Filter pill | 更轻的样式，背景柔和 |
| 空状态太简单 | 改为浅图标 + 温和文字 |

---

### 6. 设置页优化

**当前问题**：卡片过大，内容稀疏。

**改进方案**：
- 改用 list row 样式，每行高度 ~60px
- 标题"设置"降低到 28px
- 内容区限制宽度 900px
- Toggle 缩小到 40x22px，颜色 `--accent`
- 提醒规则 pill 更轻：`background: rgba(91,107,138,0.08)`
- 右上角"本地桌面应用"改为 subtle badge

---

### 7. 左侧导航栏

| 问题 | 改进方案 |
|------|---------|
| 背景偏灰 | 改为 `--bg-nav: #F0EDE5` |
| 当前选中项不够柔和 | `background: rgba(91,107,138,0.10), border: 1px solid rgba(91,107,138,0.12)` |
| nav item 高度 | 42-46px |
| 图标偏大 | 18px（原 20px） |

**专注时间卡片**：
- 高度 56-60px，更紧凑
- 背景 `#F5F2EC`，边框 `--border-soft`
- "专注时间" 11px `--text-muted`
- "25 分钟" 18px `--text-primary` font-weight 600
- 右侧可加小圆点或细进度条（可选）

---

### 8. 动效系统

| 动效 | 参数 | 说明 |
|------|------|------|
| 页面切换 | `opacity 0→1, translateY(4px→0), 180ms ease-out` | 淡入上移 |
| drawer 进入 | `translateX(16px→0), opacity 0→1, 200ms ease-out` | 右侧滑入 |
| drawer 关闭 | `translateX(0→16px), opacity 1→0, 160ms ease-in` | 右侧滑出 |
| 按钮 hover | `background 120ms, border-color 120ms` | 柔和过渡 |
| 卡片 hover | `border-color 140ms` | 极轻变化 |
| 输入框 focus | `border-color: rgba(91,107,138,0.30), box-shadow: 0 0 0 3px rgba(91,107,138,0.06)` | 柔和 ring |
| 新任务出现 | `opacity 0→1, scale(0.98→1), 160ms ease-out` | 微缩放淡入 |
| 任务行 hover | `background 120ms` | 柔和背景变化 |

---

### 9. 验收标准

1. 整体风格接近 Claude App：柔和、克制、高级、安静
2. 字体不再过大，桌面端信息密度合理
3. 周视图打开"创建日程"后日历不被挤压，标题不换行
4. 右侧创建面板具有 drawer 滑入动画
5. 日历网格更轻，创建按钮视觉噪音明显减少
6. 设置页更紧凑，list row 样式
7. 左侧导航和专注时间小组件更统一
8. 所有微动效细腻自然，不弹跳