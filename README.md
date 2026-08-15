# pi-dsh-magic

让 DeepSeek V4 在 pi 里进入 DSH 极简模式的 "we need → let's do → we can" 思维链。

> ⚠️ **安全提示**：pi 扩展拥有完整系统权限，安装任何第三方包前请先 review 源码。
> 本包仅读写 `~/.pi/agent/dsh-magic-state.json` 与 session 文件，无网络请求、无命令执行。

## 安装

```bash
pi install npm:pi-dsh-magic
# 或从 GitHub
pi install git:github.com/<你的用户名>/pi-dsh-magic
# 或本地路径试用
pi install ./pi-dsh-magic
```

安装后自动生效，**无需重启 pi**（也可 `/reload` 立即重载）。想先试用不安装：

```bash
pi -e npm:pi-dsh-magic
```

> 仅对 deepseek 模型生效；其他模型不受影响。

## 用法

安装后一切自动。**唯一需要记住的规则：**

> 每个新会话的**第一条消息**用极简魔法 prompt 触发思维链（锚定），
> 之后的对话恢复正常 pi prompt —— **skills / AGENTS.md 照常生效**。

验证是否生效：看模型的思维链（thinking）。魔法形态开头是
`We need` / `Let's do` / `We can`，简短直接、不空转；
未生效时是 `Let me ... but wait ...` 的长篇"雷霆思考"。

## 命令与开关

| 操作 | 方法 |
|---|---|
| 开关魔法 | `/magic`（循环）、`/magic on`、`/magic off` |
| 查看状态 | 状态持久化在 `~/.pi/agent/dsh-magic-state.json`（默认开） |
| 全程极简（放弃 skills） | 环境变量 `DSH_MAGIC_ALWAYS=1` |
| 关闭 | 环境变量 `DSH_MAGIC=0` |
| 对所有模型生效 | 环境变量 `DSH_MAGIC=1` |
| 锚定轮退化为"前置模式" | 环境变量 `DSH_MAGIC_STRICT=0` |

## 原理

DeepSeek V4 正式版对训练时的 system prompt 强条件化（"训练接口对齐"）：
当 system message 只有一句 `You are a helpful software engineer assistant.`
时，模型进入执行导向的 we-need 思维链；混入大段工具描述 / skills /
guidelines 则退回 let-me 雷霆思考。

同时它是对初值敏感的混沌系统：首轮以极简形态触发后，同一会话后续恢复
标准 prompt 也能保持（实测：同进程连续对话保持；跨进程续接会退回）。

因此本扩展采用**首轮锚定**策略：首轮注入极简 prompt，后续轮次不干预，
让 skill 与项目上下文照常工作。

详见 S1 大模型专楼（thread-2275806）的社区讨论。

## 卸载

```bash
pi remove npm:pi-dsh-magic
```

## License

MIT
