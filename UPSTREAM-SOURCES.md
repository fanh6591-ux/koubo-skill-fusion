# upstream/ 里的 16 个第三方源码

`upstream/<id>/` 是下面 16 个官方仓库在固定提交上的完整快照（GitHub 源码归档，按 `koubo-skill-fusion/source-sizes.json` 里记录的 SHA-256 核对过，内容未做任何修改）。版权和许可**归各自原作者**，以各目录里的 LICENSE / NOTICE 为准；本仓库根目录的 MIT 许可**不适用于** `upstream/`。

| id | 官方仓库（固定提交） | 提交 | 许可摘要 |
|---|---|---|---|
| anidoodle | [alexgreensh/anidoodle](https://github.com/alexgreensh/anidoodle/tree/4ae27d2c281fcfd01bce87ab13dc5ad4df81a795) | `4ae27d2c281f` | Apache-2.0 + NOTICE |
| remotion-skills | [remotion-dev/skills](https://github.com/remotion-dev/skills/tree/6f55706d1069e512430582ad86e4e57dc07afe1b) | `6f55706d1069` | skills快照未发现LICENSE；实际runtime为Remotion商业/免费双层许可 |
| seecode | [Aryanutkarsh/SeeCode](https://github.com/Aryanutkarsh/SeeCode/tree/9967db28e86e0e212d4ddf5a60f90fe62f3436c0) | `9967db28e86e` | MIT；另有THIRD_PARTY_LICENSES.md |
| anatomy | [wheresryan22/anatomy](https://github.com/wheresryan22/anatomy/tree/1482e8469b0a9e0d8cc18ea2740a01423d29ae80) | `1482e8469b0a` | MIT |
| anima-edu | [RedWilly/Anima](https://github.com/RedWilly/Anima/tree/0fc377b5467114cbf65654a85f0b64d7ac96ec23) | `0fc377b54671` | MIT |
| machine | [AirsupHQ/machine-skill](https://github.com/AirsupHQ/machine-skill/tree/e0bd066ac5beaf48512935de2fc0f0e55636853a) | `e0bd066ac5be` | MIT |
| teardown | [elvarofficial/teardown](https://github.com/elvarofficial/teardown/tree/a91262ac1109051e014662d42ecb0b7bc1f113b1) | `a91262ac1109` | MIT |
| tinycharts | [tunglt1810/tinycharts](https://github.com/tunglt1810/tinycharts/tree/d235714ffed06f1f09edccd527f725f901180371) | `d235714ffed0` | PolyForm-Noncommercial-1.0.0 |
| shotcraft | [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft/tree/075b548c2405a07b77129eb448b0b504fc60dea3) | `075b548c2405` | Apache-2.0 |
| talkcraft | [Vincentwei1021/video-talkcraft](https://github.com/Vincentwei1021/video-talkcraft/tree/75e266f6a9f2bfd3387f836962cfcd48efde317f) | `75e266f6a9f2` | PolyForm-Noncommercial-1.0.0 + 作者商业授权要求 |
| vox-director | [Alisa0808/vox-director](https://github.com/Alisa0808/vox-director/tree/6a85a7c341610442a6a5b1885e6e0217ab82a11f) | `6a85a7c34161` | MIT |
| kid-papercraft | [kaomei/kid-papercraft](https://github.com/kaomei/kid-papercraft/tree/cacaa13384bf627c1076e74c960b3dbbf30d9e5c) | `cacaa13384bf` | MIT文档；第三方角色和示例资产权利单独判断 |
| stickman | [kaomei/stickman-video-director](https://github.com/kaomei/stickman-video-director/tree/f59453689af24255aa5989151fc9ab83f4d6357c) | `f59453689af2` | MIT代码；字体/音乐/图片按资产来源单独许可 |
| sweety | [threerocks/sweety-handdraw-video](https://github.com/threerocks/sweety-handdraw-video/tree/0d0187c93db8fab0cc772d39da6c4ab8d845646c) | `0d0187c93db8` | MIT根许可；附带依赖/字体/声音需逐项保留声明 |
| simon-skills | [trustfuture/simon-skills](https://github.com/trustfuture/simon-skills/tree/cc2b45da836db0fa78b77357f96faafcaad19c16) | `cc2b45da836d` | MIT代码；第三方资产各自许可 |
| hypit | [hypit-ai/hypit](https://github.com/hypit-ai/hypit/tree/9a6f688c39829857d50dc596fa1218565585a9da) | `9a6f688c3982` | 自定义修改Apache：SaaS/商业再分发/品牌限制 |

特别注意：

- **tinycharts、talkcraft**：PolyForm Noncommercial 1.0.0，只能非商业使用；talkcraft 作者另有商业授权要求。
- **hypit**：修改版 Apache 2.0，不得作为多租户/托管服务提供，不得为商业利益再分发；不能去掉其名称、Logo 和版权信息。
- **remotion-skills**：该仓库快照里没有许可证文件，权利归 Remotion 所有；实际渲染用的 Remotion 本身是商业/免费双层许可。如原作者要求移除，请联系本仓库维护者。
- kid-papercraft、stickman、sweety、simon-skills 等：代码为 MIT，附带的角色、字体、音乐、图片等素材按各自来源单独许可。
