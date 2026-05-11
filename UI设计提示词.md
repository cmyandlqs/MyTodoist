# MyTodoist UI 设计提示词

以下提示词用于生成 `Windows 个人任务与日程管理工具` 的界面参考图。

本轮调整目标：

- 整体风格参考 `Claude / Claude Code` 官方网页与桌面应用的审美气质
- 每一部分都提供 `完整的一键复制提示词`
- 每条提示词都已经内含：
  - 通用风格主提示词
  - 通用负面提示词
  - 页面自身的结构和细节要求

## 1. 风格锚点

本产品的 UI 气质参考以下方向，而不是简单复刻：

- `Claude / Claude Code`：克制、高级、安静、专业，布局理性，强调留白与排版秩序
- `Todoist`：今天视图的任务清单效率感
- `TickTick`：任务与日历并存的产品形态
- `Lark / 飞书`：周视图时间网格的清晰感

需要吸收的 `Claude / Claude Code` 风格特征：

- 高级但不浮夸
- 安静中性色为主，少量柔和强调色
- 信息层级清晰，排版克制
- 真实可落地的软件界面，而不是营销海报
- 面板布局理性，模块感清楚
- 现代感强，但不依赖夸张渐变、玻璃拟态、超大圆角

## 2. 使用说明

建议直接整段复制到 `gpt2image`。

推荐生成顺序：

1. `今天视图`
2. `周视图`
3. `月视图`
4. `提醒弹窗`
5. `应用图标`

---

## 3. 今天视图完整提示词

```text
Design a beautiful, minimal, modern Windows desktop productivity app UI for a personal todo and schedule manager called MyTodoist. The product is for a single user, not for teams. The overall visual language should be inspired by the official Claude and Claude Code desktop app style: calm, premium, restrained, elegant, rational, highly readable, with excellent typography, disciplined spacing, subtle shadows, clean panel structure, and a polished professional desktop-software feeling. Use a light theme with neutral whites, warm grays, soft beige-gray undertones, soft charcoal text, and very limited accent colors such as muted blue for navigation focus, soft green for completed state, and gentle red only for urgency. The layout should feel like a real shipping productivity tool, not a marketing page, not an illustration, not a mobile app. Show realistic Windows desktop app chrome, a slim left sidebar, a large central content area, and a narrow right-side detail panel. Make the interface dense but breathable, practical but refined, with Chinese UI text.

Now design the main "今天" screen of MyTodoist. This is the default homepage. The center panel should focus only on today's todo items. Show a strong page title "今天", the current date and weekday, and a subtle progress summary below the title. Add a quick-add input bar near the top so the user can instantly create a task. The main list should contain realistic Chinese tasks with circular check controls, concise task titles, tiny repeat badges for daily recurring tasks, small priority indicators, and very light dividers between rows. Some tasks should visually imply they were automatically carried forward from previous unfinished days, but the page must still look calm and uncluttered. The right panel should show details of the selected task, including note, repeat rule, reminder, and quick actions. The left sidebar should include navigation items such as 今天, 周视图, 月视图, 已完成, 设置. The whole page should look highly usable, elegant, practical, and quietly premium, with the same mature restraint found in Claude Code and top-tier productivity software.

Avoid mobile UI, avoid glassmorphism overload, avoid oversized cards, avoid hero sections, avoid bright gradient backgrounds, avoid cartoon style, avoid playful illustrations, avoid heavy purple themes, avoid neon colors, avoid excessive rounded corners, avoid clutter, avoid team collaboration elements, avoid chat modules, avoid kanban boards, avoid dark mode for this version, avoid unrealistic futuristic concept art, avoid giant decorative icons, avoid flashy widgets, avoid exaggerated shadows, avoid a marketing landing-page composition, avoid making the task list look like stacked social-media cards.
```

---

## 4. 周视图完整提示词

