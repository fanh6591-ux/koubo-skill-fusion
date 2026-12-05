# koubo-skill-fusion · 完全版

把视频、口播稿和文字统一做成视觉内容的 Skill（4.0.1），连同它用到的 16 个上游技能的完整源码一起打包。

- 视频：先理解画面与讲解，默认重建成原生 HTML；需要剪辑时走保留原声路线。
- 口播稿：用真实旁白或你的录音，按音频长度做动画视频和字幕。
- 文字：生成原生 HTML 图解与纸艺循环动画。
- 真人口播：用 Capwise 录的，可直接读工程，做成 3:4 全程露脸、章节串联、卡片按口播原话定位的知识视频。

## 目录

| 目录 | 内容 |
|---|---|
| `koubo-skill-fusion/` | Skill 本体，和 [isaac2024.online/skills](https://isaac2024.online/skills/#koubo-skill-fusion) 上的 4.0.1 一致 |
| `upstream/` | 16 个上游仓库在锁定提交上的完整源码，来源与许可见 [UPSTREAM-SOURCES.md](UPSTREAM-SOURCES.md) |

## 安装

```bash
git clone https://github.com/fanh6591-ux/koubo-skill-fusion.git
cp -R koubo-skill-fusion/koubo-skill-fusion ~/.claude/skills/koubo-skill-fusion
cd ~/.claude/skills/koubo-skill-fusion && bash install.sh
```

`install.sh` 会按 `upstreams.lock.json` 从各官方仓库拉取固定提交，并用 git 校验每一项是否完整、未改动，所以正式运行仍需联网装一次（约 1.19 GB）。`upstream/` 里的副本方便直接阅读、检索和离线参考，不会被安装脚本自动使用。之后的用法见 `koubo-skill-fusion/SKILL.md` 和 `koubo-skill-fusion/README.md`。

## 许可

`koubo-skill-fusion/` 以及本仓库根目录的说明文件：MIT，见 [LICENSE](LICENSE)。`upstream/` 下的内容保留各自原许可，见 [UPSTREAM-SOURCES.md](UPSTREAM-SOURCES.md)。
