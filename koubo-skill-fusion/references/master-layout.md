# 主合成版式、spec.json 与验收表

## 版式（1080×1440）
| 区域 | 位置 | 内容 |
|---|---|---|
| 顶栏 | y 34–130 | 系列名（小字）· 第 N 章 + 章名（大字）· 右侧 5 段进度条 + "N / 5" |
| 展板 | x 40, y 172, 1000×900, 圆角 30 | skill 镜头（裁掉底部 190 px 后居中完整显示，背后是同画面的模糊放大版）、资料卡、配图卡、印章、章节卡 |
| 人像卡 | x 44, y 1100, 宽 240（3:4 竖），白边 + 章节色描边 | 原片画中画实时裁切，全程在场；结尾放大到中央（宽 560） |
| 字幕胶囊 | x 312, y 1188, 728×127, 黑底圆角 | 原片烧录字幕条实时裁切 |
| 下一章预告 | 字幕下方 | "下一章 · 章名" |
| 背景 | 全屏 | 每章底色（淡），右下巨大半透明章节号 |

章节卡：每章开头从展板右侧划入（0.35 s），停 1.4 s，向左划出；内容"第 N 章 / 共 5 章 · 大号 0N · 章名 · 副标题"。

## spec.json 字段
```jsonc
{
  "series": "一天拆解一个 AI 落地场景", "topic": "预测性维护",
  "keywords": ["…"],                     // capwise：字幕里要标黄的词
  "source_note": "画面：…（录屏）",        // 可选，展板下方小字
  "input": { "mode": "burned", "src": { "file": "src.mp4", "w": 830, "h": 1080 },
             "faceRect": [49, 399, 222, 292], "captionRect": [70, 775, 690, 120], "boardRect": [70, 66, 690, 322] },
  // 或 { "mode": "capwise", "camera": { "w": 1280, "h": 720, "rect": [370, 0, 540, 720] }, "display": { "w": 1154, "h": 1018 } }
  "duration": 303.03,
  "chapters": [ { "at": 0, "title": "…", "sub": "…", "bg": "#f4efe6", "acc": "#c8443a" } ],
  "cards": [
    { "type": "video", "at": 0, "until": 13.55, "file": "A.mp4" },                                  // skill 镜头，铺满展板
    { "type": "video", "at": 54.26, "until": 85.05, "file": "E.mp4", "offset": 1.0, "cropBottom": 230 },
    { "type": "video", "at": 85.05, "until": 100.57, "file": "F.mp4", "w": 1440, "h": 1080 },       // 横版镜头
    { "type": "quote", "pos": "top", "at": 23.6, "until": 28, "org": "…", "date": "…", "zh": "…", "en": "…", "url": "…", "acc": "#c8443a" },
    { "type": "shot", "pos": "bottom", "at": 115.4, "until": 122.4, "src": "pages/x.png", "ratio": 0.4667, "label": "…" },
    { "type": "photo", "at": 160.6, "until": 164.8, "src": "img/x.jpg", "title": "…", "credit": "…", "corner": "top-left" },
    { "type": "stamp", "pos": "top", "at": 52.2, "until": 54.26, "title": "成本逻辑：正 ✓" },
    { "type": "doubts", "at": 145, "until": 159.8, "title": "…", "items": [ { "at": 145, "text": "…" } ] },
    { "type": "stat", "at": 0, "until": 4, "title": "…", "big": "90%", "note": "…" },
    { "type": "chips", "at": 0, "until": 4, "title": "…", "items": ["…", "…"] },
    { "type": "list", "at": 0, "until": 4, "title": "…", "items": ["…"] }
  ],
  "ending": { "at": 292.94, "title": "…", "chips": ["又懂商业", "又懂技术", "也懂落地"], "sources": "资料来源：…", "camera_hold": 105.2 }
}
```
- capwise 的 spec.src.json 里，任何 `at` / `until` / 条目都可以写成 `{"phrase": "口播原话"}`，由 capwise_prep.py 解析成秒数。
- burned：画中画位置会随时间变化，先在 3 个时间点抽帧确认 faceRect 始终包住脸（正方形裁切容易切掉半张脸，用画中画整块）；boardRect 只取不含画中画和字幕的资料区域。
- video 卡之外的时段，展板显示底层：capwise 是屏幕录像，burned 是 boardRect。
- photo 卡默认左上角；该段画面左上不空时改 `corner`（top-right / bottom-left / bottom-right）。

## 渲染坑
- `public/` 里必须是真实文件；符号链接打包后渲染服务器返回 404。
- 渲染时加 `--browser-executable "$KSF_CHROME"`（install.sh 装好的无头 Chrome），工程里不用再下载浏览器。
- 先 bundle 再 still/render，单帧约 1 秒；不 bundle 时每帧都重新打包很慢。
- 303 秒整片 `--concurrency=8` 约 5 分钟（M4 Pro）。

## 验收表模板
```markdown
| 维度 | 对标视频怎么做 | 我们怎么做 | 结论 |
|---|---|---|---|
| 露脸 | | | |
| 版式 | | | |
| 串联 | | | |
| 权威资料 | | | |
| 公开图片 | | | |
| 全中文 | | | |
| skill 用法巧妙度 | | | |
| 信息密度 | | 不追求超过 | — |

## 机器检查
## 已知不足
## 待人工确认
```


## 新增 raw 普通原片模式

由 `raw_video.py apply` 生成 `input.mode: "raw"`，其 camera/display 结构沿用 capwise。
`input.camera.fit` 支持 contain/cover；raw 默认完整画面 contain，智能体检查人物位置后再调整 rect。

raw 无活跃卡片且不在章节卡/结尾时，人物出现在大展板，小人像隐藏；有图解时人物在下方小窗。
字幕来自剪后的 captions.json。卡片、章节、结尾全都使用剪后秒数，总时长应等于 timeline-map.json。
首版默认延续 3:4；不宣称已有自动 9:16 重构图能力。
