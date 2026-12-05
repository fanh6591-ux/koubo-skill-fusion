# 2.1 原生文章接入契约（沿用2.0，覆盖历史iframe契约）

唯一正文root：`.ioa-body.isaac-lesson[data-isaac-lesson="当前slug"]`，完整正文直接保存在当前原生文章并进入页面DOM。站点提供header/H1/日期/权限/社交记录；没有自动目录的原创模板，正文保留唯一toc。

不用 iframe、独立?view=interactive阅读正文、height postMessage桥、第二个main/article或固定高度容器；旧interactive链接重定向canonical。不能在正文上方并列07/12两篇切换入口。

当前受控接入只允许07/12原post547/548且内容SHA匹配；hash改变即回退普通清洗并不加载互动脚本。普通作者清洗不变。服务器先验证发布状态和阅读权限再输出正文/资产，付费未授权不能含全文。适配层manifest不含来源。

包内HTML不嵌script/style；专用CSS/JS由受控站点资产加载。CSS所有规则以`.isaac-lesson[data-isaac-lesson]`限域，关键帧前缀isaac-lesson-。JS仅按root查元素，data-isaac-ready防重复初始化；可用document.visibility和复制API，不得请求网络/写storage/操作parent/top/统计或计费。

2.2将07三组演示迁移为章节旁纸艺循环，12历史手动交互保留；新场景默认循环、不加进度条。文章身份和原生权限接入协议保持。完整渲染与普通WordPress sanitizer不能直接混用，否则SVG/交互控件可能丢失；必须由受审白名单和hash约束的适配器呈现。适配器不随此Skill自动修改生产。

样式：#080808/#f1f1f1/#a6a6a6/#2b2b2b，系统无衬线，18px/1.95（手机17px）；原生正文最大760px。没有A4外边距或套娃封面。全部演示控件及入口灰阶，原生标题唯一。

发布流程、SQL、免费/付费矩阵、原生ID和缓存规则见配套isaac-article-updates；不得将示例的level0默认到其它文章。URL、日期、点赞评论原身份保持，新手和最新引用同一文章。

用户后续明确：不仅取消iframe，交互本身也不能被多层卡片和固定尺寸框住。演示融入正文自然流，外层无多余包边、利用可用宽度；场景里有教学意义的工作台窗体可保留，不能外面再套窗。保持灰阶与root限域，以响应式重排实现兼容；手机控件不缩成微型桌面。
