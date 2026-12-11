# 私有资料与修订协议

资料仓库必须为 Private，分支为 main。不得把正文、人物状态、情节规则、图片、备份或访问令牌提交到程序仓库。

`manifest.json` 格式为 `luojia-git-1`：

| 字段 | 说明 |
| --- | --- |
| baseline | 不可变 gzip 基线，parts 为按顺序排列的 Git blob SHA，sha256 校验拼接后的 gzip 字节 |
| records | 稳定记录 ID 到最新覆盖文件的 sha、revision、path |
| history | 记录 ID 到真实版本快照 blob 的列表 |
| assets | 私有图片键到 sha、mime、path；bundleKey 表示图片位于 base64 JSON 包内 |
| config | 私有的小说专用线路与启发式核对规则 |
| changes | 基线导入后新增的修订摘要 |
| operations | 最近操作 ID，用于恢复网络中断造成的未确认保存 |

每条记录保持 `{id,kind,revision,updatedAt,data}`。`data.classification` 仅允许 fact、setting、plan、idea，分别表示正文事实、已确认设定、工作规划、待定构思。人物 `value.current`、`value.timeline` 与未来约束分别保留。迁移时沿用原始来源与接受状态，不能由已有文本推断作者定稿。

更新流程：读取 main head；按此 commit 读取 manifest；核对目标记录 expectedRevision；生成修订前后真实快照；写入记录与历史 blobs；从 head.tree 建新树，包含全部更新和 manifest；新建以 head 为父的 commit；仅以 `force:false` 更新 main。非快进失败时重新读 head 和 revision；同记录变化则报冲突，不能强推。

首次修订基线记录时保留实际旧版；新版本与后续联动核对问题同一提交保存。既有正文变更须 acknowledgement 与 evidence，同时清空旧 manualReview、重置 authorAccepted 并标记 reviewNeeded。规划不得直接改为事实。每章有效插图不超过8张，portrait 与 archived 排除计数。

自动扫描仅为启发式定位；人工清单的每项勾选须有段落证据或不适用说明。后台读取者不得擅自改变既定剧情。任何未来的代理写入也必须遵守本协议。
