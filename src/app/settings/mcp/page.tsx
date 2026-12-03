import { AppShell } from "@/components/app-shell/app-shell";
import { SettingsLayout } from "@/components/settings/settings-layout";
import { McpCard } from "@/components/settings/mcp-card";
export default function McpSettings() {
  return (
    <AppShell>
      <SettingsLayout
        active="mcp"
        kicker="AGENT CONNECTIONS"
        title="Agent 连接 · MCP"
        intro="给每个助手一把单独的钥匙。决定它可以看什么、保存什么，以及能否使用你的画室额度。"
      >
        <McpCard />
      </SettingsLayout>
    </AppShell>
  );
}
