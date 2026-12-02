import { AppShell } from "@/components/app-shell/app-shell";
import { AppearancePicker } from "@/components/appearance/appearance-picker";
import { SettingsLayout } from "@/components/settings/settings-layout";

export default function AppearancePage() {
  return <AppShell><SettingsLayout active="appearance" kicker="APPEARANCE" title="工作区外观"
    intro="选择你喜欢的笔记本。只改变外观和导航，不影响笔记、模型、图片或账户设置。">
    <AppearancePicker />
  </SettingsLayout></AppShell>;
}