```text
Design a beautiful, minimal, modern Windows desktop productivity app UI for a personal todo and schedule manager called MyTodoist. The product is for a single user, not for teams. The overall visual language should be inspired by the official Claude and Claude Code desktop app style: calm, premium, restrained, elegant, rational, highly readable, with excellent typography, disciplined spacing, subtle shadows, clean panel structure, and a polished professional desktop-software feeling. Use a light theme with neutral whites, warm grays, soft beige-gray undertones, soft charcoal text, and very limited accent colors such as muted blue for navigation focus, gentle red for important schedule markers, and restrained green only where status meaning is needed. The layout should feel like a real shipping productivity tool, not a marketing page, not an illustration, not a mobile app. Show realistic Windows desktop app chrome, a left navigation zone, a compact left utility panel, and a large main scheduling canvas. Make the interface dense but breathable, practical but refined, with Chinese UI text.

Now design the weekly calendar screen of MyTodoist. This page is for viewing important personal schedules from time to time across the next week. The layout should include a compact mini month calendar on the left, a top toolbar with previous week and next week controls, a clear week range title, and a segmented switch for 日 / 周 / 月 views. The main area should be a precise seven-column weekly time grid from Sunday to Saturday, with a vertical hourly timeline on the left. Add several realistic personal events with visible time ranges, different block lengths, and clean labels in Chinese. The schedule blocks should make it easy to judge which time slots are occupied and which remain free. Show subtle affordances that imply click-to-create and click-to-edit interactions, but do not show drag-and-drop behavior in this first version. The page should feel especially structured, calm, and professional, combining the clarity of Lark-style calendar grids with the restraint and polish of Claude Code's desktop app. It should look realistic, buildable, and suitable for long-term daily use.

Avoid mobile UI, avoid glassmorphism overload, avoid oversized cards, avoid hero sections, avoid bright gradient backgrounds, avoid cartoon style, avoid playful illustrations, avoid heavy purple themes, avoid neon colors, avoid excessive rounded corners, avoid clutter, avoid team collaboration elements, avoid chat modules, avoid kanban boards, avoid dark mode for this version, avoid unrealistic futuristic concept art, avoid messy calendar blocks, avoid thick grid lines, avoid overdesigned widgets, avoid giant floating cards, avoid making the layout look like a consumer social calendar app.
```

---

## 5. 月视图完整提示词

```text
Design a beautiful, minimal, modern Windows desktop productivity app UI for a personal todo and schedule manager called MyTodoist. The product is for a single user, not for teams. The overall visual language should be inspired by the official Claude and Claude Code desktop app style: calm, premium, restrained, elegant, rational, highly readable, with excellent typography, disciplined spacing, subtle shadows, clean panel structure, and a polished professional desktop-software feeling. Use a light theme with neutral whites, warm grays, soft beige-gray undertones, soft charcoal text, and a very restrained accent palette led by muted blue with tiny touches of green or red only for semantic meaning. The layout should feel like a real shipping productivity tool, not a marketing page, not an illustration, not a mobile app. Show realistic Windows desktop app chrome, careful spacing, clear hierarchy, and sensible desktop proportions. Make the interface information-dense but quiet, practical but refined, with Chinese UI text.

Now design the monthly calendar screen of MyTodoist. This page should provide a clean overview of the whole month so the user can quickly understand busy days versus free days. Show a full month grid with a clean top toolbar, month switching arrows, a centered month title, and a segmented switch for 日 / 周 / 月. Each date cell should contain two or three short schedule summaries or task markers in Chinese, and when there are more items, use a compact overflow indicator like '+3'. Some dates should look more crowded than others so the density of the month is immediately visible. Keep each date cell carefully aligned and readable. The whole composition should feel quiet, editorial, efficient, and premium, with the same understated confidence as Claude's product design, while still behaving like a practical everyday planning tool. The interface should feel realistic and easy for engineers to implement.

Avoid mobile UI, avoid glassmorphism overload, avoid oversized cards, avoid hero sections, avoid bright gradient backgrounds, avoid cartoon style, avoid playful illustrations, avoid heavy purple themes, avoid neon colors, avoid excessive rounded corners, avoid clutter, avoid team collaboration elements, avoid chat modules, avoid kanban boards, avoid dark mode for this version, avoid unrealistic futuristic concept art, avoid oversized date numbers, avoid chaotic event stacking, avoid decorative illustrations inside calendar cells, avoid loud color coding, avoid making the screen look like a poster instead of a real application.
```

---

## 6. 提醒弹窗完整提示词

