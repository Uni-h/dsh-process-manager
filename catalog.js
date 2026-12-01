/**
 * Curated Windows knowledge for the process panel: what a process or service
 * is, what it is for, and how risky it is to stop it. Pure data and pure
 * lookups - no I/O and no platform checks.
 *
 * Risk levels:
 *   normal     ordinary application; ending it is reversible by relaunching
 *   caution    Windows component or vendor helper; ending it may restart, log
 *              you out, break a device feature, or lose unsaved work
 *   critical   must not be ended from the panel (screen, login, security core)
 *   protected  refused by the host even if a request asks for it
 */

const p = (zh, en, purpose, purposeEn, category, risk = 'normal', note) => ({
  zh, en, purpose, purposeEn, category, risk, note,
})

export const CATEGORY_LABELS = {
  browser: { zh: '浏览器', en: 'Browser' },
  chat: { zh: '聊天/会议', en: 'Chat & meetings' },
  office: { zh: '办公文档', en: 'Office' },
  cloud: { zh: '网盘/同步', en: 'Cloud sync' },
  security: { zh: '安全防护', en: 'Security' },
  gaming: { zh: '游戏/加速器', en: 'Games & accelerators' },
  hardware: { zh: '硬件驱动/控制', en: 'Hardware' },
  media: { zh: '音视频/壁纸', en: 'Media' },
  system: { zh: 'Windows 系统', en: 'Windows' },
  dev: { zh: '开发工具', en: 'Developer tools' },
  remote: { zh: '远程控制', en: 'Remote control' },
  vpn: { zh: 'VPN/代理', en: 'VPN & proxy' },
  utility: { zh: '实用工具', en: 'Utilities' },
  unknown: { zh: '未知', en: 'Unknown' },
}

/** Processes that must never be ended from this panel. */
export const PROTECTED_PROCESS_NAMES = new Set([
  'system', 'system idle process', 'registry', 'secure system',
  'memory compression', 'smss.exe', 'csrss.exe', 'wininit.exe',
  'winlogon.exe', 'services.exe', 'lsass.exe', 'lsaiso.exe',
])

