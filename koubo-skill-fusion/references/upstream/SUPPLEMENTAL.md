# 历史遗漏与额外对照

XBEcLU归档run1–14没有后来用户直接发来的开源GitHub链接。原16来自 `engines.lock`；网站委托转述的19名称另有ChatCut、Capwise、QiaomuDesign。本文件候选由本次审计发现，不能倒写成用户已指定的来源。旧包内作者自述/停止某路线的偏好也不能冒认为本用户当前授权。

## 补充候选身份

| 名称 | 本次发现的官方源码与完整pin | 边界 |
|---|---|---|
| ChatCut | [ChatCut-Inc/agent-plugin](https://github.com/ChatCut-Inc/agent-plugin/tree/a69a54fac266c69a9e76d2767af2e82776a17464)，Apache-2.0插件 | 插件/技能/MCP连接真实ChatCut桌面/云端服务，不等于完整编辑器免费开源；平台、登录、素材导入/上传、生成与云导出费用分开。官方Desktop当前面向macOS/Windows；本次未装未登录未上传。旧missing-source可更新为“官方插件来源已找到，未集成/未执行”。 |
| Capwise | [joeseesun/capwise](https://github.com/joeseesun/capwise/tree/c4b2c109f6643187b950397f5e372b6c338cec90) | Cap派生录屏软件；LICENSE分范围MIT/AGPLv3/第三方。旧包仅解析已有Capwise工程，不等于实现录屏器/完整Capwise。 |
| QiaomuDesign | [joeseesun/qiaomu-design](https://github.com/joeseesun/qiaomu-design/tree/ccd9cecb5b1f1e994eebf7bd814f2f0c35fe3bea)，MIT | 主要是UI视觉方向/浏览器验证，不是自动视频封面渲染器。用户名称歧义尚未被历史链接解决。 |
| 封面候选A | [qiaomu-info-card-designer](https://github.com/joeseesun/qiaomu-info-card-designer/tree/0392968b90976d5483820b02b4939d781d81535e)，MIT根文件 | HTML信息卡+Playwright截图；不必然需生图模型。额外字体/资产单独核对。 |
| 封面候选B | [qiaomu-mondo-poster-design](https://github.com/joeseesun/qiaomu-mondo-poster-design/tree/e82e411c403ca5a0327a85682c658ad155cd9cbb)，MIT根文件 | 海报生成技能，具体图像模型/凭证/生成服务另接。不能与qiaomu-design或信息卡混名。 |

对应README/LICENSE完整副本和SHA索引在 `supplemental/` / `supplemental-index.json`。本次只有来源核对，无新增外部服务或渲染验收。

## qiaomu-cut-skill：认知合同与证据门

n9Tnux本轮追加指定对照。审计锁定[549813500aab9fb89032f2fbe34178a85c43b4f2](https://github.com/joeseesun/qiaomu-cut-skill/tree/549813500aab9fb89032f2fbe34178a85c43b4f2)，MIT；本次未运行其CLI、TTS或渲染。

这不是只有规约文档：`scripts/explainer_spec.js`、`explainer_pipeline.js`、timing/beats都有真实校验实现。最值得接入的点：

1. **先写认知任务与关系，再选组件。** `explainer_spec.js:411–451`要求认知任务6–80字符，primaryFocus必须是该组件已定义的真实焦点ID。visibleChange只能none/state/process；from/to要有效且不同；mechanism不能none。visualMechanism声明输入/过程/输出。
2. **同一句话不重复挤满画面。** spec会检查组件正文与同期字幕重复；用户原声解释什么，图形应揭示关系/变化，而非再显示整句文字。
3. **实际视频绑定审核。** `explainer_pipeline.js:818`附近的reviewKey由video SHA、组件、认知任务、主焦点、变化、机制和抽帧时刻共同计算；变化会使旧checks恢复null。取首/中/尾三帧，不能让旧图代替新片验收。
4. **负向工程指标与人工判断分开。** 首尾帧亮度差YAVG<2会将visibleChangeVerified设false；大于阈值不自动标true。相机位移、文字跳动、噪声都能产生大帧差，所以指标不能证明因果动画或纸艺质感。
5. **语音时间以真实音频为准。** timing建立音频SHA与实测时长，phrase仅在边界证据满足时成立，否则注明duration降级；不以计划时长冒充逐词同步。

不可直接照搬的点：

- `explainer_pipeline.js:596–598`逐场景审核pending/missing仍只是warning；生成scene-review时 `mode:'soft'`。用户已明确要求的视觉效果应在2.0中hard fail，而不是把soft报告说成“效果通过”。
- 源码/文档有作者品牌片尾CTA、ListenHub指定音色/来源等硬绑定。这里是用户真实口播剪辑，不能插入别人的品牌/配音，更不能为套流程改变原声。
- 机械地要求固定4种组件或固定机制数量并不等于语义多样；可以作为内容足够长时的覆盖提醒，最终检查每场景的视觉任务是否真的不同。
- 三帧只能检查状态，不足以证明逐笔绘制、定格节拍、动作连续性。还需动作窗序列或原速播放；没实际听审则声音明确not_done。
- 不直接继承其服务接入、付费请求或任意外部素材的可用性；当前审计只有代码证据。

可复查来源：

- [规格硬校验](https://github.com/joeseesun/qiaomu-cut-skill/blob/549813500aab9fb89032f2fbe34178a85c43b4f2/scripts/explainer_spec.js)
- [scene evidence / soft门 / hash失效](https://github.com/joeseesun/qiaomu-cut-skill/blob/549813500aab9fb89032f2fbe34178a85c43b4f2/scripts/explainer_pipeline.js)
- [语音时长与绑定](https://github.com/joeseesun/qiaomu-cut-skill/blob/549813500aab9fb89032f2fbe34178a85c43b4f2/scripts/explainer_timing.js)
- [上游认知时序回归源码](https://github.com/joeseesun/qiaomu-cut-skill/blob/549813500aab9fb89032f2fbe34178a85c43b4f2/scripts/explainer_cognitive_timing_smoke.js)

推荐主包把每场scene做到：声明目的 → 绑定真正执行后端与原创模板 → 生成候选 → 校验媒体 → 实际效果审查 → 记录审查者与当前SHA → 只有所需效果全部有依据才交付。无需把全部上游安装一遍才实现这个合同。
