/**
 * dsh-magic.ts — DeepSeek V4 "魔法提示词" 扩展（首轮锚定版）
 *
 * 社区发现（S1 thread-2275806）：
 * 1. DeepSeek V4 正式版对训练时的 system prompt 强条件化（"训练接口对齐"）。
 *    system message 只有一句 "You are a helpful software engineer assistant."
 *    时进入 "we need → let's do → we can" 思维链；混入大段工具描述/skills/
 *    guidelines 则退回 "let me ... but wait ..." 雷霆思考。
 * 2. 对初值敏感的混沌系统：首轮冷启动以极简形态触发新思维链后，
 *    同一会话后续轮次恢复标准 prompt（带 skills/AGENTS.md）也能保持
 *    （帖子 8271/8294，实测：同进程连续对话保持；跨进程续接会退回）。
 *
 * 本扩展默认"首轮锚定"：会话第一条用户消息用极简魔法 prompt 触发思维链，
 * 之后的轮次恢复正常 pi prompt，让 skill / AGENTS.md 照常生效。
 * 轮次判断基于 session 文件里是否已有用户消息。
 *
 * 用法：
 *   /magic [on|off] 切换（状态持久化 ~/.pi/agent/dsh-magic-state.json，默认开）
 * 环境变量（优先级高于文件状态）：
 *   DSH_MAGIC=0          关闭
 *   DSH_MAGIC=1          对所有模型生效（默认仅 deepseek）
 *   DSH_MAGIC_ALWAYS=1   全程极简（放弃 skills）
 *   DSH_MAGIC_STRICT=0   锚定轮退化为"前置模式"
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const MAGIC = "You are a helpful software engineer assistant.";
const STATE_FILE = path.join(os.homedir(), ".pi", "agent", "dsh-magic-state.json");

function loadState(): boolean {
  if (process.env.DSH_MAGIC === "0") return false;
  if (process.env.DSH_MAGIC === "1") return true;
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    return s.enabled !== false;
  } catch {
    return true;
  }
}

function hasPriorUserMessages(sessionFile: string | undefined): boolean {
  if (!sessionFile) return false;
  try {
    const content = fs.readFileSync(sessionFile, "utf8");
    // 快速路径：整个文件不含 user 消息标记，直接返回 false
    if (!content.includes('"role":"user"')) return false;
    return content.split("\n").some((l) => {
      if (!l.trim()) return false;
      try {
        const d = JSON.parse(l);
        return d?.type === "message" && d?.message?.role === "user";
      } catch {
        return false;
      }
    });
  } catch {
    return false; // 文件尚不存在 => 首轮
  }
}

export default function (pi: ExtensionAPI) {
  pi.registerCommand("magic", {
    description: "Toggle DSH magic prompt for deepseek (first-turn anchor, then standard w/ skills)",
    handler: async (args, ctx) => {
      const arg = (args ?? "").trim().toLowerCase();
      const next = arg === "on" ? true : arg === "off" ? false : !loadState();
      try {
        fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
        fs.writeFileSync(STATE_FILE, JSON.stringify({ enabled: next }));
      } catch (e: any) {
        ctx.ui.notify(`Failed to save state: ${e.message}`, "error");
        return;
      }
      ctx.ui.notify(
        next ? "DSH magic: ON (first-turn anchor)" : "DSH magic: OFF (standard prompt)",
        "info"
      );
    },
  });

  pi.on("before_agent_start", (event, ctx) => {
    if (!loadState()) return {};

    const model = ctx.model as { id?: string } | string | undefined;
    const modelId = typeof model === "string" ? model : model?.id ?? "";
    const isDeepseek = /deepseek/i.test(modelId);
    if (!isDeepseek && process.env.DSH_MAGIC !== "1") return {};

    const current = event.systemPrompt ?? "";
    if (current.trim().startsWith(MAGIC)) return {};

    const sessionFile = ctx.sessionManager?.getSessionFile?.() as string | undefined;
    const firstTurn = !hasPriorUserMessages(sessionFile);
    const alwaysMinimal = process.env.DSH_MAGIC_ALWAYS === "1";
    if (!firstTurn && !alwaysMinimal) return {}; // 已锚定：恢复标准 prompt（带 skills）

    const cwd = event.systemPromptOptions?.cwd;
    const minimal = cwd ? `${MAGIC}\nCurrent working directory: ${cwd}` : MAGIC;

    if (process.env.DSH_MAGIC_STRICT === "0") {
      return { systemPrompt: `${MAGIC}\n\n${current}` };
    }

    return { systemPrompt: minimal };
  });
}