/** Windows processes whose termination is technically possible but disruptive. */
export const PROCESSES = {
  // ---------------------------------------------------------------- Windows
  'svchost.exe': p('服务宿主', 'Service host', 'Windows 服务的共享宿主进程，一个 svchost 里可能同时运行多个系统服务；结束它会停掉这些服务，系统通常会自动重启它。', 'Shared host for Windows services; ending it stops the services inside and Windows usually restarts it.', 'system', 'caution'),
  'explorer.exe': p('资源管理器', 'Windows Explorer', '桌面、任务栏和文件管理器的外壳进程；结束后桌面会消失并自动重启，未保存的窗口布局会丢。', 'The desktop, taskbar and File Explorer shell; ending it restarts the shell.', 'system', 'caution'),
  'dwm.exe': p('桌面窗口管理器', 'Desktop Window Manager', '负责窗口合成与显示效果；结束后屏幕会短暂闪烁或变黑，系统会自动重启它。', 'Composites windows and visual effects; ending it briefly blanks the screen and Windows restarts it.', 'system', 'caution'),
  'csrss.exe': p('客户端/服务运行时', 'Client Server Runtime', 'Windows 的核心子系统进程，负责控制台与图形环境；结束会导致蓝屏或注销。', 'Core Windows subsystem for console and graphics; ending it crashes or logs out the session.', 'system', 'critical'),
  'wininit.exe': p('Windows 启动初始化', 'Windows Start-up Application', '会话 0 的初始化进程，负责启动 services.exe 等关键组件。', 'Session 0 initialisation that starts key Windows components.', 'system', 'critical'),
  'winlogon.exe': p('Windows 登录', 'Windows Logon', '处理登录、注销和锁定屏幕，结束会导致当前会话注销。', 'Handles sign-in, sign-out and the lock screen.', 'system', 'critical'),
  'services.exe': p('服务控制管理器', 'Service Control Manager', '管理所有 Windows 服务的启动、停止与状态。', 'Starts, stops and tracks every Windows service.', 'system', 'critical'),
  'lsass.exe': p('本地安全认证', 'Local Security Authority', '处理账户认证、密码变更和安全策略；结束需要重启系统。', 'Handles account authentication and security policy; ending it requires a reboot.', 'system', 'critical'),
  'lsaiso.exe': p('LSA 隔离进程', 'LSA ISO', '为本地安全认证提供隔离的凭据保护（Credential Guard）。', 'Isolated credential protection for the Local Security Authority.', 'system', 'critical'),
  'smss.exe': p('会话管理器', 'Session Manager', '创建并管理 Windows 会话，是系统启动最早的进程之一。', 'Creates and manages Windows sessions.', 'system', 'critical'),
  'system': p('系统', 'System', '内核与驱动程序的宿主，不是普通程序，不能在面板里结束。', 'Host of the Windows kernel and drivers; not an ordinary program.', 'system', 'critical'),
  'system idle process': p('系统空闲进程', 'System Idle Process', '表示 CPU 空闲比例，不是真实程序。', 'Represents idle CPU time, not a real program.', 'system', 'critical'),
  'registry': p('注册表', 'Registry', '内核注册表的内存视图，不是可结束的进程。', 'In-memory view of the registry; not a stoppable process.', 'system', 'critical'),
  'secure system': p('安全系统', 'Secure System', '虚拟化安全（VBS/HVCI）的内核隔离进程。', 'Virtualisation-based security (VBS/HVCI) kernel process.', 'system', 'critical'),
  'memory compression': p('内存压缩', 'Memory Compression', '把不常用内存压缩存放，属于系统内存管理。', 'Compresses infrequently used memory pages.', 'system', 'critical'),
  'conhost.exe': p('控制台宿主', 'Console Window Host', '为命令行程序提供控制台窗口；关闭会连带关闭它承载的命令行。', 'Hosts console windows for command-line programs.', 'system', 'caution'),
  'fontdrvhost.exe': p('字体驱动宿主', 'Font Driver Host', '渲染用户界面的字体，结束会短暂影响界面文字。', 'Renders fonts for the user interface.', 'system', 'caution'),
  'sihost.exe': p('Shell 基础结构宿主', 'Shell Infrastructure Host', '承载任务栏、开始菜单等外壳组件的基础服务。', 'Infrastructure host for shell components such as the taskbar.', 'system', 'caution'),
  'taskhostw.exe': p('任务宿主', 'Task Host Window', '运行后台任务与部分 Windows 组件。', 'Runs background tasks for Windows components.', 'system', 'caution'),
  'runtimebroker.exe': p('运行时代理', 'Runtime Broker', '为 UWP/商店应用代为申请系统权限与文件访问。', 'Handles permissions and file access for UWP apps.', 'system', 'caution'),
  'applicationframehost.exe': p('应用框架宿主', 'Application Frame Host', '承载部分 UWP 应用的窗口框架。', 'Hosts the window frame of some UWP apps.', 'system', 'caution'),
  'shellexperiencehost.exe': p('Shell 体验主机', 'Shell Experience Host', '负责开始菜单、操作中心等外壳体验。', 'Hosts shell experiences such as Start and the Action Center.', 'system', 'caution'),
  'startmenuexperiencehost.exe': p('开始菜单体验主机', 'Start Menu Experience Host', '负责开始菜单的显示与搜索入口。', 'Runs the Start menu experience.', 'system', 'caution'),
  'searchhost.exe': p('搜索主机', 'Search Host', '开始菜单与任务栏里的搜索界面。', 'The search interface used by Start and the taskbar.', 'system', 'caution'),
  'searchindexer.exe': p('Windows 搜索索引', 'Windows Search Indexer', '为文件、邮件和开始菜单建立搜索索引；结束后搜索会暂时变慢。', 'Builds the search index; ending it slows search until restarted.', 'system', 'caution'),
  'searchfilterhost.exe': p('搜索筛选器', 'Search Filter Host', '搜索索引时解析文件内容的辅助进程。', 'Extracts text from files while indexing.', 'system', 'normal'),
  'searchprotocolhost.exe': p('搜索协议宿主', 'Search Protocol Host', '搜索时按协议读取文件（如邮件、Office 文档）。', 'Reads files through protocol handlers during search.', 'system', 'normal'),
  'textinputhost.exe': p('输入体验主机', 'Text Input Host', '触摸键盘、语音输入与表情面板的界面进程。', 'Hosts touch keyboard, voice typing and emoji panels.', 'system', 'normal'),
  'ctfmon.exe': p('输入法框架', 'CTF Loader', '负责输入法切换与文本服务框架。', 'Input method and text services framework.', 'system', 'normal'),
  'chsime.exe': p('微软拼音输入法', 'Microsoft Pinyin IME', '微软拼音的中文输入进程。', 'The Microsoft Pinyin Chinese input process.', 'system', 'normal'),
  'tabtip.exe': p('触摸键盘', 'Touch Keyboard', '触摸屏键盘与手写输入的界面进程。', 'Touch keyboard and handwriting input.', 'system', 'normal'),
  'phoneexperiencehost.exe': p('手机连接', 'Phone Link', 'Windows「手机连接」与手机同步的界面进程。', 'Hosts the Phone Link experience.', 'system', 'normal'),
  'widgets.exe': p('小组件', 'Widgets', 'Windows 11 小组件面板的界面进程。', 'The Windows 11 widgets panel.', 'system', 'normal'),
  'widgetservice.exe': p('小组件服务', 'Widget Service', '为小组件面板提供数据与后台支持。', 'Backs the widgets panel.', 'system', 'normal'),
  'systemsettings.exe': p('设置', 'Settings', 'Windows「设置」应用。', 'The Windows Settings app.', 'system', 'normal'),
  'video.ui.exe': p('电影和电视', 'Movies & TV', 'Windows 自带的视频播放器界面。', 'The built-in Movies & TV app.', 'system', 'normal'),
  'backgroundtaskhost.exe': p('后台任务宿主', 'Background Task Host', '运行 UWP 应用的后台任务。', 'Runs background tasks for UWP apps.', 'system', 'normal'),
  'dllhost.exe': p('COM 代理', 'COM Surrogate', '为缩略图、属性页等 COM 组件提供宿主。', 'Hosts COM components such as thumbnail and property handlers.', 'system', 'normal'),
  'rundll32.exe': p('运行 DLL', 'Run DLL', 'Windows 用来调用 DLL 中函数的宿主；具体用途取决于命令行参数。', 'Host for calling functions inside DLLs; its purpose depends on the command line.', 'system', 'caution'),
  'spoolsv.exe': p('打印后台处理', 'Print Spooler', '管理打印队列；结束会导致打印中断，重新启动后恢复。', 'Manages the print queue.', 'system', 'caution'),
  'audiodg.exe': p('音频设备图形隔离', 'Audio Device Graph Isolation', '处理音频引擎与音效，结束会导致声音短暂中断。', 'Runs the audio engine; ending it briefly interrupts sound.', 'system', 'normal'),
  'wmiprvse.exe': p('WMI 提供程序宿主', 'WMI Provider Host', '为 WMI 查询提供程序宿主，很多系统工具依赖它。', 'Hosts WMI providers used by many management tools.', 'system', 'caution'),
  'wmiapsrv.exe': p('WMI 性能适配器', 'WMI Performance Adapter', '提供性能计数器数据。', 'Supplies performance counter data.', 'system', 'normal'),
  'unsecapp.exe': p('WMI 回调宿主', 'WMI Callback Host', '为 WMI 事件回调提供宿主。', 'Hosts WMI event callbacks.', 'system', 'normal'),
  'aggregatorhost.exe': p('聚合宿主', 'Aggregator Host', 'Windows 内部用于聚合通知/状态的辅助进程。', 'Internal Windows helper for aggregating notifications.', 'system', 'normal'),
  'wlanext.exe': p('无线网络扩展', 'WLAN Extension', '为无线网络服务提供扩展宿主。', 'Extension host for the WLAN service.', 'system', 'normal'),
  'wudfhost.exe': p('用户模式驱动宿主', 'User-Mode Driver Host', '承载用户模式驱动程序框架驱动。', 'Hosts User-Mode Driver Framework drivers.', 'system', 'caution'),
  'wsctrlsvc.exe': p('Windows 安全中心辅助', 'Windows Security Center', '安全中心相关辅助进程。', 'Helper process for Windows Security.', 'system', 'normal'),
  'wslservice.exe': p('WSL 服务', 'WSL Service', 'Windows Subsystem for Linux 的服务进程，启动 WSL 发行版时使用。', 'Service behind Windows Subsystem for Linux.', 'dev', 'normal'),
  'securityhealthservice.exe': p('安全中心服务', 'Windows Security Service', 'Windows 安全中心的后台服务。', 'Backs the Windows Security app.', 'security', 'caution'),
  'securityhealthsystray.exe': p('安全中心托盘', 'Security Health Tray', '任务栏里的安全中心图标。', 'Taskbar icon for Windows Security.', 'security', 'normal'),
  'msmpeng.exe': p('Microsoft Defender 防病毒', 'Microsoft Defender Antivirus', 'Windows 自带杀毒引擎；结束后防护暂停，系统会尝试重启它。', 'The built-in antivirus engine; ending it pauses protection until it restarts.', 'security', 'caution'),
  'nissrv.exe': p('Defender 网络检查', 'Defender Network Inspection', 'Defender 的网络检测服务组件。', 'Network inspection component of Defender.', 'security', 'caution'),
  'smartscreen.exe': p('SmartScreen', 'SmartScreen', '检查下载文件与网站的信誉。', 'Reputation checks for downloads and websites.', 'security', 'caution'),
  'lockapp.exe': p('锁屏', 'Lock App', 'Windows 锁屏界面。', 'The Windows lock screen.', 'system', 'caution'),
  'taskmgr.exe': p('任务管理器', 'Task Manager', 'Windows 自带的任务管理器。', 'The built-in Task Manager.', 'system', 'normal'),
  'notepad.exe': p('记事本', 'Notepad', 'Windows 自带的文本编辑器。', 'The built-in text editor.', 'utility', 'normal'),
  'powershell.exe': p('PowerShell', 'PowerShell', 'Windows 命令行与脚本宿主；本插件的采集/操作也通过 PowerShell 完成。', 'Windows command shell and scripting host; this plugin also uses it for collection.', 'dev', 'normal'),
  'pwsh.exe': p('PowerShell 7', 'PowerShell 7', '新版跨平台 PowerShell 的命令行宿主。', 'The newer cross-platform PowerShell host.', 'dev', 'normal'),
  'cmd.exe': p('命令提示符', 'Command Prompt', 'Windows 传统命令行宿主。', 'The classic Windows command prompt.', 'system', 'normal'),
  'regedit.exe': p('注册表编辑器', 'Registry Editor', 'Windows 注册表编辑器。', 'The Windows registry editor.', 'system', 'caution'),
  'mmc.exe': p('管理控制台', 'Microsoft Management Console', '承载服务、事件查看器等管理单元。', 'Hosts administrative snap-ins such as services and event viewer.', 'system', 'normal'),
  'msiexec.exe': p('Windows 安装程序', 'Windows Installer', '安装、修复和卸载 MSI 软件包。', 'Installs, repairs and removes MSI packages.', 'system', 'caution'),
  'tiworker.exe': p('Windows 模块安装', 'Windows Modules Installer Worker', '后台安装 Windows 更新与组件。', 'Installs Windows updates and components in the background.', 'system', 'caution'),
  'trustedinstaller.exe': p('TrustedInstaller', 'TrustedInstaller', '维护 Windows 组件存储，处理更新时出现。', 'Maintains the Windows component store during servicing.', 'system', 'caution'),
  'sppsvc.exe': p('软件保护平台', 'Software Protection', '管理 Windows 与 Office 的激活状态。', 'Manages Windows and Office activation.', 'system', 'caution'),

  // ------------------------------------------------------------- Browsers
  'chrome.exe': p('Google Chrome', 'Google Chrome', '谷歌浏览器的进程（一个主进程 + 多个渲染/扩展进程）。', 'Google Chrome process (a browser process plus renderers and extensions).', 'browser', 'normal'),
  'msedge.exe': p('Microsoft Edge', 'Microsoft Edge', '微软 Edge 浏览器的进程。', 'Microsoft Edge browser process.', 'browser', 'normal'),
  'msedgewebview2.exe': p('Edge WebView2', 'Edge WebView2', '很多应用内嵌网页（如 Office、输入法、聊天工具）使用 Edge 内核渲染界面。', 'Embedded Edge runtime used by many apps to render web UI.', 'system', 'normal'),
  'firefox.exe': p('Mozilla Firefox', 'Mozilla Firefox', '火狐浏览器进程。', 'Mozilla Firefox browser process.', 'browser', 'normal'),
  'brave.exe': p('Brave', 'Brave', 'Brave 浏览器进程。', 'Brave browser process.', 'browser', 'normal'),
  'opera.exe': p('Opera', 'Opera', 'Opera 浏览器进程。', 'Opera browser process.', 'browser', 'normal'),

  // --------------------------------------------------------------- Chat
  'wechat.exe': p('微信', 'WeChat', '微信电脑版主进程。', 'WeChat for Windows.', 'chat', 'normal'),
  'wechatappex.exe': p('微信小程序', 'WeChat mini programs', '微信内置的小程序/内嵌浏览器进程。', 'WeChat mini-program host.', 'chat', 'normal'),
  'qq.exe': p('QQ', 'QQ', 'QQ 电脑版进程。', 'QQ for Windows.', 'chat', 'normal'),
  'qqnt.exe': p('QQ NT', 'QQ NT', '新版 QQ（NT 架构）进程。', 'The newer QQ (NT) client.', 'chat', 'normal'),
  'dingtalk.exe': p('钉钉', 'DingTalk', '钉钉电脑版主进程。', 'DingTalk for Windows.', 'chat', 'normal'),
  'dingtalklauncher.exe': p('钉钉启动器', 'DingTalk launcher', '钉钉的启动/更新引导进程。', 'Launcher and updater for DingTalk.', 'chat', 'normal'),
  'doubao.exe': p('豆包', 'Doubao', '字节跳动的豆包 AI 桌面客户端。', 'ByteDance Doubao AI desktop client.', 'chat', 'normal'),
  'feishu.exe': p('飞书', 'Feishu', '飞书（Lark）桌面客户端进程。', 'Feishu (Lark) desktop client.', 'chat', 'normal'),
  'lark.exe': p('Lark', 'Lark', 'Lark 国际版桌面客户端。', 'Lark international desktop client.', 'chat', 'normal'),
  'wxwork.exe': p('企业微信', 'WeCom', '企业微信桌面客户端。', 'WeCom desktop client.', 'chat', 'normal'),
  'wemeetapp.exe': p('腾讯会议', 'Tencent Meeting', '腾讯会议桌面客户端。', 'Tencent Meeting desktop client.', 'chat', 'normal'),
  'zoom.exe': p('Zoom', 'Zoom', 'Zoom 会议客户端。', 'Zoom meeting client.', 'chat', 'normal'),
  'teams.exe': p('Microsoft Teams', 'Microsoft Teams', 'Microsoft Teams 经典客户端。', 'The classic Microsoft Teams client.', 'chat', 'normal'),
  'ms-teams.exe': p('Microsoft Teams', 'Microsoft Teams', '新版 Microsoft Teams 客户端。', 'The new Microsoft Teams client.', 'chat', 'normal'),
  'slack.exe': p('Slack', 'Slack', 'Slack 桌面客户端。', 'Slack desktop client.', 'chat', 'normal'),
  'discord.exe': p('Discord', 'Discord', 'Discord 语音/聊天客户端。', 'Discord voice and chat client.', 'chat', 'normal'),

  // -------------------------------------------------------------- Office
  'wps.exe': p('WPS Office', 'WPS Office', '金山 WPS 的文字/表格/演示主进程。', 'Kingsoft WPS Office main process.', 'office', 'normal'),
  'wpscloudsvr.exe': p('WPS 云服务', 'WPS Cloud service', 'WPS 的云文档同步服务进程。', 'WPS cloud document sync.', 'office', 'normal'),
  'wpscenter.exe': p('WPS 中心', 'WPS Center', 'WPS 的更新与消息中心。', 'WPS update and message center.', 'office', 'normal'),
  'ksolaunch.exe': p('WPS 启动器', 'WPS launcher', 'WPS 的启动/升级引导进程。', 'WPS launcher and updater.', 'office', 'normal'),
  'promecefpluginhost.exe': p('WPS 内嵌网页', 'WPS embedded browser', 'WPS 用内嵌浏览器渲染稻壳/云文档页面。', 'Embedded Chromium host used by WPS.', 'office', 'normal'),
  'et.exe': p('WPS 表格', 'WPS Spreadsheets', 'WPS 表格组件进程。', 'WPS Spreadsheets.', 'office', 'normal'),
  'wpp.exe': p('WPS 演示', 'WPS Presentation', 'WPS 演示组件进程。', 'WPS Presentation.', 'office', 'normal'),
  'winword.exe': p('Microsoft Word', 'Microsoft Word', 'Word 文档进程。', 'Microsoft Word.', 'office', 'normal'),
  'excel.exe': p('Microsoft Excel', 'Microsoft Excel', 'Excel 表格进程。', 'Microsoft Excel.', 'office', 'normal'),
  'powerpnt.exe': p('Microsoft PowerPoint', 'Microsoft PowerPoint', 'PowerPoint 演示进程。', 'Microsoft PowerPoint.', 'office', 'normal'),
  'outlook.exe': p('Microsoft Outlook', 'Microsoft Outlook', 'Outlook 邮件客户端。', 'Microsoft Outlook.', 'office', 'normal'),

  // ---------------------------------------------------------------- Cloud
  'onedrive.exe': p('OneDrive', 'OneDrive', '微软 OneDrive 网盘同步客户端。', 'Microsoft OneDrive sync client.', 'cloud', 'normal'),
  'onedrive.sync.service.exe': p('OneDrive 同步服务', 'OneDrive sync service', 'OneDrive 的文件同步后台服务。', 'Background file-sync service for OneDrive.', 'cloud', 'normal'),
  'dropbox.exe': p('Dropbox', 'Dropbox', 'Dropbox 网盘同步客户端。', 'Dropbox sync client.', 'cloud', 'normal'),
  'baidunetdisk.exe': p('百度网盘', 'Baidu Netdisk', '百度网盘客户端主进程。', 'Baidu Netdisk client.', 'cloud', 'normal'),
  'yundetectservice.exe': p('百度网盘检测服务', 'Baidu Netdisk detector', '百度网盘的启动检测/辅助服务。', 'Startup helper for Baidu Netdisk.', 'cloud', 'normal'),
  'quarkclouddrive.exe': p('夸克网盘', 'Quark Cloud Drive', '夸克网盘同步客户端。', 'Quark Cloud Drive client.', 'cloud', 'normal'),

  // ------------------------------------------------------------- Security
  'hipsdaemon.exe': p('火绒安全服务', 'Huorong security service', '火绒安全的实时防护服务进程。', 'Huorong Security real-time protection service.', 'security', 'caution'),
  'hipstray.exe': p('火绒安全托盘', 'Huorong tray', '火绒安全的托盘图标与界面进程。', 'Huorong Security tray UI.', 'security', 'normal'),
  'sysdiag.exe': p('火绒诊断', 'Huorong diagnostics', '火绒的安全诊断组件。', 'Huorong Security diagnostics.', 'security', 'normal'),
  'mspcmanagerservice.exe': p('腾讯电脑管家服务', 'Tencent PC Manager service', '腾讯电脑管家的后台服务。', 'Tencent PC Manager background service.', 'security', 'caution'),
  'qqpctray.exe': p('腾讯电脑管家托盘', 'Tencent PC Manager tray', '腾讯电脑管家的托盘与主界面。', 'Tencent PC Manager tray UI.', 'security', 'normal'),
  '360tray.exe': p('360 安全卫士', '360 Total Security', '360 安全卫士的托盘进程。', '360 Total Security tray.', 'security', 'normal'),
  '360se.exe': p('360 安全浏览器', '360 Secure Browser', '360 浏览器进程。', '360 Secure Browser.', 'browser', 'normal'),
  'zhuodongfangyu.exe': p('360 主动防御', '360 proactive defense', '360 的主动防御模块。', '360 proactive defense module.', 'security', 'caution'),

  // -------------------------------------------------------------- Gaming
  'steam.exe': p('Steam', 'Steam', 'Steam 游戏平台客户端。', 'Steam client.', 'gaming', 'normal'),
  'steamwebhelper.exe': p('Steam 内嵌网页', 'Steam web helper', 'Steam 的商店/好友界面渲染进程。', 'Steam store and friends UI host.', 'gaming', 'normal'),
  'epicgameslauncher.exe': p('Epic Games 启动器', 'Epic Games Launcher', 'Epic 游戏商城的启动器。', 'Epic Games Store launcher.', 'gaming', 'normal'),
  'eadesktop.exe': p('EA 桌面', 'EA Desktop', 'EA 游戏客户端。', 'EA Desktop app.', 'gaming', 'normal'),
  'eabackgroundservice.exe': p('EA 后台服务', 'EA background service', 'EA 客户端的后台服务。', 'EA client background service.', 'gaming', 'normal'),
  'ubisoftconnect.exe': p('Ubisoft Connect', 'Ubisoft Connect', '育碧游戏客户端。', 'Ubisoft Connect client.', 'gaming', 'normal'),
  'battle.net.exe': p('战网', 'Battle.net', '暴雪战网客户端。', 'Battle.net client.', 'gaming', 'normal'),
  'leigod.exe': p('雷神加速器', 'LeiGod accelerator', '雷神游戏加速器客户端。', 'LeiGod game accelerator.', 'gaming', 'normal'),
  'apex.exe': p('雷神加速器组件', 'LeiGod component', '雷神加速器的客户端组件（lmspeed）。', 'LeiGod accelerator component (lmspeed).', 'gaming', 'normal'),
  'mumuplayer.exe': p('MuMu 模拟器', 'MuMu Player', '网易 MuMu 安卓模拟器主进程。', 'NetEase MuMu Android emulator.', 'gaming', 'normal'),
  'mumuplayerservice.exe': p('MuMu 模拟器服务', 'MuMu Player service', 'MuMu 模拟器的后台服务。', 'MuMu Player background service.', 'gaming', 'normal'),
  'nemuplayer.exe': p('MuMu 模拟器内核', 'MuMu Player engine', 'MuMu 模拟器的虚拟机/引擎进程。', 'MuMu Player emulation engine.', 'gaming', 'normal'),

  // ------------------------------------------------------------ Hardware
  'nvcontainer.exe': p('NVIDIA 容器', 'NVIDIA Container', '英伟达显卡驱动的容器服务宿主。', 'NVIDIA driver container host.', 'hardware', 'normal'),
  'nvdisplay.container.exe': p('NVIDIA 显示容器', 'NVIDIA Display Container', '负责 NVIDIA 控制面板与显示相关服务。', 'NVIDIA display services and control panel.', 'hardware', 'normal'),
  'nvsphelper64.exe': p('NVIDIA 服务助手', 'NVIDIA service helper', 'NVIDIA 显示服务的辅助进程。', 'Helper for NVIDIA display services.', 'hardware', 'normal'),
  'nvidia overlay.exe': p('NVIDIA 覆盖层', 'NVIDIA Overlay', 'NVIDIA 游戏内覆盖层（录制/性能叠加）。', 'NVIDIA in-game overlay.', 'hardware', 'normal'),
  'nvtray.exe': p('NVIDIA 托盘', 'NVIDIA tray', 'NVIDIA 控制面板的托盘图标。', 'NVIDIA tray icon.', 'hardware', 'normal'),
  'amdrsserv.exe': p('AMD Radeon 服务', 'AMD Radeon service', 'AMD 显卡驱动的后台服务。', 'AMD Radeon background service.', 'hardware', 'normal'),
  'radeonsoftware.exe': p('AMD Radeon 软件', 'AMD Radeon Software', 'AMD 显卡控制面板与游戏设置。', 'AMD Radeon Software.', 'hardware', 'normal'),
  'asus_framework.exe': p('华硕框架', 'ASUS Framework', '华硕 Armoury Crate 等软件的基础框架进程。', 'ASUS Armoury Crate framework process.', 'hardware', 'normal'),
  'armourycrate.exe': p('Armoury Crate', 'Armoury Crate', '华硕 ROG 的灯光、风扇与性能控制中心。', 'ASUS ROG lighting, fan and performance control.', 'hardware', 'normal'),
  'armourycrate.service.exe': p('Armoury Crate 服务', 'Armoury Crate service', 'Armoury Crate 的后台服务。', 'Armoury Crate background service.', 'hardware', 'normal'),
  'armourycrate.usersessionhelper.exe': p('Armoury Crate 会话助手', 'Armoury Crate session helper', 'Armoury Crate 在当前登录会话中的助手进程。', 'Armoury Crate helper in the user session.', 'hardware', 'normal'),
  'armourysocketserver.exe': p('Armoury 套接字服务', 'Armoury socket server', 'Armoury Crate 与设备/插件通信的本地服务。', 'Local socket service used by Armoury Crate.', 'hardware', 'normal'),
  'armouryswagent.exe': p('Armoury 软件代理', 'Armoury software agent', 'Armoury Crate 的软件控制代理。', 'Armoury Crate software agent.', 'hardware', 'normal'),
  'rogliveservice.exe': p('ROG Live Service', 'ROG Live Service', 'ROG 设备的实时状态与灯效服务。', 'ROG live status and lighting service.', 'hardware', 'normal'),
  'lightingservice.exe': p('灯效服务', 'Lighting Service', '华硕主板的灯效控制服务。', 'ASUS motherboard lighting control.', 'hardware', 'normal'),
  'asuscertservice.exe': p('华硕证书服务', 'ASUS certificate service', '华硕软件更新与安全通信使用的证书服务。', 'ASUS certificate service for updates.', 'hardware', 'normal'),
  'asusfancontrolservice.exe': p('华硕风扇控制', 'ASUS fan control', '华硕主板的风扇转速控制服务，结束可能导致风扇策略失效。', 'ASUS fan control service; ending it can drop fan curves.', 'hardware', 'caution'),
  'atkexcomsvc.exe': p('华硕 ATK 服务', 'ASUS ATK service', '华硕主板/笔记本的快捷键与硬件控制服务。', 'ASUS ATK hotkey and hardware service.', 'hardware', 'normal'),
  'aac3572mbhal_x86.exe': p('华硕音频硬件抽象层', 'ASUS audio HAL', '华硕主板音频驱动的硬件抽象层进程。', 'ASUS motherboard audio hardware abstraction.', 'hardware', 'caution'),
  'aackingstondramhal_x86.exe': p('内存灯效 HAL', 'DRAM lighting HAL', '金士顿内存灯效的华硕控制组件。', 'Kingston DRAM lighting HAL used by ASUS.', 'hardware', 'normal'),
  'aac3572dramhal_x86.exe': p('内存灯效 HAL', 'DRAM lighting HAL', '内存灯效的硬件抽象层组件。', 'DRAM lighting hardware abstraction.', 'hardware', 'normal'),
  'acpowernotification.exe': p('电源通知', 'AC power notification', '华硕笔记本的电源/充电状态通知组件。', 'ASUS notebook AC power notification.', 'hardware', 'normal'),
  'noisecancelingengine.exe': p('降噪引擎', 'Noise cancelling engine', '华硕耳机的降噪控制组件。', 'ASUS headset noise-cancelling control.', 'hardware', 'normal'),
  'ledcontrolservice3.exe': p('音频灯效控制', 'Audio LED control', '华硕音频设备的灯效控制组件。', 'ASUS audio LED control.', 'hardware', 'normal'),
  'ravcpl64.exe': p('Realtek 音频控制', 'Realtek audio control', '瑞昱声卡的音频管理器托盘程序。', 'Realtek audio manager tray.', 'hardware', 'normal'),
  'rtkauduservice64.exe': p('Realtek 音频服务', 'Realtek audio service', '瑞昱声卡的音频后台服务。', 'Realtek audio background service.', 'hardware', 'normal'),
  'rstmwservice.exe': p('Intel RST 服务', 'Intel RST service', '英特尔快速存储技术的后台服务。', 'Intel Rapid Storage Technology service.', 'hardware', 'caution'),
  'jhi_service.exe': p('Intel JHI 服务', 'Intel JHI service', '英特尔主机接口服务（ME/安全相关）。', 'Intel host interface service.', 'hardware', 'caution'),
  'wmiregistrationservice.exe': p('WMI 注册服务', 'WMI registration service', '华硕软件的 WMI 注册辅助服务。', 'ASUS WMI registration helper.', 'hardware', 'normal'),

  // --------------------------------------------------------------- Media
  'lively.exe': p('Lively 壁纸', 'Lively Wallpaper', '动态桌面壁纸引擎。', 'Animated desktop wallpaper engine.', 'media', 'normal'),
  'vlc.exe': p('VLC 播放器', 'VLC media player', 'VLC 视频播放器。', 'VLC media player.', 'media', 'normal'),
  'potplayermini64.exe': p('PotPlayer', 'PotPlayer', 'PotPlayer 视频播放器。', 'PotPlayer media player.', 'media', 'normal'),
  'mpv.exe': p('mpv 播放器', 'mpv player', 'mpv 视频播放器。', 'mpv media player.', 'media', 'normal'),
  'spotify.exe': p('Spotify', 'Spotify', 'Spotify 音乐客户端。', 'Spotify music client.', 'media', 'normal'),
  'cloudmusic.exe': p('网易云音乐', 'NetEase Cloud Music', '网易云音乐客户端。', 'NetEase Cloud Music client.', 'media', 'normal'),
  'qqmusic.exe': p('QQ 音乐', 'QQ Music', 'QQ 音乐客户端。', 'QQ Music client.', 'media', 'normal'),

  // ---------------------------------------------------------------- Tools
  'snipaste.exe': p('Snipaste', 'Snipaste', '截图与贴图工具。', 'Screenshot and paste-image utility.', 'utility', 'normal'),
  'everything.exe': p('Everything', 'Everything', '本地文件名快速搜索工具。', 'Instant file-name search utility.', 'utility', 'normal'),
  'sunloginclient.exe': p('向日葵远程控制', 'Sunlogin remote control', '向日葵远程控制客户端。', 'Sunlogin remote desktop client.', 'remote', 'normal'),
  'todesk.exe': p('ToDesk', 'ToDesk', 'ToDesk 远程控制客户端。', 'ToDesk remote desktop client.', 'remote', 'normal'),
  'anydesk.exe': p('AnyDesk', 'AnyDesk', 'AnyDesk 远程控制客户端。', 'AnyDesk remote desktop client.', 'remote', 'normal'),
  'rustdesk.exe': p('RustDesk', 'RustDesk', '开源的远程控制客户端。', 'Open-source remote desktop client.', 'remote', 'normal'),

  // ----------------------------------------------------------- Dev tools
  'deepseek harness.exe': p('DeepSeek Harness', 'DeepSeek Harness', '正在运行本插件的 DeepSeek Harness 桌面应用（Host/界面进程）。', 'The DeepSeek Harness desktop app that runs this panel.', 'dev', 'protected'),
  'node.exe': p('Node.js', 'Node.js', 'Node.js 运行时；可能是开发服务器、脚本或本插件的宿主。', 'Node.js runtime; could be a dev server, a script or a host.', 'dev', 'caution'),
  'python.exe': p('Python', 'Python', 'Python 解释器运行的脚本或服务。', 'A Python script or service.', 'dev', 'normal'),
  'pythonw.exe': p('Python（无窗口）', 'Python (windowless)', '后台运行的 Python 程序。', 'A windowless Python program.', 'dev', 'normal'),
  'git.exe': p('Git', 'Git', 'Git 版本控制命令。', 'Git version control.', 'dev', 'normal'),
  'code.exe': p('Visual Studio Code', 'Visual Studio Code', 'VS Code 编辑器及其扩展宿主。', 'VS Code editor and extension host.', 'dev', 'normal'),
  'cursor.exe': p('Cursor', 'Cursor', 'Cursor 编辑器及其扩展宿主。', 'Cursor editor and extension host.', 'dev', 'normal'),
  'idea64.exe': p('IntelliJ IDEA', 'IntelliJ IDEA', 'JetBrains IDEA 集成开发环境。', 'JetBrains IntelliJ IDEA.', 'dev', 'normal'),
  'docker desktop.exe': p('Docker Desktop', 'Docker Desktop', 'Docker 桌面版管理器。', 'Docker Desktop.', 'dev', 'normal'),
  'com.docker.backend.exe': p('Docker 后台', 'Docker backend', 'Docker 引擎的后台进程。', 'Docker engine backend.', 'dev', 'normal'),
  'xshell.exe': p('Xshell', 'Xshell', 'SSH 终端客户端。', 'SSH terminal client.', 'dev', 'normal'),
  'tabby.exe': p('Tabby', 'Tabby', '现代化终端客户端。', 'Modern terminal client.', 'dev', 'normal'),
  'navicat.exe': p('Navicat', 'Navicat', '数据库管理客户端。', 'Database management client.', 'dev', 'normal'),
  'postman.exe': p('Postman', 'Postman', 'API 调试客户端。', 'API testing client.', 'dev', 'normal'),

  // ---------------------------------------------------------------- VPN
  'openvpnserv.exe': p('OpenVPN 服务', 'OpenVPN service', 'OpenVPN 的后台连接服务。', 'OpenVPN background service.', 'vpn', 'normal'),
  'openvpnserv2.exe': p('OpenVPN 服务', 'OpenVPN service', 'OpenVPN 2 的后台连接服务。', 'OpenVPN 2 background service.', 'vpn', 'normal'),
  'openvpn-gui.exe': p('OpenVPN GUI', 'OpenVPN GUI', 'OpenVPN 的托盘图形界面。', 'OpenVPN tray GUI.', 'vpn', 'normal'),
  'openvpnconnect.exe': p('OpenVPN Connect', 'OpenVPN Connect', 'OpenVPN Connect 客户端。', 'OpenVPN Connect client.', 'vpn', 'normal'),
  'clash-verge.exe': p('Clash Verge', 'Clash Verge', 'Clash 代理客户端的图形界面。', 'Clash Verge proxy client UI.', 'vpn', 'normal'),
  'verge-mihomo.exe': p('Clash 内核', 'Clash core', 'Clash Verge 使用的代理内核。', 'Proxy core used by Clash Verge.', 'vpn', 'normal'),
  'mihomo.exe': p('Mihomo 内核', 'Mihomo core', 'Mihomo 代理内核。', 'Mihomo proxy core.', 'vpn', 'normal'),
  'ealauncher.exe': p('EA 启动器', 'EA launcher', 'EA 游戏客户端的启动/更新引导进程。', 'Launcher for the EA app.', 'gaming', 'normal'),
  'startup_runner.exe': p('游戏启动器', 'Game launcher', '游戏的登录启动引导程序（例如洛克王国世界的启动器）。', 'A game logon launcher such as the one bundled with 洛克王国：世界.', 'gaming', 'normal'),
  'helper-service.exe': p('雷神加速器助手', 'LeiGod helper service', '雷神加速器的本地辅助服务，用于网络加速。', 'Local helper service for the LeiGod game accelerator.', 'gaming', 'normal'),
  'p508poweragent.exe': p('ROG 鼠标电源代理', 'ROG mouse power agent', 'ROG 无线鼠标的电量与灯效代理。', 'Power and lighting agent for ROG wireless mice.', 'hardware', 'normal'),
  'taskschedulertool_armourysocketserver.exe': p('Armoury 套接字服务', 'Armoury socket server', 'Armoury Crate 与设备/插件通信的本地服务。', 'Local socket service used by Armoury Crate.', 'hardware', 'normal'),
  'aac3572mbhal_x64.exe': p('华硕音频硬件抽象层', 'ASUS audio HAL', '华硕主板音频驱动的硬件抽象层进程。', 'ASUS motherboard audio hardware abstraction.', 'hardware', 'caution'),
  'aac3572dramhal_x64.exe': p('内存灯效 HAL', 'DRAM lighting HAL', '内存灯效的硬件抽象层组件。', 'DRAM lighting hardware abstraction.', 'hardware', 'normal'),
  'extensioncardhal_x86.exe': p('扩展卡硬件抽象层', 'Extension card HAL', '华硕扩展卡（音频/网卡）的硬件抽象层组件。', 'ASUS extension card hardware abstraction.', 'hardware', 'normal'),
  'devicecensus.exe': p('设备统计', 'Device census', 'Windows 收集设备与体验数据。', 'Windows device and experience telemetry.', 'system', 'normal'),
  'provtool.exe': p('预配工具', 'Provisioning tool', 'Windows 登录时应用预配包与策略。', 'Applies provisioning packages during logon.', 'system', 'normal'),
  'spaceagent.exe': p('存储空间代理', 'Storage Spaces agent', '存储空间/磁盘管理的辅助进程。', 'Storage Spaces helper.', 'system', 'normal'),
  'wermgr.exe': p('错误报告管理器', 'Windows Error Reporting', '收集并上报程序崩溃信息。', 'Collects and reports crash information.', 'system', 'normal'),
  'dsregcmd.exe': p('设备注册命令', 'Device registration', 'Azure AD/工作账户的设备注册与检查。', 'Device join and registration helper.', 'system', 'normal'),
  'dxgiadaptercache.exe': p('DXGI 适配器缓存', 'DXGI adapter cache', '缓存显卡适配器信息。', 'Caches graphics adapter information.', 'system', 'normal'),
  'directxdatabaseupdater.exe': p('DirectX 数据库更新', 'DirectX database updater', '维护 DirectX 的显卡数据库。', 'Maintains the DirectX adapter database.', 'system', 'normal'),
  'securebootencodeuefi.exe': p('安全启动 UEFI 编码', 'Secure Boot UEFI encode', '写入安全启动相关 UEFI 变量。', 'Writes Secure Boot UEFI variables.', 'system', 'normal'),
  'mdmdiagnosticstool.exe': p('MDM 诊断工具', 'MDM diagnostics', '收集移动设备管理诊断信息。', 'Collects MDM diagnostics.', 'system', 'normal'),
  'onedrivelauncher.exe': p('OneDrive 启动器', 'OneDrive launcher', '登录时拉起 OneDrive 的引导进程。', 'Starts OneDrive at logon.', 'cloud', 'normal'),
  'appidcertstorecheck.exe': p('应用标识证书检查', 'App identity certificate check', '检查应用标识证书存储。', 'Checks the app identity certificate store.', 'system', 'normal'),
  'userinit.exe': p('用户登录初始化', 'User init', '用户登录后初始化会话并启动外壳。', 'Initialises the user session after logon.', 'system', 'caution'),
  'logonui.exe': p('登录界面', 'Logon UI', 'Windows 的登录与锁屏界面。', 'The Windows logon and lock UI.', 'system', 'caution'),
  'wsappx.exe': p('商店应用服务', 'Store app service', '为商店应用提供部署与运行时支持。', 'Supports Store app deployment.', 'system', 'normal'),
}