```text
Design a beautiful, minimal, modern Windows desktop productivity app UI for a personal todo and schedule manager called MyTodoist. The product is for a single user, not for teams. The overall visual language should be inspired by the official Claude and Claude Code desktop app style: calm, premium, restrained, elegant, rational, highly readable, with excellent typography, disciplined spacing, subtle shadows, clean panel structure, and a polished professional desktop-software feeling. Use a light theme with neutral whites, warm grays, soft beige-gray undertones, soft charcoal text, and restrained accent colors. The layout should feel like a real shipping productivity tool, not a marketing page, not an illustration, not a mobile app. Make the interface compact, realistic, and consistent with a premium Windows utility.

Now design a reminder popup for MyTodoist. This is a small, lightweight reminder window that appears near the bottom-right corner of the Windows desktop. It should notify the user about an important upcoming schedule item. Show a realistic Chinese event title, the date, weekday, start time and end time, and a reminder label such as '24小时后开始', '6小时后开始', or '1小时后开始'. Add small but clear action buttons like '查看详情' and '关闭', plus a subtle close icon. The popup should feel important but not alarming. It should look native-adjacent to modern Windows desktop software, with crisp typography, compact spacing, restrained use of color, and a highly polished practical appearance. The design should suggest that this popup can stay visible for up to five minutes but can also be manually dismissed. Keep it clean, calm, and premium, closer to Claude's restrained UI sensibility than to a flashy notification card.

Avoid mobile UI, avoid glassmorphism overload, avoid oversized cards, avoid hero sections, avoid bright gradient backgrounds, avoid cartoon style, avoid playful illustrations, avoid heavy purple themes, avoid neon colors, avoid excessive rounded corners, avoid clutter, avoid team collaboration elements, avoid chat modules, avoid kanban boards, avoid dark mode for this version, avoid unrealistic futuristic concept art, avoid oversized warning colors, avoid aggressive alert styling, avoid giant icons, avoid marketing-notification aesthetics, avoid exaggerated animations, avoid making it look like a gaming popup.
```

---

## 7. 如果第一轮出图跑偏，可追加这些修正词

### 如果不够像 Claude / Claude Code 的气质

```text
Make it more restrained, more editorial, more premium, more rational, and closer to the calm desktop-software aesthetic of Claude and Claude Code. Reduce decorative elements and strengthen typography, spacing discipline, and panel hierarchy.
```

### 如果太像移动端

```text
Use more realistic desktop window proportions, multi-column layout, narrower controls, denser information, clearer panel separation, and practical Windows desktop app structure.
```

### 如果太花哨

```text
Reduce gradients, reduce ornament, reduce large cards, reduce visual effects, and make it feel more like a real shipping productivity application used every day by a serious individual user.
```

### 如果周视图不够专业

```text
Make the calendar grid more precise, reduce visual noise, use thinner dividers, improve the time-scale hierarchy, and make schedule occupancy easier to scan at a glance.
```

---

## 8. 应用图标完整提示词

```text
Design a premium desktop app icon for a personal todo and schedule manager called MyTodoist. The icon is for a real Windows productivity application that lives on the desktop, taskbar, tray area, installer, and notification surfaces. The visual direction should be inspired by the calm, premium, restrained aesthetic of Claude and Claude Code: elegant, rational, quiet, refined, modern, professional, minimal, and highly recognizable at small sizes. The icon should feel like serious software used every day, not like a playful consumer app.

Create a square app icon with a softly rounded-corner container. Use a light warm neutral base, subtle depth, crisp edges, and a restrained accent palette. The icon should combine the idea of task management and calendar planning into one simple symbol. Preferred concept: a minimal rounded square or card surface with a subtle check mark integrated into a clean calendar or planner grid motif. The symbol should be geometric, balanced, centered, and readable at 16px, 32px, 64px, and 128px sizes. Keep the shape simple and memorable. The icon should look polished in Windows taskbar and system tray contexts. The overall mood should be premium, mature, quiet, and highly usable.

Use very limited colors: warm off-white, soft stone, muted charcoal, and a restrained desaturated blue accent, with optional tiny soft green only if needed. Keep contrast strong enough for small-size recognition. Make the icon look like a shipping software product icon, not a concept illustration. No text, no letters, no brand initials unless absolutely unavoidable. No busy details. No complicated multi-object scene. No mascot. No 3D toy feeling.

Generate on a clean neutral background and keep the icon centered with comfortable padding so it can be cropped into Windows .ico sizes cleanly.

Avoid cartoon style, avoid neon colors, avoid glossy mobile-app style, avoid oversized gradients, avoid purple-heavy themes, avoid gaming icon aesthetics, avoid mascots, avoid emojis, avoid heavy skeuomorphism, avoid excessive shadows, avoid tiny unreadable details, avoid handwriting motifs, avoid social-media style stickers, avoid clutter, avoid bright warning red, avoid dark cyberpunk style, avoid overdecorated calendar pages, avoid letters M or T as the main concept.
```

### 图标出图建议

- 建议先生成 `1024x1024`
- 构图尽量居中，四周保留安全留白
- 如果第一轮太花，可以追加下面这句：

```text
Make it more restrained, flatter, cleaner, and more recognizable at tiny Windows tray sizes. Reduce decoration and strengthen the core symbol.
```
