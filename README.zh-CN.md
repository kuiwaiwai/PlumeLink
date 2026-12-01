<p align="center"><img src="docs/assets/logo.png" width="80" alt="羽连 PlumeLink"></p>

# 羽连 PlumeLink

[English](README.md) · 简体中文

**电脑触手可及，看板由你定义。**

把 Android 手机变成 Windows 电脑的遥控器和个性化看板。移动指针、控制播放、通过 **HuB** 查看电脑状态、启动应用、互传文件，也可以把手机当作麦克风。通过局域网或 USB 数据线直接连接，无需注册账号。

[下载](https://github.com/kuiwaiwai/plumelink/releases) · [开始使用](#安装) · [HuB 指南](docs/HUB.md) · [使用指南](docs/INTERFACE.md) · [连接遇到问题](docs/TROUBLESHOOTING.md)

## 羽连能带来什么

| 特色 | 你能做什么 |
| --- | --- |
| **HuB：构建自己的看板** | 在手机或平板上组合电脑监控、媒体控制、快捷操作、时钟、图片和动态伙伴。 |
| **自定义结构、内容与外观** | 从 15 类组件、51 种基础样式开始，继续调整信息内容、内部排布、外观细节和操作行为。 |
| **坐着、躺着，都能操作电脑** | 触控板、方向遥控、文字输入和窗口切换，适用于沙发、床头和桌边。 |
| **常用功能，一条连接** | 通过局域网或 USB 使用遥控、文件互传与麦克风，也可开启有线、无线自动接续。 |

## 适合这些时候

- **电脑在书房，连接的显示器或电视在客厅，操作太麻烦？** 手机就在手边，坐在沙发上也能移动指针、选择内容和控制播放。
- **人已经躺在床上，不想离开温暖的被窝？** 调音量、暂停视频、给电脑输入文字，都可以直接用手机完成。
- **有旧手机想充分利用？** 放在床头或沙发旁，当作专用遥控器。使用前请确认符合下方的 Android 和 WebView 要求。
- **想看电脑状态，又不想频繁切换窗口？** 把 HuB 放在显示器旁，查看 CPU、内存、网络活动和播放状态，常用操作也在手边。

## HuB，让手机成为你的专属看板

*15+组件，50+预设样式，高度自定义配置，随意调整位置和尺寸。*<br>
*放在显示器旁，随时查看电脑负载、控制正在播放的内容；也可以做成常用应用的快捷操作面板。再加上日历、便签、照片或动态桌面伙伴，让实用和个性放在同一块屏幕上。*

<p align="center"><img src="docs/assets/ui/hub-showcase.gif" width="820" alt="HuB 布局编辑、外观切换、电脑监控、媒体控制及动态伙伴展示"></p>

### 会动的伙伴

**支持 Codex Pets V1 & V2 格式。** 在电脑编辑器中导入角色，调整大小、播放速度、走动和互动方式。

源码附带[四套伙伴图集及 GIF 示例](https://github.com/kuiwaiwai/plumelink/tree/main/docs/assets/examples)，可下载后导入使用。素材来自网络，版权归原作者所有。

### 从布局到细节，由你定义

| 自定义方向 | 可以调整什么 |
| --- | --- |
| **组件结构** | 不同播放器排布、监控数值、曲线、圆环、操作组等基础样式；在电脑上拖拽排布、调整尺寸。 |
| **内容和行为** | 选择监控指标、单位和曲线历史，调整媒体信息，配置图标、组合键和有顺序的组合操作。 |
| **整体配色** | 七种外观预设，也可自定画布、组件背景、强调色和文字颜色；统一当前方向配色后，仍能单独调整组件。 |
| **细节外观** | 按组件支持情况调整字体、间距、圆角、边框、封面、名称显隐和控件排布。 |
| **横竖屏独立设计** | 竖屏 4×8、横屏 8×4，组件选择、位置、样式和颜色互不影响；双击当前 HuB 导航项进入全屏。 |
| **保存、同步与分享** | 本地保存草稿，同步当前方案或完整方案库，连同素材导出为文件，或从指定 Android 设备导入方案。 |

<details>
<summary>查看电脑编辑器和组件库</summary>

| 在电脑上设计 | 从基础样式开始 |
| --- | --- |
| ![HuB 编辑器及当前方向的外观设置](docs/assets/ui/desktop-hub-editor.png) | ![组件库中的多种监控组件结构](docs/assets/ui/hub-widget-library.png) |

预览使用示例数据；手机连接电脑后，监控组件显示电脑读数，媒体组件跟随受支持的 Windows 媒体会话。

</details>

完成配对后，在 Windows **HuB** 中编辑方案，在 Android 设置中开启 **HuB** 后选择方案。「保存」仅保存到电脑，「保存并同步」按所选范围发布当前方案或整个方案库至已配对手机。组件、深度自定义和离线使用详见 [HuB 使用说明](docs/HUB.md)。

## 遥控电脑

| 功能 | 可以做什么 |
| --- | --- |
| 触控板 | 移动指针、轻点点击、长按拖拽、双指滚动和捏合缩放 |
| 方向遥控 | 十字方向键、确认和取消；按住方向键可连续移动，方向盘大小可在设置中调整 |
| 键盘与窗口 | 向电脑当前输入框发送文字，查找并切换窗口 |
| 快捷操作与媒体 | 自定义三个快捷位的操作、图标和组合键，或选择编辑、浏览、演示、媒体等预设 |
| 快捷启动 | 打开电脑「偏好设置 → 电脑快捷入口」中配置的应用或文件夹 |

横屏可交换两侧操作区，也可开启专注模式腾出更多空间。在「更多 → 快捷方案」中保存和切换快捷方案。系统媒体操作适用于支持 Windows 媒体按键的播放器。

两端均支持简体中文、繁體中文和 English，外观可选择浅色、深色或跟随系统。HuB 使用独立的看板外观，不受应用亮暗主题影响。

## 文件和麦克风

**文件：** 在电脑文件页添加共享文件，再到手机「文件」页保存。要发给电脑，可在羽连中选择文件，或从其它 Android 应用选择「分享 → 羽连」，核对文件列表和目标电脑后发送。两端分别选择接收目录，单文件上限为 2 GB。

**麦克风：** 在电脑「偏好设置 → 手机麦克风」中配置声音去向。要在网站或收音软件中使用，羽连选择 `CABLE Input`，网站或软件选择 `CABLE Output` 作为麦克风。按住手机麦克风按钮说话，上滑停留一秒后可松手持续收音，点击停止按钮结束。

[麦克风与文件互传指南](docs/REMOTE-AUDIO-TRANSFERS.md)

## 界面一览

<table>
  <tr>
    <td colspan="2" align="center"><img src="docs/assets/ui/desktop-overview.png" width="820" alt="Windows 连接工作台，包含设备状态与配对入口"><br>Windows 连接工作台</td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/assets/ui/android-touchpad-portrait.png" width="300" alt="Android 竖屏触控板"><br>触控板</td>
    <td width="50%" align="center"><img src="docs/assets/ui/android-dpad-portrait.png" width="300" alt="Android 竖屏方向遥控"><br>方向遥控</td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="docs/assets/ui/android-touchpad-landscape.png" width="820" alt="Android 横屏触控板与操作区"><br>横屏触控板</td>
  </tr>
</table>

## 安装

从 [GitHub Releases](https://github.com/kuiwaiwai/plumelink/releases) 下载两个安装包。

| 设备 | 安装包 | 系统要求 |
| --- | --- | --- |
| 手机 | Android APK | Android 8.0 或以上；系统 WebView 或作为其提供方的 Chrome 版本为 85 或以上 |
| 电脑 | Windows 带 VB-CABLE 安装版（`-setup-with-vb-cable.exe`） | Windows 10/11 x64、Microsoft Edge WebView2 |

手机安装 APK，电脑运行安装程序。电脑缺少 WebView2 时，安装程序会联网下载。VB-CABLE 用于将手机收音送入网站或收音软件；遥控和文件互传无需配置音频驱动。

## 连接手机

### 局域网

1. 手机和电脑连接同一可信局域网，电脑可以使用 Wi-Fi 或网线。
2. 打开电脑端羽连，查看二维码和六位配对码。
3. 在 Android 端扫码、选择附近电脑，或手动输入地址。核对证书指纹后完成配对。默认服务端口为 `17840`。

手机会记住配对过的电脑。在 Windows「设备管理」中可以调整各台手机的权限或撤销访问。请妥善保管配对码，并在可信网络中使用。[设备与权限](docs/SECURITY.md)

### USB 数据线

1. 在手机开发者选项中开启 USB 调试，连接数据线，并在手机上允许这台电脑调试。
2. 在电脑端打开「偏好设置 → USB 有线连接」，检测并连接手机。安装版已内置 USB 组件。
3. 首次使用时，与电脑 USB 区域核对地址和证书，再输入该区域显示的配对码。

遥控、文字、窗口切换、文件和麦克风均可通过 USB 使用，沿用相同的设备权限，无需开启 USB 网络共享。

可在手机连接面板中开启有线、无线自动切换，也可以在受支持的局域网中唤醒已保存的电脑。配置方式、恢复行为和硬件要求见[连接切换与唤醒电脑](docs/INTERFACE.md#switch-connections-or-wake-a-pc)。

羽连使用开源内核 [QFastTransmission 0.2.0](https://github.com/kuiwaiwai/plumelink/tree/main/QFastTransmission)，提升**一致性**、**可靠性**和**稳定性**。

## 文档与贡献

| 指南 | 内容 |
| --- | --- |
| [使用指南](docs/INTERFACE.md) | 配对、连接切换、唤醒电脑及日常操作 |
| [HuB](docs/HUB.md) | 组件、独立布局、外观、伙伴及方案同步 |
| [麦克风与文件互传](docs/REMOTE-AUDIO-TRANSFERS.md) | 收音配置、接收目录及传输结果 |
| [连接遇到问题](docs/TROUBLESHOOTING.md) | 连接、操控、麦克风和文件问题 |
| [设备与权限](docs/SECURITY.md) · [隐私政策](PRIVACY.md) | 访问权限、电脑身份及存储的数据 |

欢迎通过 [GitHub Issues](https://github.com/kuiwaiwai/plumelink/issues) 反馈问题，或提交 Pull Request 参与改进。构建环境和命令见[贡献指南](CONTRIBUTING.md)。

羽连采用 [MIT 许可证](LICENSE)。第三方组件与音频驱动适用各自的条款：[第三方声明](THIRD_PARTY_NOTICES.md)。

## 友情链接

[LINUX DO](https://linux.do/)