export const SERVICES = {
  // --------------------------------------------------------- Windows core
  'rpcss': { zh: '远程过程调用 (RPC)', en: 'Remote Procedure Call', purpose: 'Windows 的基础通信服务，几乎所有系统组件都依赖它。', risk: 'critical' },
  'dcomlaunch': { zh: 'DCOM 服务进程启动器', en: 'DCOM Server Process Launcher', purpose: '启动 DCOM 组件，系统核心服务之一。', risk: 'critical' },
  'eventlog': { zh: 'Windows 事件日志', en: 'Windows Event Log', purpose: '记录系统、应用和安全事件。', risk: 'critical' },
  'winmgmt': { zh: 'Windows 管理规范', en: 'WMI', purpose: 'WMI 查询与管理接口，本插件也用它采集信息。', risk: 'critical' },
  'plugplay': { zh: '即插即用', en: 'Plug and Play', purpose: '识别并加载硬件设备。', risk: 'critical' },
  'power': { zh: '电源', en: 'Power', purpose: '管理电源策略与睡眠/唤醒。', risk: 'critical' },
  'samss': { zh: '安全账户管理器', en: 'Security Accounts Manager', purpose: '管理本地账户与安全数据库。', risk: 'critical' },
  'wuauserv': { zh: 'Windows 更新', en: 'Windows Update', purpose: '下载并安装 Windows 更新。', risk: 'caution' },
  'bits': { zh: '后台智能传输', en: 'Background Intelligent Transfer', purpose: '为更新和商店应用提供后台下载。', risk: 'caution' },
  'wscsvc': { zh: '安全中心', en: 'Security Center', purpose: '汇总杀毒、防火墙等安全状态。', risk: 'caution' },
  'windefend': { zh: 'Microsoft Defender 防病毒', en: 'Microsoft Defender Antivirus', purpose: 'Windows 自带杀毒防护。', risk: 'caution' },
  'mpssvc': { zh: 'Windows 防火墙', en: 'Windows Defender Firewall', purpose: '过滤网络流量。', risk: 'caution' },
  'dnscache': { zh: 'DNS 客户端', en: 'DNS Client', purpose: '缓存域名解析结果。', risk: 'caution' },
  'spooler': { zh: '打印后台处理', en: 'Print Spooler', purpose: '管理打印队列；禁用后无法打印。', risk: 'caution' },
  'wsearch': { zh: 'Windows 搜索', en: 'Windows Search', purpose: '文件、邮件与开始菜单搜索索引。', risk: 'caution' },
  'sysmain': { zh: 'SysMain (Superfetch)', en: 'SysMain', purpose: '预读常用程序以加快启动。', risk: 'normal' },
  'themes': { zh: '主题', en: 'Themes', purpose: '应用 Windows 主题与视觉样式。', risk: 'normal' },
  'audiosrv': { zh: 'Windows 音频', en: 'Windows Audio', purpose: '管理音频设备与音量。', risk: 'caution' },
  'audioendpointbuilder': { zh: '音频终结点生成器', en: 'Audio Endpoint Builder', purpose: '枚举与管理音频终结点。', risk: 'caution' },
  'cryptsvc': { zh: '加密服务', en: 'Cryptographic Services', purpose: '验证签名、管理证书。', risk: 'caution' },
  'trustedinstaller': { zh: 'Windows 模块安装', en: 'Windows Modules Installer', purpose: '安装与维护 Windows 更新组件。', risk: 'caution' },
  'schedule': { zh: '任务计划程序', en: 'Task Scheduler', purpose: '按计划运行任务。', risk: 'caution' },
  'seclogon': { zh: 'Secondary Logon', en: 'Secondary Logon', purpose: '支持以其他用户身份运行程序（如 UAC 提权）。', risk: 'caution' },
  'diagtrack': { zh: '连接用户体验和遥测', en: 'Connected User Experiences and Telemetry', purpose: 'Windows 体验与诊断数据的上报服务。', risk: 'normal' },
  'wlidsvc': { zh: 'Microsoft 账户登录助手', en: 'Microsoft Account Sign-in Assistant', purpose: '支持微软账户登录。', risk: 'normal' },
  'tokenbroker': { zh: '令牌代理', en: 'Token Broker', purpose: '为应用获取微软账户令牌。', risk: 'normal' },
  'cdpsvc': { zh: '连接设备平台服务', en: 'Connected Devices Platform', purpose: '设备间连接与共享。', risk: 'normal' },
  'staterepository': { zh: '状态存储库服务', en: 'State Repository', purpose: '为 UWP 应用保存状态。', risk: 'normal' },
  'appinfo': { zh: '应用程序信息', en: 'Application Information', purpose: '支持 UWP 应用启动与权限。', risk: 'normal' },
  'appidsvc': { zh: '应用程序标识', en: 'Application Identity', purpose: '校验应用身份。', risk: 'normal' },
  'brokerinfrastructure': { zh: '代理基础结构', en: 'Background Tasks Infrastructure', purpose: '调度后台任务。', risk: 'normal' },
  'systemeventsbroker': { zh: '系统事件代理', en: 'System Events Broker', purpose: '协调系统事件与后台任务。', risk: 'normal' },
  'coremessaging': { zh: '核心消息传递', en: 'Core Messaging', purpose: '系统组件间的消息通信。', risk: 'normal' },
  'lanmanworkstation': { zh: '工作站', en: 'Workstation', purpose: '访问网络共享。', risk: 'caution' },
  'lanmanserver': { zh: '服务器', en: 'Server', purpose: '提供 SMB 文件共享。', risk: 'normal' },
  'dhcp': { zh: 'DHCP 客户端', en: 'DHCP Client', purpose: '自动获取 IP 地址。', risk: 'caution' },
  'nsi': { zh: '网络存储接口', en: 'Network Store Interface', purpose: '维护网络配置状态。', risk: 'caution' },
  'netprofm': { zh: '网络列表', en: 'Network List', purpose: '管理网络连接配置。', risk: 'normal' },
  'nlasvc': { zh: '网络连接辅助', en: 'Network Location Awareness', purpose: '识别当前网络位置。', risk: 'normal' },
  'werSvc': { zh: 'Windows 错误报告', en: 'Windows Error Reporting', purpose: '收集并向微软报告崩溃信息。', risk: 'normal' },
  'w32time': { zh: 'Windows 时间', en: 'Windows Time', purpose: '与时间服务器同步时钟。', risk: 'normal' },
  'sppsvc': { zh: '软件保护平台', en: 'Software Protection', purpose: 'Windows/Office 激活。', risk: 'normal' },
  'msiserver': { zh: 'Windows Installer', en: 'Windows Installer', purpose: '安装、修复 MSI 软件。', risk: 'normal' },
  'usermanager': { zh: '用户管理器', en: 'User Manager', purpose: '管理多用户会话与用户服务。', risk: 'caution' },
  'gpsvc': { zh: '组策略客户端', en: 'Group Policy Client', purpose: '应用组策略设置。', risk: 'caution' },
  'profSvc': { zh: '用户配置文件服务', en: 'User Profile Service', purpose: '加载与卸载用户配置文件。', risk: 'caution' },
  'wcmsvc': { zh: 'Windows 连接管理器', en: 'Windows Connection Manager', purpose: '自动连接网络。', risk: 'normal' },
  'deviceassociation': { zh: '设备关联服务', en: 'Device Association Service', purpose: '配对设备（蓝牙等）。', risk: 'normal' },
  'wudfsvc': { zh: 'Windows 用户模式驱动框架', en: 'Windows User Mode Driver Framework', purpose: '承载用户模式驱动。', risk: 'normal' },
  'shellhwdetection': { zh: '硬件检测', en: 'Hardware Detection', purpose: '检测硬件变化并触发自动播放。', risk: 'normal' },
  'wbengine': { zh: 'Windows 备份', en: 'Block Level Backup Engine', purpose: '系统备份与还原。', risk: 'normal' },

  // ------------------------------------------------------------- Vendors
  'armourycrateservice': { zh: 'Armoury Crate 服务', en: 'Armoury Crate Service', purpose: '华硕 ROG 的灯光、风扇与设备控制服务。', risk: 'normal' },
  'asuscertservice': { zh: '华硕证书服务', en: 'ASUS Certificate Service', purpose: '华硕软件更新与安全通信。', risk: 'normal' },
  'asusfancontrolservice': { zh: '华硕风扇控制', en: 'ASUS Fan Control', purpose: '主板/水冷风扇转速控制。', risk: 'caution' },
  'asus': { zh: '华硕更新服务', en: 'ASUS Update', purpose: '华硕软件与驱动的更新检查。', risk: 'normal' },
  'ascomsvc': { zh: '华硕通信服务', en: 'ASUS Com Service', purpose: '华硕软件的本地通信。', risk: 'normal' },
  'atkexcomsvc': { zh: '华硕 ATK 服务', en: 'ASUS ATK Service', purpose: '华硕快捷键与硬件控制。', risk: 'normal' },
  'hipsdaemon': { zh: '火绒安全服务', en: 'Huorong Security Service', purpose: '火绒的实时防护与驱动服务。', risk: 'caution' },
  'huorong': { zh: '火绒安全', en: 'Huorong Security', purpose: '火绒安全软件服务。', risk: 'caution' },
  'mspcmanagerservice': { zh: '腾讯电脑管家服务', en: 'Tencent PC Manager Service', purpose: '腾讯电脑管家的后台防护与清理服务。', risk: 'caution' },
  'nvcontainerlocalsystem': { zh: 'NVIDIA 本地系统容器', en: 'NVIDIA LocalSystem Container', purpose: 'NVIDIA 驱动服务的容器宿主。', risk: 'normal' },
  'nvdisplay.containerlocalsystem': { zh: 'NVIDIA 显示容器', en: 'NVIDIA Display Container LS', purpose: 'NVIDIA 显示相关服务。', risk: 'normal' },
  'rstmwservice': { zh: 'Intel RST 服务', en: 'Intel RST Service', purpose: '英特尔快速存储技术。', risk: 'caution' },
  'jhi_service': { zh: 'Intel JHI 服务', en: 'Intel JHI Service', purpose: '英特尔主机接口（ME/安全）服务。', risk: 'caution' },
  'wmiregistrationservice': { zh: 'WMI 注册服务', en: 'WMI Registration Service', purpose: '华硕软件的 WMI 注册。', risk: 'normal' },
  'openvpnserv': { zh: 'OpenVPN 服务', en: 'OpenVPN Service', purpose: 'OpenVPN 后台连接服务。', risk: 'normal' },
  'openvpnserv2': { zh: 'OpenVPN 服务', en: 'OpenVPN Service', purpose: 'OpenVPN 2 后台连接服务。', risk: 'normal' },
  'agent_ovpnconnect': { zh: 'OpenVPN Connect 代理', en: 'OpenVPN Connect Agent', purpose: 'OpenVPN Connect 的本地代理服务。', risk: 'normal' },
  'clash_verge_service': { zh: 'Clash Verge 服务', en: 'Clash Verge Service', purpose: 'Clash Verge 的系统代理/内核服务。', risk: 'normal' },
  'wslservice': { zh: 'WSL 服务', en: 'WSL Service', purpose: '启动 WSL 发行版。', risk: 'normal' },
  'gamesdk service': { zh: 'GameSDK 服务', en: 'GameSDK Service', purpose: '游戏 SDK 的后台服务。', risk: 'normal' },
  'uanetlmclientappapexhelperservice': { zh: '雷神加速器服务', en: 'LeiGod accelerator service', purpose: '雷神加速器的网络加速服务。', risk: 'normal' },
  'edgeupdate': { zh: 'Edge 更新', en: 'Microsoft Edge Update', purpose: '自动更新 Edge。', risk: 'normal' },
  'googleupdaterinternalservice': { zh: 'Google 更新服务', en: 'Google Update Service', purpose: '自动更新 Google 软件（Chrome 等）。', risk: 'normal' },
  'googleupdaterservice': { zh: 'Google 更新服务', en: 'Google Update Service', purpose: '自动更新 Google 软件（Chrome 等）。', risk: 'normal' },
  'gupdate': { zh: 'Google 更新服务', en: 'Google Update Service', purpose: '自动更新 Google 软件（Chrome 等）。', risk: 'normal' },
  'onedrive sync service': { zh: 'OneDrive 同步服务', en: 'OneDrive Sync Service', purpose: 'OneDrive 文件同步。', risk: 'normal' },
  'lightingservice': { zh: '华硕灯效服务', en: 'ASUS AURA lighting service', purpose: '华硕主板与内存的 AURA 灯效控制。', risk: 'normal' },
  'asusupdatecheck': { zh: '华硕更新检查', en: 'ASUS update check', purpose: '检查并下载华硕软件与驱动更新。', risk: 'normal' },
  'mumuremoteservice': { zh: 'MuMu 远程服务', en: 'MuMu remote service', purpose: 'MuMu 模拟器的远程/后台连接服务。', risk: 'normal' },
  'ovpnhelper_service': { zh: 'OpenVPN Connect 助手', en: 'OpenVPN Connect helper', purpose: 'OpenVPN Connect 的本地辅助服务。', risk: 'normal' },
  'openvpnserviceinteractive': { zh: 'OpenVPN 交互服务', en: 'OpenVPN Interactive Service', purpose: '让 OpenVPN GUI 等程序以服务方式建立连接。', risk: 'normal' },
  'openvpnservice': { zh: 'OpenVPNService', en: 'OpenVPNService', purpose: 'OpenVPN 的自动连接服务。', risk: 'normal' },
  'rogliveservice': { zh: 'ROG Live Service', en: 'ROG Live Service', purpose: 'ROG 设备状态与灯效服务。', risk: 'normal' },
  'xlserviceplatform': { zh: '迅雷基础服务', en: 'Xunlei base service', purpose: '迅雷下载的磁盘空间申请与浏览器下载接管服务。', risk: 'normal' },
  'usosvc': { zh: '更新协调服务', en: 'Update Orchestrator', purpose: '协调 Windows 更新的扫描、下载与安装。', risk: 'caution' },
  'dosvc': { zh: '传递优化', en: 'Delivery Optimization', purpose: '从其他设备或服务器分发 Windows 更新与商店内容。', risk: 'normal' },
  'dusmsvc': { zh: '数据使用量', en: 'Data Usage', purpose: '统计网络流量并按流量计费策略限制后台数据。', risk: 'normal' },
  'bfe': { zh: '基础筛选引擎', en: 'Base Filtering Engine', purpose: '管理防火墙与 IPsec 的筛选规则。', risk: 'caution' },
  'eventsystem': { zh: 'COM+ 事件系统', en: 'COM+ Event System', purpose: '向订阅组件分发系统事件。', risk: 'normal' },
  'coremessagingregistrar': { zh: 'CoreMessaging', en: 'CoreMessaging', purpose: '系统组件之间的消息通信。', risk: 'normal' },
  'profsvc': { zh: '用户配置文件服务', en: 'User Profile Service', purpose: '加载和卸载用户配置文件。', risk: 'caution' },
  'sens': { zh: '系统事件通知', en: 'System Event Notification', purpose: '监视系统事件并通知订阅者。', risk: 'normal' },
  'textinputmanagementservice': { zh: '文本输入管理', en: 'Text Input Management', purpose: '管理输入法、触摸键盘、手写与表情输入。', risk: 'normal' },
  'wpnservice': { zh: '推送通知服务', en: 'Windows Push Notifications', purpose: '托管通知平台与推送连接。', risk: 'normal' },
  'fontcache': { zh: '字体缓存服务', en: 'Windows Font Cache', purpose: '缓存常用字体数据以加快文字显示。', risk: 'normal' },
  'stisvc': { zh: '图像采集服务', en: 'Windows Image Acquisition', purpose: '为扫描仪和相机提供图像采集。', risk: 'normal' },
  'wlansvc': { zh: 'WLAN 自动配置', en: 'WLAN AutoConfig', purpose: '配置和连接无线网络。', risk: 'caution' },
  'storsvc': { zh: '存储服务', en: 'Storage Service', purpose: '为存储设置与外部存储扩展提供支持。', risk: 'normal' },
  'pcasvc': { zh: '程序兼容性助手', en: 'Program Compatibility Assistant', purpose: '检测老旧程序的兼容性问题。', risk: 'normal' },
  'rasman': { zh: '远程访问连接管理器', en: 'Remote Access Connection Manager', purpose: '管理拨号与 VPN 等远程连接。', risk: 'normal' },
  'rpceptmapper': { zh: 'RPC 终结点映射', en: 'RPC Endpoint Mapper', purpose: '把 RPC 接口解析到通信端口。', risk: 'caution' },
  'ikeext': { zh: 'IKE 与 AuthIP 密钥模块', en: 'IKE and AuthIP Keying Modules', purpose: '为 IPsec VPN 提供密钥交换。', risk: 'normal' },
  'iphlpsvc': { zh: 'IP 助手', en: 'IP Helper', purpose: '提供 IPv6 转换与隧道技术支持。', risk: 'normal' },
  'mapsbroker': { zh: '已下载地图管理器', en: 'Downloaded Maps Manager', purpose: '管理离线地图数据。', risk: 'normal' },
  'trkwks': { zh: '分布式链接跟踪', en: 'Distributed Link Tracking Client', purpose: '维护 NTFS 文件快捷方式与链接。', risk: 'normal' },
  'dps': { zh: '诊断策略服务', en: 'Diagnostic Policy Service', purpose: '检测并诊断 Windows 组件问题。', risk: 'normal' },
  'appreadiness': { zh: '应用就绪服务', en: 'App Readiness', purpose: '在用户登录时准备应用。', risk: 'normal' },
}

/** Vendors recognised from a FileVersionInfo CompanyName. */
export const VENDORS = [
  { match: /deepseek/i, zh: 'DeepSeek', en: 'DeepSeek' },
  { match: /microsoft/i, zh: '微软', en: 'Microsoft' },
  { match: /google/i, zh: 'Google', en: 'Google' },
  { match: /kingsoft|zhuhai/i, zh: '金山办公', en: 'Kingsoft' },
  { match: /huorong/i, zh: '火绒安全', en: 'Huorong' },
  { match: /asustek|asus/i, zh: '华硕', en: 'ASUS' },
  { match: /nvidia/i, zh: '英伟达', en: 'NVIDIA' },
  { match: /realtek/i, zh: '瑞昱', en: 'Realtek' },
  { match: /tencent/i, zh: '腾讯', en: 'Tencent' },
  { match: /baidu/i, zh: '百度', en: 'Baidu' },
  { match: /bytedance|doubao/i, zh: '字节跳动', en: 'ByteDance' },
  { match: /alibaba/i, zh: '阿里巴巴', en: 'Alibaba' },
  { match: /lmspeed|leishen|leigod/i, zh: '雷神加速器', en: 'LeiGod' },
  { match: /valve/i, zh: 'Valve', en: 'Valve' },
  { match: /electronic arts/i, zh: 'EA', en: 'Electronic Arts' },
  { match: /epic games/i, zh: 'Epic Games', en: 'Epic Games' },
  { match: /openvpn/i, zh: 'OpenVPN', en: 'OpenVPN' },
  { match: /intel/i, zh: '英特尔', en: 'Intel' },
  { match: /advanced micro devices|amd/i, zh: 'AMD', en: 'AMD' },
  { match: /logitech/i, zh: '罗技', en: 'Logitech' },
  { match: /apple/i, zh: 'Apple', en: 'Apple' },
  { match: /dropbox/i, zh: 'Dropbox', en: 'Dropbox' },
  { match: /adobe/i, zh: 'Adobe', en: 'Adobe' },
  { match: /mozilla/i, zh: 'Mozilla', en: 'Mozilla' },
  { match: /jetbrains/i, zh: 'JetBrains', en: 'JetBrains' },
  { match: /docker/i, zh: 'Docker', en: 'Docker' },
  { match: /netease/i, zh: '网易', en: 'NetEase' },
  { match: /bilibili/i, zh: '哔哩哔哩', en: 'Bilibili' },
  { match: /xiaomi/i, zh: '小米', en: 'Xiaomi' },
  { match: /huawei/i, zh: '华为', en: 'Huawei' },
  { match: /qihoo|360/i, zh: '360', en: '360' },
  { match: /xunlei|thunder/i, zh: '迅雷', en: 'Xunlei' },
  { match: /lively/i, zh: 'Lively', en: 'Lively' },
  { match: /le liu/i, zh: 'Snipaste', en: 'Snipaste' },
  { match: /sogou/i, zh: '搜狗', en: 'Sogou' },
  { match: /iflytek/i, zh: '科大讯飞', en: 'iFlytek' },
]

const HASH_LIKE = /^[0-9a-f]{32,}\.exe$/i

export function normalizeName(name) {
  return String(name ?? '').trim().toLowerCase()
}

export function systemRootPath(path) {
  if (typeof path !== 'string' || path === '') return false
  const normalized = path.replace(/\//g, '\\').toLowerCase()
  return normalized.startsWith('c:\\windows\\') || normalized === 'c:\\windows'
}

export function lookupProcess(name) {
  return PROCESSES[normalizeName(name)] ?? null
}

export function lookupService(name) {
  const normalized = normalizeName(name)
  const direct = SERVICES[normalized]
  if (direct !== undefined) return direct
  const compact = normalized.replace(/\s+/g, '')
  if (SERVICES[compact] !== undefined) return SERVICES[compact]
  const withoutVersion = normalized.replace(/[0-9]+(\.[0-9]+)+$/i, '').replace(/[_\-]?[0-9]+$/i, '')
  return SERVICES[withoutVersion] ?? SERVICES[withoutVersion.replace(/\s+/g, '')] ?? null
}

export function lookupVendor(company) {
  const value = String(company ?? '')
  if (value === '') return null
  return VENDORS.find(vendor => vendor.match.test(value)) ?? null
}

export function categoryLabel(category, lang = 'zh') {
  const entry = CATEGORY_LABELS[category] ?? CATEGORY_LABELS.unknown
  return entry[lang === 'en' ? 'en' : 'zh']
}

export function isHashLikeExe(name) {
  return HASH_LIKE.test(String(name ?? ''))
}

export function protectedReason(name, path) {
  const normalized = normalizeName(name)
  if (PROTECTED_PROCESS_NAMES.has(normalized)) {
    return { zh: 'Windows 关键进程，结束会导致系统不稳定或重启', en: 'Core Windows process; ending it can destabilise Windows' }
  }
  if (/deepseek harness\.exe$/i.test(String(name ?? '')) || /deepseek harness/i.test(String(path ?? ''))) {
    return { zh: 'DeepSeek Harness 本体，结束会关闭本面板', en: 'The DeepSeek Harness host itself; ending it closes this panel' }
  }
  return null
}

/**
 * Describe one process. `services` are the services hosted by this PID.
 * Returns both languages so the panel can follow the host locale.
 */
export function describeProcess(process, lang = 'zh') {
  const name = normalizeName(process?.name)
  const entry = PROCESSES[name] ?? null
  const vendor = lookupVendor(process?.company)
  const services = Array.isArray(process?.services) ? process.services : []
  const serviceEntry = services.map(item => lookupService(item.name)).find(Boolean) ?? null
  const hashLike = isHashLikeExe(process?.name)
  const protectedInfo = protectedReason(process?.name, process?.path)

  let label = entry?.zh
  let labelEn = entry?.en
  if (!label) {
    if (vendor) {
      label = `${vendor.zh} · ${process?.product || process?.description || name}`
      labelEn = `${vendor.en} · ${process?.product || process?.description || name}`
    } else {
      label = process?.product || process?.description || name
      labelEn = process?.product || process?.description || name
    }
  }

  let purpose
  let purposeEn
  if (entry) {
    purpose = entry.purpose
    purposeEn = entry.purposeEn
  } else if (serviceEntry) {
    purpose = `系统服务宿主：${serviceEntry.purpose}`
    purposeEn = `Service host: ${serviceEntry.en}`
  } else if (services.length > 0) {
    const names = services.map(item => item.display || item.name).slice(0, 4).join('、')
    purpose = `托管系统服务：${names}`
    purposeEn = `Hosts system services: ${names}`
  } else if (process?.description) {
    purpose = process.description
    purposeEn = process.description
  } else if (hashLike) {
    purpose = '文件名是随机哈希，常见于临时/更新产物；建议查看签名与来源，不建议盲目结束。'
    purposeEn = 'Random hash file name, often a temporary or updater artefact; check its signature and origin before stopping it.'
  } else {
    purpose = '未收录的进程；可查看路径、发布者和签名，或用「AI 解读」进一步判断。'
    purposeEn = 'Not in the built-in list; inspect its path, publisher and signature, or use the AI explanation.'
  }

  let risk = entry?.risk ?? 'normal'
  if (protectedInfo || risk === 'protected') risk = 'protected'
  else if (risk === 'normal' && hashLike) risk = 'caution'
  else if (risk === 'normal' && !entry && systemRootPath(process?.path) && !process?.company) risk = 'caution'

  return {
    label,
    labelEn,
    purpose,
    purposeEn,
    category: entry?.category ?? (systemRootPath(process?.path) ? 'system' : 'unknown'),
    risk,
    vendor: vendor?.zh ?? null,
    vendorEn: vendor?.en ?? null,
    protectedReason: protectedInfo?.zh ?? null,
    protectedReasonEn: protectedInfo?.en ?? null,
    note: entry?.note ?? null,
    hashLike,
  }
}

export function describeService(service, lang = 'zh') {
  const entry = lookupService(service?.name)
  const display = String(service?.display ?? service?.name ?? '')
  const path = String(service?.path ?? '')
  const system = systemRootPath(path)
  const vendor = lookupVendor(service?.company)
  let risk = entry?.risk ?? 'normal'
  if (system) risk = risk === 'critical' ? 'critical' : 'caution'
  return {
    label: entry?.zh ?? display,
    labelEn: entry?.en ?? display,
    purpose: entry?.purpose ?? (service?.description || (system ? 'Windows 系统服务。' : '第三方服务，缺少描述。')),
    purposeEn: service?.description || (system ? 'Windows system service.' : 'Third-party service without a description.'),
    risk,
    system,
    vendor: vendor?.zh ?? null,
  }
}
