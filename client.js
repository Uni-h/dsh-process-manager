window.__ModuleLoader__.load({
  id: '@unihc/dsh-process-manager',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useRef, useCallback } = React

    const NS = 'processManager'
    const TAB_ID = '@local/dsh-process-manager/panel'
    const TAB_KIND = 'process-manager'
    const OP_FLAG = 'dsh.process-manager.opened.v1'
    const COMMANDS = [
      'process-snapshot', 'process-inspect', 'process-stop',
      'process-startup-set', 'process-explain', 'process-tool',
    ]
    const SOURCE_ORDER = { run: 0, folder: 1, task: 2, service: 3 }

    function compareStartupEntries(a, b) {
      if (a.enabled !== b.enabled) return a.enabled ? -1 : 1
      const bySource = (SOURCE_ORDER[a.source] ?? 9) - (SOURCE_ORDER[b.source] ?? 9)
      if (bySource !== 0) return bySource
      return String(a.labelEn ?? a.label ?? a.name).localeCompare(String(b.labelEn ?? b.label ?? b.name), 'zh-Hans')
    }

    const zh = {
      title: '进程与启动项',
      guide: '按应用看清正在运行的进程，并查看、禁用或恢复开机自启项',
      openPanel: '打开进程与启动项',
      noSession: '请先打开一个会话',
      tabProcesses: '进程',
      tabStartup: '开机启动',
      refresh: '刷新',
      refreshing: '采集中…',
      fullscreen: '全屏',
      snapshot: '快照',
      loading: '正在采集系统信息…',
      loadingHint: '首次约 2–4 秒，采集期间不会修改任何东西',
      loadFailed: '采集失败',
      retry: '重试',
      sessionMissing: '当前会话不可用，请重新打开面板',
      summaryProcesses: '进程',
      summaryApps: '应用',
      summaryMemory: '内存',
      summaryCpu: 'CPU',
      summaryAutostart: '自启运行',
      search: '搜索应用、发布者、说明或 PID',
      filterAll: '全部',
      filterLabel: '筛选',
      sortLabel: '排序',
      filterApps: '应用',
      filterBackground: '后台',
      filterSystem: '系统',
      sortMemory: '内存',
      sortCpu: 'CPU',
      sortName: '名称',
      expandAll: '展开全部',
      collapseAll: '收起',
      noMatches: '没有匹配的进程',
      groupCount: '{n} 个进程',
      autostart: '自启',
      serviceCount: '{n} 个服务',
      systemItem: '系统',
      riskNormal: '普通',
      riskCaution: '谨慎',
      riskCritical: '关键',
      riskProtected: '受保护',
      riskLegend: '关键进程不允许结束',
      criticalHint: '关键进程：面板不允许结束它',
      factsTitle: '基本信息',
      details: '详情',
      snapshotHint: '只读采集的进程与启动项快照',
      noMatchesHint: '调整搜索或筛选条件，或刷新后再试',
      adminPreNote: '这一项需要管理员权限：确认后 Windows 会弹出 UAC；取消 UAC 不会修改任何东西。',
      serviceStopHint: '该进程托管 Windows 服务：直接结束进程不等于停止服务。请到「开机启动」页对相应服务选择禁用并勾选「同时停止正在运行的服务」，或用「服务」管理器。',
      stale: '数据可能已过期，建议刷新',
      back: '返回',
      appPurpose: '它是干什么的',
      path: '路径',
      publisher: '发布者',
      product: '产品',
      version: '版本',
      signature: '数字签名',
      startedAt: '启动时间',
      commandLine: '命令行',
      windowTitle: '窗口标题',
      pid: 'PID',
      pids: 'PID',
      services: '托管服务',
      parentChain: '父进程链',
      relatedStartup: '关联启动项',
      unknown: '未知',
      copyPath: '复制路径',
      copyCommand: '复制命令',
      copied: '已复制',
      copyFailed: '复制失败',
      reveal: '打开位置',
      closeApp: '正常关闭',
      killApp: '强制结束',
      killGroup: '结束整个应用',
      closeHint: '请求主窗口正常关闭；没有窗口的进程请用强制结束',
      killHint: '强制结束可能丢失未保存的数据',
      noWindow: '该应用没有可关闭的主窗口，请用强制结束',
      confirmStopTitle: '正常关闭进程',
      confirmKillTitle: '强制结束进程',
      confirmKillGroupTitle: '结束整个应用',
      confirmStopDesc: '让「{name}」的主窗口正常关闭，可能弹出保存提示。',
      confirmKillDesc: '立即结束「{name}」，未保存的数据会丢失。',
      confirmKillGroupDesc: '立即结束「{name}」的 {n} 个进程，未保存的数据会丢失。',
      confirm: '确认',
      confirmAdmin: '确认并请求管理员权限',
      cancel: '取消',
      working: '处理中…',
      opDone: '操作完成',
      opFailed: '操作失败',
      needAdmin: '需要管理员权限',
      needAdminDesc: 'Windows 会弹出 UAC 授权窗口，请选择「是」；拒绝则不会做任何修改。',
      applyAdmin: '申请管理员权限并重试',
      adminDenied: '未获得管理员权限，未做任何修改',
      protectedHint: '受保护的系统项，面板不会结束它',
      aiExplain: 'AI 解读',
      aiWorking: 'AI 解读中…',
      aiTitle: 'AI 解读',
      aiFailed: 'AI 解读失败',
      aiEmpty: 'AI 没有返回内容',
      aiHint: '会向当前模型发送一次只读事实请求',
      startupTitle: '开机启动项',
      startupEmpty: '没有匹配的启动项',
      startupSearch: '搜索启动项、命令或说明',
      startupAll: '全部',
      startupRun: '注册表 Run',
      startupFolder: '启动文件夹',
      startupTask: '计划任务',
      startupService: '自动服务',
      showSystem: '显示 Windows 系统项',
      hideSystem: '隐藏 Windows 系统项',
      enabled: '已启用',
      disabled: '已禁用',
      runningNow: '运行中',
      admin: '需管理员',
      readOnly: '只读',
      triggerLogin: '登录时',
      triggerBoot: '开机时',
      sourceRun: 'Run',
      sourceFolder: '启动文件夹',
      sourceTask: '计划任务',
      sourceService: '服务',
      scopeUser: '当前用户',
      scopeMachine: '所有用户',
      startupDisableTitle: '取消开机自启',
      startupEnableTitle: '恢复开机自启',
      startupDisableDesc: '禁用「{name}」的开机自启。这是与任务管理器相同的可逆开关，不会删除程序或注册表项。',
      startupEnableDesc: '重新启用「{name}」的开机自启。',
      startupDisable: '禁用',
      startupEnable: '启用',
      stopRunningService: '同时停止正在运行的服务',
      stopRunningServiceHint: '勾选后会立即停止该服务；不勾选只改启动类型，下次重启生效。',
      startupDone: '启动项已更新',
      startupProtectedHint: 'Windows 系统项只读，请用「服务」或任务计划程序管理',
      startupRunOnce: '一次性启动项，只读',
      openTaskmgr: '任务管理器',
      openStartupSettings: '启动项设置',
      openServices: '服务',
      snapshotTime: '数据时间',
      footerHint: '只读采集；结束与开关需用户确认',
      noDetail: '没有选中项',
      staleHint: '数据可能已过期，刷新以获取当前状态',
      serviceRunning: '正在运行',
      serviceStopped: '已停止',
      startupRunning: '正在运行',
      secondsAgo: '{n} 秒前',
      minutesAgo: '{n} 分钟前',
      justNow: '刚刚',
      aiForGroup: 'AI 解读主进程',
      explainTarget: '解读“{name}”',
      detailLoading: '正在读取签名与文件信息…',
      showProcesses: '进程列表',
      groupProcesses: '包含的进程',
      hideSystemHint: '默认隐藏 Windows 自带任务与系统服务，避免误操作',
      noStartup: '没有启动项',
    }

    const en = {
      title: 'Processes and startup',
      guide: 'See running processes grouped by app, and review, disable or restore startup entries',
      openPanel: 'Open processes and startup',
      noSession: 'Open a session first',
      tabProcesses: 'Processes',
      tabStartup: 'Startup',
      refresh: 'Refresh',
      refreshing: 'Sampling…',
      fullscreen: 'Full screen',
      snapshot: 'Snapshot',
      loading: 'Sampling the system…',
      loadingHint: 'About 2–4 seconds. Nothing is changed while sampling.',
      loadFailed: 'Sampling failed',
      retry: 'Retry',
      sessionMissing: 'This session is not available; reopen the panel.',
      summaryProcesses: 'Processes',
      summaryApps: 'Apps',
      summaryMemory: 'Memory',
      summaryCpu: 'CPU',
      summaryAutostart: 'From startup',
      search: 'Search app, publisher, purpose or PID',
      filterAll: 'All',
      filterLabel: 'Filter',
      sortLabel: 'Sort',
      filterApps: 'Apps',
      filterBackground: 'Background',
      filterSystem: 'System',
      sortMemory: 'Memory',
      sortCpu: 'CPU',
      sortName: 'Name',
      expandAll: 'Expand all',
      collapseAll: 'Collapse',
      noMatches: 'No matching processes',
      groupCount: '{n} processes',
      autostart: 'Startup',
      serviceCount: '{n} services',
      systemItem: 'System',
      riskNormal: 'Normal',
      riskCaution: 'Careful',
      riskCritical: 'Critical',
      riskProtected: 'Protected',
      riskLegend: 'Critical processes cannot be stopped here',
      criticalHint: 'Critical process: the panel will not end it',
      factsTitle: 'Details',
      details: 'Details',
      snapshotHint: 'Read-only snapshot of processes and startup entries',
      noMatchesHint: 'Adjust the search or filters, or refresh.',
      adminPreNote: 'This entry needs administrator rights: Windows shows UAC after you confirm; cancelling UAC changes nothing.',
      serviceStopHint: 'This process hosts Windows services; ending it is not the same as stopping a service. Disable the service on the Startup tab with “Also stop the running service”, or use the Services manager.',
      stale: 'This snapshot may be stale; refresh for current state',
      back: 'Back',
      appPurpose: 'What it is for',
      path: 'Path',
      publisher: 'Publisher',
      product: 'Product',
      version: 'Version',
      signature: 'Signature',
      startedAt: 'Started',
      commandLine: 'Command line',
      windowTitle: 'Window title',
      pid: 'PID',
      pids: 'PIDs',
      services: 'Hosted services',
      parentChain: 'Parent chain',
      relatedStartup: 'Startup entries',
      unknown: 'Unknown',
      copyPath: 'Copy path',
      copyCommand: 'Copy command',
      copied: 'Copied',
      copyFailed: 'Copy failed',
      reveal: 'Show location',
      closeApp: 'Close',
      killApp: 'End task',
      killGroup: 'End app',
      closeHint: 'Asks the main window to close; windowless processes need End task',
      killHint: 'Ending a task can lose unsaved work',
      noWindow: 'This app has no main window to close; use End task',
      confirmStopTitle: 'Close process',
      confirmKillTitle: 'End process',
      confirmKillGroupTitle: 'End application',
      confirmStopDesc: 'Ask the main window of “{name}” to close; a save prompt may appear.',
      confirmKillDesc: 'End “{name}” immediately; unsaved data will be lost.',
      confirmKillGroupDesc: 'End all {n} processes of “{name}” immediately; unsaved data will be lost.',
      confirm: 'Confirm',
      confirmAdmin: 'Confirm and request admin',
      cancel: 'Cancel',
      working: 'Working…',
      opDone: 'Done',
      opFailed: 'Operation failed',
      needAdmin: 'Administrator rights required',
      needAdminDesc: 'Windows will show a UAC prompt; choose Yes. Cancelling changes nothing.',
      applyAdmin: 'Request administrator and retry',
      adminDenied: 'Administrator rights were not granted; nothing changed',
      protectedHint: 'Protected system item; the panel will not stop it',
      aiExplain: 'Explain with AI',
      aiWorking: 'Explaining…',
      aiTitle: 'AI explanation',
      aiFailed: 'AI explanation failed',
      aiEmpty: 'The model returned no text',
      aiHint: 'Sends one read-only fact request to the current model',
      startupTitle: 'Startup entries',
      startupEmpty: 'No matching startup entries',
      startupSearch: 'Search entry, command or purpose',
      startupAll: 'All',
      startupRun: 'Run keys',
      startupFolder: 'Startup folder',
      startupTask: 'Scheduled tasks',
      startupService: 'Auto services',
      showSystem: 'Show Windows items',
      hideSystem: 'Hide Windows items',
      enabled: 'Enabled',
      disabled: 'Disabled',
      runningNow: 'Running',
      admin: 'Admin needed',
      readOnly: 'Read-only',
      triggerLogin: 'At logon',
      triggerBoot: 'At boot',
      sourceRun: 'Run',
      sourceFolder: 'Startup folder',
      sourceTask: 'Task',
      sourceService: 'Service',
      scopeUser: 'Current user',
      scopeMachine: 'All users',
      startupDisableTitle: 'Disable startup entry',
      startupEnableTitle: 'Enable startup entry',
      startupDisableDesc: 'Disable autostart for “{name}”. This is the same reversible switch Task Manager uses; no program or registry value is deleted.',
      startupEnableDesc: 'Turn autostart for “{name}” back on.',
      startupDisable: 'Disable',
      startupEnable: 'Enable',
      stopRunningService: 'Also stop the running service',
      stopRunningServiceHint: 'Stops the service now; without it only the startup type changes and takes effect on the next restart.',
      startupDone: 'Startup entry updated',
      startupProtectedHint: 'Windows-owned items are read-only here; use Services or Task Scheduler',
      startupRunOnce: 'One-shot entry; read-only',
      openTaskmgr: 'Task Manager',
      openStartupSettings: 'Startup apps',
      openServices: 'Services',
      snapshotTime: 'Sampled',
      footerHint: 'Read-only sampling; stopping and startup changes need confirmation',
      noDetail: 'Nothing selected',
      staleHint: 'This snapshot may be stale; refresh for current state',
      serviceRunning: 'Running',
      serviceStopped: 'Stopped',
      startupRunning: 'Running now',
      secondsAgo: '{n}s ago',
      minutesAgo: '{n}m ago',
      justNow: 'just now',
      aiForGroup: 'Explain main process',
      explainTarget: 'Explain “{name}”',
      detailLoading: 'Reading signature and file information…',
      showProcesses: 'Process list',
      groupProcesses: 'Processes in this app',
      hideSystemHint: 'Windows tasks and services are hidden by default to avoid mistakes',
      noStartup: 'No startup entries',
    }

    const CSS = `
      .dsh-proc-root { position: relative; display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 1.45; }
      .dsh-proc-root, .dsh-proc-root *, .dsh-proc-root *::before, .dsh-proc-root *::after { box-sizing: border-box; }
      .dsh-proc-header { display: flex; align-items: center; gap: 6px; padding: 10px 12px 8px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
      .dsh-proc-title { margin: 0; font-size: 14px; font-weight: 600; }
      .dsh-proc-spacer { flex: 1; }
      .dsh-proc-badge { border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; padding: 1px 6px; font-size: 11px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
      .dsh-proc-badge.ok { color: var(--dsw-alias-state-success-primary); border-color: currentColor; }
      .dsh-proc-badge.warn { color: var(--dsw-alias-state-warn-primary); border-color: currentColor; }
      .dsh-proc-btn { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: inherit; border-radius: 6px; padding: 3px 8px; font: inherit; font-size: 12px; cursor: pointer; white-space: nowrap; }
      .dsh-proc-btn:hover { background: var(--dsw-alias-bg-layer-2); }
      .dsh-proc-btn:disabled { opacity: .5; cursor: default; }
      .dsh-proc-btn.ghost { background: transparent; border-color: transparent; color: var(--dsw-alias-label-secondary); }
      .dsh-proc-btn.ghost:hover { background: var(--dsw-alias-bg-layer-1); }
      .dsh-proc-btn.primary { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-primary); }
      .dsh-proc-btn.danger { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
      .dsh-proc-tabs { display: flex; gap: 4px; padding: 8px 12px 0; }
      .dsh-proc-tab { flex: 1; border: 1px solid var(--dsw-alias-border-l1); background: transparent; color: var(--dsw-alias-label-secondary); border-radius: 6px; padding: 4px 6px; font: inherit; font-size: 12px; cursor: pointer; }
      .dsh-proc-tab.active { background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-border-l2); font-weight: 600; }
      .dsh-proc-body { flex: 1; min-height: 0; overflow: auto; padding: 10px 12px 16px; display: flex; flex-direction: column; gap: 10px; }
      .dsh-proc-banner { border-radius: 8px; padding: 7px 9px; font-size: 12px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); }
      .dsh-proc-banner.error { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
      .dsh-proc-banner.warn { border-color: var(--dsw-alias-state-warn-primary); color: var(--dsw-alias-state-warn-primary); }
      .dsh-proc-metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(62px, 1fr)); gap: 6px; }
      .dsh-proc-metric { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 6px 8px; background: var(--dsw-alias-bg-layer-1); min-width: 0; }
      .dsh-proc-metric-label { font-size: 11px; color: var(--dsw-alias-label-secondary); }
      .dsh-proc-metric-value { font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-proc-toolbar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
      .dsh-proc-input { flex: 1 1 140px; min-width: 0; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: inherit; border-radius: 6px; padding: 4px 8px; font: inherit; font-size: 12px; }
      .dsh-proc-input:focus { outline: none; border-color: var(--dsw-alias-brand-primary); }
      .dsh-proc-select { border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: inherit; border-radius: 6px; padding: 4px 6px; font: inherit; font-size: 12px; }
      .dsh-proc-chips { display: flex; flex-wrap: wrap; gap: 4px; }
      .dsh-proc-chip { border: 1px solid var(--dsw-alias-border-l1); background: transparent; color: var(--dsw-alias-label-secondary); border-radius: 999px; padding: 2px 8px; font: inherit; font-size: 11px; cursor: pointer; white-space: nowrap; }
      .dsh-proc-chip.active { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-border-l2); }
      .dsh-proc-list { display: flex; flex-direction: column; gap: 6px; }
      .dsh-proc-group { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); overflow: hidden; }
      .dsh-proc-group-head { display: flex; align-items: center; gap: 6px; width: 100%; padding: 7px 8px; }
      .dsh-proc-group-head:hover { background: var(--dsw-alias-bg-layer-2); }
      .dsh-proc-chevronbtn { display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; flex: none; border: 0; background: transparent; color: inherit; padding: 0; cursor: pointer; }
      .dsh-proc-group-main { min-width: 0; flex: 1; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; padding: 0; cursor: pointer; }
      .dsh-proc-group-title { display: flex; align-items: center; gap: 4px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-proc-group-sub { font-size: 11px; color: var(--dsw-alias-label-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-proc-group-num { font-size: 11px; color: var(--dsw-alias-label-secondary); text-align: right; white-space: nowrap; }
      .dsh-proc-chevron { width: 12px; height: 12px; flex: none; color: var(--dsw-alias-label-secondary); transition: transform .12s ease; }
      .dsh-proc-chevron.open { transform: rotate(90deg); }
      .dsh-proc-proc { display: flex; align-items: center; gap: 6px; width: 100%; border: 0; border-top: 1px solid var(--dsw-alias-border-l1); background: transparent; color: inherit; font: inherit; text-align: left; padding: 5px 8px 5px 26px; cursor: pointer; font-size: 12px; }
      .dsh-proc-proc:hover { background: var(--dsw-alias-bg-layer-2); }
      .dsh-proc-proc-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
      .dsh-proc-proc-num { color: var(--dsw-alias-label-secondary); font-size: 11px; white-space: nowrap; }
      .dsh-proc-muted { color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .dsh-proc-small { font-size: 11px; }
      .dsh-proc-pill { display: inline-flex; align-items: center; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; padding: 0 5px; font-size: 10px; line-height: 16px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
      .dsh-proc-pill.caution { color: var(--dsw-alias-state-warn-primary); border-color: currentColor; }
      .dsh-proc-pill.critical, .dsh-proc-pill.protected { color: var(--dsw-alias-state-error-primary); border-color: currentColor; }
      .dsh-proc-pill.ok { color: var(--dsw-alias-state-success-primary); border-color: currentColor; }
      .dsh-proc-pill.brand { color: var(--dsw-alias-brand-primary); border-color: currentColor; }
      .dsh-proc-empty { padding: 24px 8px; text-align: center; color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .dsh-proc-empty-title { font-size: 13px; color: var(--dsw-alias-label-primary); margin-bottom: 4px; }
      .dsh-proc-footer { border-top: 1px solid var(--dsw-alias-border-l1); padding: 6px 12px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 11px; color: var(--dsw-alias-label-secondary); }
      .dsh-proc-back { display: inline-flex; align-items: center; gap: 4px; border: 0; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; cursor: pointer; padding: 0; }
      .dsh-proc-back:hover { color: var(--dsw-alias-label-primary); }
      .dsh-proc-detail-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .dsh-proc-detail-title { font-size: 14px; font-weight: 600; margin: 0; }
      .dsh-proc-card { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); padding: 8px 10px; }
      .dsh-proc-card-title { font-size: 11px; font-weight: 600; color: var(--dsw-alias-label-secondary); margin-bottom: 4px; text-transform: uppercase; letter-spacing: .02em; }
      .dsh-proc-facts { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 3px 8px; margin: 0; font-size: 12px; }
      .dsh-proc-facts dt { color: var(--dsw-alias-label-secondary); }
      .dsh-proc-facts dd { margin: 0; overflow-wrap: anywhere; }
      .dsh-proc-actions { display: flex; flex-wrap: wrap; gap: 6px; }
      .dsh-proc-switch { width: 30px; height: 16px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-base); position: relative; cursor: pointer; flex: none; padding: 0; }
      .dsh-proc-switch::after { content: ''; position: absolute; top: 1px; left: 1px; width: 12px; height: 12px; border-radius: 50%; background: var(--dsw-alias-label-secondary); transition: transform .12s ease; }
      .dsh-proc-switch.on { background: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); }
      .dsh-proc-switch.on::after { transform: translateX(14px); background: #fff; }
      .dsh-proc-switch:disabled { opacity: .45; cursor: default; }
      .dsh-proc-startup { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); padding: 8px; display: flex; flex-direction: column; gap: 5px; }
      .dsh-proc-startup-head { display: flex; align-items: flex-start; gap: 8px; }
      .dsh-proc-startup-main { flex: 1; min-width: 0; }
      .dsh-proc-startup-title { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; font-weight: 600; }
      .dsh-proc-startup-sub { font-size: 12px; color: var(--dsw-alias-label-secondary); }
      .dsh-proc-cmd { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; color: var(--dsw-alias-label-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-proc-startup-actions { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
      .dsh-proc-ai { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-2); padding: 8px 10px; font-size: 12px; white-space: pre-wrap; }
      .dsh-proc-confirm { display: flex; flex-direction: column; gap: 8px; }
      .dsh-proc-confirm-title { font-size: 14px; font-weight: 600; }
      .dsh-proc-confirm-list { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 6px 8px; font-size: 12px; max-height: 180px; overflow: auto; background: var(--dsw-alias-bg-layer-1); }
      .dsh-proc-check { display: flex; align-items: flex-start; gap: 6px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
      .dsh-proc-toast { position: absolute; left: 12px; right: 12px; bottom: 44px; border-radius: 8px; padding: 7px 9px; font-size: 12px; background: var(--dsw-alias-bg-overlay); border: 1px solid var(--dsw-alias-border-l2); box-shadow: 0 4px 16px rgba(0,0,0,.14); }
      .dsh-proc-toast.error { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
      .dsh-proc-footer-actions { display: flex; gap: 4px; flex-wrap: wrap; margin-left: auto; }
      .dsh-proc-link { border: 0; background: transparent; color: var(--dsw-alias-brand-primary); font: inherit; font-size: 12px; cursor: pointer; padding: 0; flex: none; white-space: nowrap; }
      .dsh-proc-link:hover { text-decoration: underline; }
      .dsh-proc-spin { display: inline-block; width: 12px; height: 12px; border: 2px solid var(--dsw-alias-border-l2); border-top-color: var(--dsw-alias-brand-primary); border-radius: 50%; animation: dsh-proc-spin .8s linear infinite; vertical-align: -2px; }
      @keyframes dsh-proc-spin { to { transform: rotate(360deg); } }
      .dsh-proc-footer-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 34px; height: 34px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; font: inherit; font-size: 12px; }
      .dsh-proc-footer-btn:hover { background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); }
      .dsh-proc-footer-btn:disabled { opacity: .5; cursor: default; }
      .dsh-proc-footer-label { white-space: nowrap; }
      .dsh-proc-cmdrow { display: flex; gap: 6px; align-items: baseline; flex-wrap: wrap; font-size: 12px; padding: 2px 0; color: var(--dsw-alias-label-secondary); }
      .dsh-proc-cmdrow.error { color: var(--dsw-alias-state-error-primary); }
    `

    function pickLang() {
      return String(document.documentElement.lang || '').toLowerCase().startsWith('zh') ? 'zh' : 'en'
    }

    function localGet(key) {
      try { return localStorage.getItem(key) } catch { return null }
    }

    function localSet(key, value) {
      try { localStorage.setItem(key, value) } catch { /* ignore */ }
    }

    function parseJson(text) {
      try { return JSON.parse(text) } catch { return undefined }
    }

    function isAbort(error) {
      if (!error) return false
      const name = String(error.name ?? '')
      const code = String(error.code ?? '')
      return name === 'AbortError' || code === 'ABORTED' || code === 'gateway/cancelled' || /abort/i.test(String(error.message ?? ''))
    }

    function errorText(error) {
      if (!error) return ''
      if (typeof error === 'string') return error
      const code = error.code ? `[${error.code}] ` : ''
      return code + String(error.message ?? error)
    }

    async function copyText(text) {
      try {
        await navigator.clipboard.writeText(text)
        return true
      } catch {
        return false
      }
    }

    function format(template, values) {
      let result = String(template ?? '')
      for (const [key, value] of Object.entries(values ?? {})) {
        result = result.split(`{${key}}`).join(String(value))
      }
      return result
    }

    function fmtBytes(bytes) {
      let value = Number(bytes)
      if (!Number.isFinite(value) || value <= 0) return '0 B'
      const units = ['B', 'KB', 'MB', 'GB', 'TB']
      let index = 0
      while (value >= 1024 && index < units.length - 1) {
        value /= 1024
        index += 1
      }
      return `${value.toFixed(index === 0 || value >= 100 ? 0 : 1)} ${units[index]}`
    }

    function fmtPercent(value) {
      const number = Number(value)
      if (!Number.isFinite(number) || number <= 0) return '0%'
      return `${number >= 10 ? number.toFixed(0) : number.toFixed(1)}%`
    }

    function parseDate(iso) {
      const text = String(iso ?? '')
      if (text === '') return null
      const normalized = text.replace(/(\.\d{3})\d+/, '$1')
      const date = new Date(normalized)
      return Number.isNaN(date.getTime()) ? null : date
    }

    function fmtClock(iso) {
      const date = parseDate(iso)
      if (date === null) return ''
      const pad = value => String(value).padStart(2, '0')
      return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
    }

    function fmtAgo(iso, t) {
      const date = parseDate(iso)
      if (date === null) return ''
      const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000))
      if (seconds < 10) return t('justNow')
      if (seconds < 120) return format(t('secondsAgo'), { n: seconds })
      return format(t('minutesAgo'), { n: Math.round(seconds / 60) })
    }

    function fmtDateTime(iso) {
      const date = parseDate(iso)
      if (date === null) return ''
      const pad = value => String(value).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
    }

    function signatureLabel(status, lang) {
      const labels = lang === 'en'
        ? { Valid: 'Valid', NotSigned: 'Not signed', HashMismatch: 'Hash mismatch', NotTrusted: 'Not trusted', UnknownError: 'Unknown', Unknown: 'Unknown' }
        : { Valid: '有效', NotSigned: '未签名', HashMismatch: '哈希不匹配', NotTrusted: '不受信任', UnknownError: '未知', Unknown: '未知' }
      return labels[status] ?? String(status ?? '')
    }

    function shortSigner(subject) {
      const text = String(subject ?? '')
      const match = /CN=([^,]+)/i.exec(text)
      return match ? match[1].trim() : text
    }

    function labelOf(item, lang) {
      if (!item) return ''
      return lang === 'en' ? (item.label_en || item.label || item.name || '') : (item.label || item.label_en || item.name || '')
    }

    function purposeOf(item, lang) {
      if (!item) return ''
      return lang === 'en' ? (item.purpose_en || item.purpose || '') : (item.purpose || item.purpose_en || '')
    }

    function riskTone(risk) {
      return risk === 'critical' || risk === 'protected' ? 'critical' : risk === 'caution' ? 'caution' : ''
    }

    function riskText(t, risk) {
      if (risk === 'critical') return t('riskCritical')
      if (risk === 'caution') return t('riskCaution')
      if (risk === 'protected') return t('riskProtected')
      return t('riskNormal')
    }

    function sourceText(t, source) {
      if (source === 'run') return t('sourceRun')
      if (source === 'folder') return t('sourceFolder')
      if (source === 'task') return t('sourceTask')
      if (source === 'service') return t('sourceService')
      return source
    }

    function targetOf(process) {
      const target = { pid: process.pid, name: process.name }
      if (process.path) target.path = process.path
      if (process.started_at) target.started = process.started_at
      return target
    }

    function isRunOnce(entry) {
      return entry?.source === 'run' && /runonce/i.test(String(entry?.detail?.key ?? ''))
    }

    function isEntryReadOnly(entry) {
      if (!entry) return true
      if (entry.risk === 'protected') return true
      if (entry.system === true) return true
      if (isRunOnce(entry)) return true
      return false
    }

    function labelForEntry(entry, lang) {
      if (entry.source === 'task') {
        const app = lang === 'en' ? (entry.app_label_en || entry.app_label) : (entry.app_label || entry.app_label_en)
        return entry.label + (app ? ` · ${app}` : '')
      }
      return labelOf(entry, lang)
    }

    function normalizeCommandResult(res, fallbackMessage) {
      if (!res || res.ok !== true) {
        return { ok: false, code: res?.error?.code ?? 'REMOTE', message: res?.error?.message ?? fallbackMessage }
      }
      if (res.value === undefined) return { ok: false, code: 'NO_COMMAND', message: fallbackMessage }
      const result = res.value.result
      if (!result) return { ok: false, code: 'NO_RESULT', message: fallbackMessage }
      const parsed = parseJson(result.text ?? '')
      if (parsed !== undefined && parsed !== null && typeof parsed === 'object') return parsed
      return { ok: result.kind === 'success', code: result.kind === 'success' ? 'NO_DATA' : 'ERR', message: result.text ?? fallbackMessage }
    }

    function ProcessIcon({ size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        h('circle', { cx: 8, cy: 11, r: 2, fill: 'var(--dsw-alias-brand-primary)' }),
        h('path', { d: 'M13 11h9', stroke: 'var(--dsw-alias-label-secondary)', strokeWidth: 2.6, strokeLinecap: 'round' }),
        h('rect', { x: 25, y: 8, width: 7, height: 6, rx: 3, fill: 'var(--dsw-alias-state-success-primary)' }),
        h('circle', { cx: 8, cy: 18, r: 2, fill: 'var(--dsw-alias-label-secondary)' }),
        h('path', { d: 'M13 18h16', stroke: 'var(--dsw-alias-label-secondary)', strokeWidth: 2.6, strokeLinecap: 'round' }),
        h('circle', { cx: 8, cy: 25, r: 2, fill: 'var(--dsw-alias-label-secondary)' }),
        h('path', { d: 'M13 25h11', stroke: 'var(--dsw-alias-label-secondary)', strokeWidth: 2.6, strokeLinecap: 'round' }))
    }

    function Chevron({ open }) {
      return h('svg', { className: `dsh-proc-chevron${open ? ' open' : ''}`, viewBox: '0 0 12 12', fill: 'none', 'aria-hidden': true },
        h('path', { d: 'M4.5 2.5 8 6l-3.5 3.5', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function Metric({ label, value }) {
      return h('div', { className: 'dsh-proc-metric' },
        h('div', { className: 'dsh-proc-metric-label' }, label),
        h('div', { className: 'dsh-proc-metric-value' }, value))
    }

    function Pill({ tone, children }) {
      return h('span', { className: `dsh-proc-pill${tone ? ` ${tone}` : ''}` }, children)
    }

    function Empty({ title, hint }) {
      return h('div', { className: 'dsh-proc-empty' },
        title ? h('div', { className: 'dsh-proc-empty-title' }, title) : null,
        hint ? h('div', null, hint) : null)
    }

    function CompactCommandRow({ node, t }) {
      // Snapshot and inspection are panel bookkeeping, not conversation steps.
      if (node?.name === 'process-snapshot' || node?.name === 'process-inspect') return null
      const text = node?.outcome?.text ?? ''
      const parsed = parseJson(text)
      const isError = node?.outcome?.kind === 'error' || (parsed !== undefined && parsed?.ok === false)
      const message = parsed !== undefined && parsed !== null && typeof parsed === 'object' ? String(parsed.message ?? '') : String(text ?? '')
      const label = isError ? t('opFailed') : node?.name === 'process-explain' ? t('aiExplain') : node?.name === 'process-tool' ? t('openTaskmgr') : t('opDone')
      return h('div', { className: `dsh-proc-cmdrow${isError ? ' error' : ''}` },
        h('span', { style: { fontWeight: 500 } }, label),
        message ? h('span', null, message) : null)
    }

    function makeFooterButton(ctx, fallbackT) {
      return function ProcessFooterButton(props) {
        const t = props.t ?? fallbackT
        const wide = props.wide === true
        const readMounted = useCallback(() => {
          try { return ctx.sidebarRight?.mounted?.getSnapshot?.() } catch { return undefined }
        }, [ctx])
        const [mounted, setMounted] = useState(readMounted)
        useEffect(() => {
          const observable = ctx.sidebarRight?.mounted
          if (!observable || typeof observable.subscribe !== 'function') return undefined
          const unsubscribe = observable.subscribe(() => setMounted(readMounted()))
          if (typeof unsubscribe === 'function') return unsubscribe
          return undefined
        }, [ctx, readMounted])
        const enabled = mounted !== undefined
        return h('button', {
          type: 'button',
          className: 'dsh-proc-footer-btn',
          disabled: !enabled,
          title: enabled ? t('openPanel') : t('noSession'),
          'aria-label': t('openPanel'),
          'data-testid': 'proc-footer-button',
          onClick: () => {
            if (!enabled) return
            try { ctx.sidebarRight.openTab(TAB_KIND) } catch { /* no session surface yet */ }
          },
        },
        h(ProcessIcon, { size: wide ? 16 : 18 }),
        wide ? h('span', { className: 'dsh-proc-footer-label' }, t('title')) : null)
      }
    }

    function makePanel(ctx, fallbackT) {
      return function ProcessPanel(props) {
        const t = props.t ?? fallbackT
        const sessionId = props.sessionId
        const lang = pickLang()
        const [tab, setTab] = useState('processes')
        const [snapshot, setSnapshot] = useState(null)
        const [loading, setLoading] = useState(true)
        const [refreshing, setRefreshing] = useState(false)
        const [error, setError] = useState(null)
        const [toast, setToast] = useState(null)
        const [query, setQuery] = useState('')
        const [startupQuery, setStartupQuery] = useState('')
        const [kindFilter, setKindFilter] = useState('all')
        const [sort, setSort] = useState('memory')
        const [expanded, setExpanded] = useState(() => new Set())
        const [selected, setSelected] = useState(null)
        const [inspect, setInspect] = useState(null)
        const [aiBusy, setAiBusy] = useState(false)
        const [hiddenPids, setHiddenPids] = useState(() => new Set())
        const [startupSource, setStartupSource] = useState('all')
        const [showSystem, setShowSystem] = useState(false)
        const [confirm, setConfirm] = useState(null)
        const abortRef = useRef(null)
        const mutationAbort = useRef(null)
        const mountedRef = useRef(true)
        const aiCache = useRef(new Map())
        const inspectCache = useRef(new Map())
        const tRef = useRef(t)
        tRef.current = t
        const toastTimer = useRef(null)

        const notify = useCallback((message, isError = false) => {
          if (toastTimer.current) clearTimeout(toastTimer.current)
          setToast({ message, isError })
          toastTimer.current = setTimeout(() => {
            if (mountedRef.current) setToast(null)
          }, isError ? 6000 : 3500)
        }, [])

        useEffect(() => {
          mountedRef.current = true
          return () => {
            mountedRef.current = false
            if (toastTimer.current) clearTimeout(toastTimer.current)
            if (abortRef.current) abortRef.current.abort()
            if (mutationAbort.current) mutationAbort.current.abort()
          }
        }, [])

        const runRemoteCommand = useCallback(async (line, { signal } = {}) => {
          if (typeof sessionId !== 'string' || sessionId === '') {
            return { ok: false, code: 'NO_SESSION', message: tRef.current('sessionMissing') }
          }
          try {
            const controller = signal === undefined ? new AbortController() : null
            const res = await ctx.remote.commands.execute(sessionId, line, [], signal ?? controller.signal)
            return normalizeCommandResult(res, tRef.current('opFailed'))
          } catch (error) {
            if (isAbort(error)) return { ok: false, code: 'ABORTED', message: tRef.current('cancel') }
            return { ok: false, code: error?.code ?? 'REMOTE', message: errorText(error) }
          }
        }, [ctx, sessionId])

        const loadSnapshot = useCallback(async ({ quiet = false } = {}) => {
          if (typeof sessionId !== 'string' || sessionId === '') {
            setLoading(false)
            setError(tRef.current('sessionMissing'))
            return null
          }
          const controller = new AbortController()
          abortRef.current = controller
          if (!quiet) setRefreshing(true)
          setError(null)
          try {
            const ack = await runRemoteCommand('/process-snapshot {}', { signal: controller.signal })
            if (ack.code === 'ABORTED') return null
            if (ack.ok !== true || typeof ack.path !== 'string') throw new Error(ack.message || tRef.current('loadFailed'))
            const read = await ctx.remote.workspaceFiles.read(sessionId, ack.path, { offset: 1, limit: 5000 }, controller.signal)
            if (read?.ok !== true) throw new Error(errorText(read?.error ?? tRef.current('loadFailed')))
            const parsed = parseJson(read.value?.text ?? '')
            if (!parsed || parsed.v !== 1 || !parsed.snapshot) throw new Error(tRef.current('loadFailed'))
            if (!mountedRef.current) return null
            setSnapshot(parsed.snapshot)
            setHiddenPids(new Set())
            inspectCache.current.clear()
            setSelected(current => {
              if (!current) return current
              if (current.kind === 'process') {
                return parsed.snapshot.processes.some(item => item.pid === current.pid) ? current : null
              }
              return parsed.snapshot.groups.some(item => item.key === current.key) ? current : null
            })
            return parsed.snapshot
          } catch (cause) {
            if (isAbort(cause)) return null
            if (mountedRef.current) setError(errorText(cause))
            return null
          } finally {
            if (mountedRef.current) {
              setRefreshing(false)
              setLoading(false)
            }
          }
        }, [ctx, runRemoteCommand, sessionId])

        useEffect(() => {
          setLoading(true)
          loadSnapshot()
          return () => {
            if (abortRef.current) abortRef.current.abort()
          }
        }, [loadSnapshot])

        useEffect(() => {
          const onFocus = () => {
            if (document.visibilityState === 'hidden') return
            if (confirm || refreshing) return
            const at = parseDate(snapshot?.collected_at)?.getTime() ?? 0
            if (Date.now() - at > 20000) loadSnapshot({ quiet: true })
          }
          window.addEventListener('focus', onFocus)
          document.addEventListener('visibilitychange', onFocus)
          return () => {
            window.removeEventListener('focus', onFocus)
            document.removeEventListener('visibilitychange', onFocus)
          }
        }, [loadSnapshot, snapshot, confirm, refreshing])

        const openProcess = useCallback(async (pid) => {
          setSelected({ kind: 'process', pid })
          const cached = inspectCache.current.get(pid)
          if (cached) {
            setInspect({ pid, data: cached })
            return
          }
          setInspect({ pid, loading: true })
          const controller = new AbortController()
          const line = `/process-inspect ${JSON.stringify({ pid })}`
          const result = await runRemoteCommand(line, { signal: controller.signal })
          if (!mountedRef.current) return
          if (result.ok === true) {
            inspectCache.current.set(pid, result)
            setInspect({ pid, data: result })
          } else {
            setInspect({ pid, error: result.message || tRef.current('opFailed') })
          }
        }, [runRemoteCommand])

        const runMutation = useCallback(async (current) => {
          if (!current) return
          setConfirm(previous => previous ? { ...previous, busy: true, error: null } : previous)
          const payload = { ...current.payload }
          if (current.kind === 'stop' || current.kind === 'startup') payload.elevate = current.elevation === true
          // System-level startup entries always need elevation. Asking for it on
          // the first confirm avoids a failed non-elevated attempt and a
          // localized "access denied" that would otherwise hide the UAC step.
          if (current.kind === 'startup' && current.adminRequired) payload.elevate = true
          if (current.kind === 'startup' && payload.source === 'service') payload.stopRunning = current.stopRunning === true
          const name = current.kind === 'stop' ? 'process-stop' : 'process-startup-set'
          const controller = new AbortController()
          mutationAbort.current = controller
          const result = await runRemoteCommand(`/${name} ${JSON.stringify(payload)}`, { signal: controller.signal })
          mutationAbort.current = null
          if (!mountedRef.current) return
          if (result.code === 'ELEVATION_REQUIRED') {
            setConfirm(previous => previous ? { ...previous, busy: false, elevation: true, error: null } : previous)
            return
          }
          if (result.ok !== true) {
            const denied = Array.isArray(result.results) && result.results.some(item => item.code === 'ACCESS_DENIED')
            if (denied && current.kind === 'stop' && current.elevation !== true) {
              setConfirm(previous => previous ? { ...previous, busy: false, elevation: true, error: null } : previous)
              return
            }
            setConfirm(previous => previous ? { ...previous, busy: false, error: result.message || tRef.current('opFailed') } : previous)
            return
          }
          setConfirm(null)
          if (current.kind === 'stop') {
            const stopped = Array.isArray(result.stopped) ? result.stopped : []
            if (stopped.length > 0) {
              setHiddenPids(previous => {
                const next = new Set(previous)
                for (const pid of stopped) next.add(pid)
                return next
              })
            }
            setSelected(null)
            notify(result.message || tRef.current('opDone'))
            loadSnapshot({ quiet: true })
          } else {
            const enabled = result.enabled === true
            setSnapshot(previous => {
              if (!previous) return previous
              return {
                ...previous,
                startup: {
                  ...previous.startup,
                  entries: previous.startup.entries.map(entry => (
                    entry.source === current.payload.source && sameEntryDetail(entry, current.payload)
                      ? { ...entry, enabled }
                      : entry
                  )),
                },
              }
            })
            notify(result.message || tRef.current('startupDone'))
            loadSnapshot({ quiet: true })
          }
        }, [loadSnapshot, notify, runRemoteCommand])

        const startStop = useCallback((mode, targets, titleKey, description) => {
          if (!targets.length) return
          setConfirm({
            kind: 'stop',
            titleKey,
            description,
            targets,
            payload: {
              mode,
              targets: targets.map(targetOf),
              ...(mode === 'kill' ? { confirm: '结束' } : {}),
            },
            busy: false,
            error: null,
            elevation: false,
          })
        }, [])

        const askProcessStop = useCallback((process, mode) => {
          const name = labelOf(process, lang)
          if (mode === 'close') {
            startStop('close', [process], 'confirmStopTitle', format(t('confirmStopDesc'), { name }))
          } else {
            startStop('kill', [process], 'confirmKillTitle', format(t('confirmKillDesc'), { name }))
          }
        }, [lang, startStop, t])

        const askGroupStop = useCallback((group, processes, mode = 'kill') => {
          const name = labelOf(group, lang)
          if (mode === 'close') {
            const windowed = processes.filter(process => process.has_window)
            if (windowed.length === 0) {
              notify(t('noWindow'), true)
              return
            }
            startStop('close', windowed, 'confirmStopTitle', format(t('confirmStopDesc'), { name }))
            return
          }
          startStop('kill', processes, 'confirmKillGroupTitle', format(t('confirmKillGroupDesc'), { name, n: processes.length }))
        }, [lang, notify, startStop, t])

        const askStartup = useCallback((entry, enabled) => {
          const name = labelOf(entry, lang)
          const payload = { source: entry.source, detail: entry.detail, enabled }
          if (entry.source === 'run') payload.expect = entry.command
          if (entry.source === 'folder') payload.expect = entry.exe_path || ''
          if (!enabled) payload.confirm = '禁用'
          setConfirm({
            kind: 'startup',
            titleKey: enabled ? 'startupEnableTitle' : 'startupDisableTitle',
            description: format(enabled ? t('startupEnableDesc') : t('startupDisableDesc'), { name }),
            payload,
            entry,
            adminRequired: entry.admin_required === true,
            stopRunning: false,
            busy: false,
            error: null,
            elevation: false,
          })
        }, [lang, t])

        const explain = useCallback(async (pid, label) => {
          if (!pid) return
          setAiBusy(true)
          const result = await runRemoteCommand(`/process-explain ${JSON.stringify({ pid, lang })}`, {})
          if (!mountedRef.current) return
          setAiBusy(false)
          if (result.ok !== true) {
            notify(result.message || t('aiFailed'), true)
            return
          }
          aiCache.current.set(pid, { text: result.text, label })
          setInspect(current => (current && current.pid === pid ? { ...current } : current))
          notify(t('aiTitle'))
        }, [lang, notify, runRemoteCommand, t])

        const openTool = useCallback(async (tool, path) => {
          const result = await runRemoteCommand(`/process-tool ${JSON.stringify({ tool, path })}`, {})
          if (result.ok !== true) notify(result.message || t('opFailed'), true)
        }, [notify, runRemoteCommand, t])

        const toggleGroup = useCallback((key) => {
          setExpanded(previous => {
            const next = new Set(previous)
            if (next.has(key)) next.delete(key)
            else next.add(key)
            return next
          })
        }, [])

        const groups = useMemo(() => {
          if (!snapshot) return []
          const needle = query.trim().toLowerCase()
          const list = snapshot.groups
            .filter(group => group.pids.some(pid => !hiddenPids.has(pid)))
            .filter(group => kindFilter === 'all' || group.kind === kindFilter)
            .filter(group => {
              if (needle === '') return true
              if (group.pids.some(pid => String(pid) === needle)) return true
              return [group.label, group.label_en, group.publisher, group.purpose, group.purpose_en]
                .join(' ').toLowerCase().includes(needle)
            })
          return [...list].sort((a, b) => {
            if (sort === 'cpu') return b.cpu_percent - a.cpu_percent
            if (sort === 'name') return String(a.label_en ?? a.label).localeCompare(String(b.label_en ?? b.label))
            return b.mem_bytes - a.mem_bytes
          })
        }, [snapshot, hiddenPids, query, kindFilter, sort])

        const processesByGroup = useMemo(() => {
          const map = new Map()
          if (!snapshot) return map
          for (const process of snapshot.processes) {
            if (hiddenPids.has(process.pid)) continue
            const list = map.get(process.app_key) ?? []
            list.push(process)
            map.set(process.app_key, list)
          }
          for (const list of map.values()) list.sort((a, b) => b.mem_bytes - a.mem_bytes)
          return map
        }, [snapshot, hiddenPids])

        const startupCounts = useMemo(() => {
          const counts = { all: 0, run: 0, folder: 0, task: 0, service: 0 }
          if (!snapshot) return counts
          for (const entry of snapshot.startup.entries) {
            if (!showSystem) {
              if (entry.risk === 'protected') continue
              if (entry.system === true) continue
            }
            counts.all += 1
            counts[entry.source] = (counts[entry.source] ?? 0) + 1
          }
          return counts
        }, [snapshot, showSystem])

        const startupEntries = useMemo(() => {
          if (!snapshot) return []
          const needle = startupQuery.trim().toLowerCase()
          const filtered = snapshot.startup.entries.filter(entry => {
            if (!showSystem) {
              if (entry.risk === 'protected') return false
              if (entry.system === true) return false
            }
            if (startupSource !== 'all' && entry.source !== startupSource) return false
            if (needle !== '') {
              const haystack = [entry.label, entry.label_en, entry.name, entry.app_label, entry.app_label_en, entry.exe_path, entry.publisher, entry.purpose, entry.purpose_en, entry.command]
                .join(' ').toLowerCase()
              if (!haystack.includes(needle)) return false
            }
            return true
          })
          return [...filtered].sort(compareStartupEntries)
        }, [snapshot, showSystem, startupSource, startupQuery])

        const selectedGroup = selected?.kind === 'group' ? snapshot?.groups.find(group => group.key === selected.key) : null
        const selectedProcess = selected?.kind === 'process' ? snapshot?.processes.find(process => process.pid === selected.pid) : null

        const headerActions = h(React.Fragment, null,
          h('button', {
            type: 'button', className: 'dsh-proc-btn ghost', disabled: refreshing, title: t('refresh'),
            'data-testid': 'proc-refresh', onClick: () => loadSnapshot(),
          }, refreshing ? h('span', { className: 'dsh-proc-spin' }) : t('refresh')),
          ctx.layout && typeof ctx.layout.openRightbar === 'function'
            ? h('button', {
              type: 'button', className: 'dsh-proc-btn ghost', title: t('fullscreen'),
              onClick: () => { try { ctx.layout.openRightbar(true, true) } catch { /* not available */ } },
            }, t('fullscreen'))
            : null)

        if (confirm) {
          const current = confirm
          return h('div', { className: 'dsh-proc-root' },
            h('style', null, CSS),
            h('div', { className: 'dsh-proc-header' },
              h(ProcessIcon, { size: 18 }),
              h('h2', { className: 'dsh-proc-title' }, t(current.titleKey)),
              h('span', { className: 'dsh-proc-spacer' })),
            h('div', { className: 'dsh-proc-body' },
              h('div', { className: 'dsh-proc-confirm' },
                h('div', { className: 'dsh-proc-confirm-title' }, t(current.titleKey)),
                h('div', { className: 'dsh-proc-muted' }, current.description),
                current.kind === 'stop' && current.targets.length > 0
                  ? h('div', { className: 'dsh-proc-confirm-list' }, current.targets.map(target => h('div', { key: `${target.pid}` },
                    `${labelOf(target, lang)} · ${target.name} · PID ${target.pid}`)))
                  : null,
                current.kind === 'stop' && current.payload.mode === 'kill'
                  ? h('div', { className: 'dsh-proc-banner warn' }, t('killHint'))
                  : current.kind === 'stop' ? h('div', { className: 'dsh-proc-banner' }, t('closeHint')) : null,
                current.kind === 'startup' && current.adminRequired && !current.elevation
                  ? h('div', { className: 'dsh-proc-banner' }, t('adminPreNote'))
                  : null,
                current.kind === 'startup' && current.payload.source === 'service' && current.payload.enabled !== true
                  ? h('label', { className: 'dsh-proc-check' },
                    h('input', {
                      type: 'checkbox',
                      checked: current.stopRunning === true,
                      onChange: event => setConfirm(previous => previous ? { ...previous, stopRunning: event.target.checked } : previous),
                    }),
                    h('span', null,
                      h('div', null, t('stopRunningService')),
                      h('div', { className: 'dsh-proc-small' }, t('stopRunningServiceHint'))))
                  : null,
                current.elevation
                  ? h('div', { className: 'dsh-proc-banner warn' },
                    h('div', { style: { fontWeight: 600 } }, t('needAdmin')),
                    h('div', null, t('needAdminDesc')))
                  : null,
                current.error ? h('div', { className: 'dsh-proc-banner error' }, current.error) : null,
                h('div', { className: 'dsh-proc-actions' },
                  h('button', {
                    type: 'button', className: 'dsh-proc-btn', disabled: current.busy,
                    onClick: () => setConfirm(null),
                  }, t('cancel')),
                  h('button', {
                    type: 'button',
                    className: `dsh-proc-btn ${current.kind === 'stop' && current.payload.mode === 'kill' ? 'danger' : 'primary'}`,
                    disabled: current.busy,
                    'data-testid': 'proc-confirm',
                    onClick: () => runMutation(current),
                  }, current.busy ? t('working') : current.elevation ? t('applyAdmin') : (current.kind === 'startup' && current.adminRequired ? t('confirmAdmin') : t('confirm')))))),
            h('div', { className: 'dsh-proc-footer' },
              h('span', null, t('footerHint'))))
        }

        const processBody = h(React.Fragment, null,
          snapshot
            ? h('div', { className: 'dsh-proc-metrics' },
              h(Metric, { label: t('summaryProcesses'), value: String(snapshot.summary.process_count) }),
              h(Metric, { label: t('summaryApps'), value: String(snapshot.summary.app_count) }),
              h(Metric, { label: t('summaryMemory'), value: fmtBytes(snapshot.summary.mem_bytes) }),
              h(Metric, { label: t('summaryCpu'), value: fmtPercent(snapshot.summary.cpu_percent) }),
              h(Metric, { label: t('summaryAutostart'), value: String(snapshot.summary.autostart_running) }))
            : null,
          snapshot && snapshot.groups.some(group => group.risk === 'critical' || group.risk === 'protected')
            ? h('div', { className: 'dsh-proc-muted dsh-proc-small' }, t('riskLegend'))
            : null,
          h('div', { className: 'dsh-proc-toolbar' },
            h('input', {
              className: 'dsh-proc-input', placeholder: t('search'), value: query,
              'aria-label': t('search'), 'data-testid': 'proc-search',
              onChange: event => setQuery(event.target.value),
            }),
            h('select', {
              className: 'dsh-proc-select', value: kindFilter, 'aria-label': t('filterLabel'),
              onChange: event => setKindFilter(event.target.value),
            },
            h('option', { value: 'all' }, t('filterAll')),
            h('option', { value: 'app' }, t('filterApps')),
            h('option', { value: 'background' }, t('filterBackground')),
            h('option', { value: 'system' }, t('filterSystem'))),
            h('select', {
              className: 'dsh-proc-select', value: sort, 'aria-label': t('sortLabel'),
              onChange: event => setSort(event.target.value),
            },
            h('option', { value: 'memory' }, t('sortMemory')),
            h('option', { value: 'cpu' }, t('sortCpu')),
            h('option', { value: 'name' }, t('sortName'))),
            h('button', {
              type: 'button', className: 'dsh-proc-btn ghost',
              onClick: () => setExpanded(new Set(groups.map(group => group.key))),
            }, t('expandAll')),
            expanded.size > 0
              ? h('button', { type: 'button', className: 'dsh-proc-btn ghost', onClick: () => setExpanded(new Set()) }, t('collapseAll'))
              : null),
          groups.length === 0
            ? h(Empty, { title: t('noMatches'), hint: t('noMatchesHint') })
            : h('div', { className: 'dsh-proc-list' }, groups.map(group => {
              const open = expanded.has(group.key)
              const children = processesByGroup.get(group.key) ?? []
              return h('div', { className: 'dsh-proc-group', key: group.key },
                h('div', { className: 'dsh-proc-group-head' },
                  h('button', {
                    type: 'button', className: 'dsh-proc-chevronbtn',
                    'aria-label': open ? t('collapseAll') : t('expandAll'),
                    'data-testid': 'proc-group',
                    onClick: () => toggleGroup(group.key),
                  }, h(Chevron, { open })),
                  h('button', {
                    type: 'button', className: 'dsh-proc-group-main',
                    onClick: () => toggleGroup(group.key),
                  },
                  h('div', { className: 'dsh-proc-group-title' },
                    h('span', null, labelOf(group, lang)),
                    group.autostart ? h(Pill, { tone: 'brand' }, t('autostart')) : null,
                    group.risk === 'caution' ? h(Pill, { tone: 'caution' }, t('riskCaution')) : null),
                  h('div', { className: 'dsh-proc-group-sub' },
                    [group.publisher, format(t('groupCount'), { n: group.process_count }), fmtBytes(group.mem_bytes), `CPU ${fmtPercent(group.cpu_percent)}`].filter(Boolean).join(' · '))),
                  h('button', {
                    type: 'button', className: 'dsh-proc-link',
                    title: t('details'),
                    onClick: event => { event.stopPropagation(); setSelected({ kind: 'group', key: group.key }) },
                  }, t('details'))),
                open
                  ? h('div', null, children.map(process => h('button', {
                    type: 'button', key: process.pid, className: 'dsh-proc-proc',
                    'data-testid': 'proc-row',
                    onClick: () => openProcess(process.pid),
                  },
                  h('span', { className: 'dsh-proc-proc-name' }, process.name),
                  process.has_window ? h(Pill, { tone: 'brand' }, t('filterApps')) : null,
                  process.autostart.length > 0 ? h(Pill, { tone: 'brand' }, t('autostart')) : null,
                  process.services.length > 0 ? h(Pill, null, format(t('serviceCount'), { n: process.services.length })) : null,
                  h('span', { className: 'dsh-proc-proc-num' }, `PID ${process.pid} · ${fmtBytes(process.mem_bytes)}`))))
                  : null)
            })))

        const startupBody = h(React.Fragment, null,
          h('div', { className: 'dsh-proc-toolbar' },
            h('input', {
              className: 'dsh-proc-input', placeholder: t('startupSearch'), value: startupQuery,
              'aria-label': t('startupSearch'), 'data-testid': 'proc-startup-search',
              onChange: event => setStartupQuery(event.target.value),
            }),
            h('button', {
              type: 'button', className: 'dsh-proc-btn ghost',
              onClick: () => setShowSystem(value => !value),
            }, showSystem ? t('hideSystem') : t('showSystem'))),
          h('div', { className: 'dsh-proc-chips' },
            [['all', t('startupAll')], ['run', t('startupRun')], ['folder', t('startupFolder')], ['task', t('startupTask')], ['service', t('startupService')]].map(([key, label]) => h('button', {
              type: 'button', key, className: `dsh-proc-chip${startupSource === key ? ' active' : ''}`,
              onClick: () => setStartupSource(key),
            }, `${label} ${startupCounts[key] ?? 0}`))),
          !showSystem ? h('div', { className: 'dsh-proc-muted dsh-proc-small' }, t('hideSystemHint')) : null,
          startupEntries.length === 0
            ? h(Empty, { title: t('startupEmpty'), hint: startupQuery.trim() !== '' ? t('noMatchesHint') : t('hideSystemHint') })
            : h('div', { className: 'dsh-proc-list' }, startupEntries.map(entry => {
              const readOnly = isEntryReadOnly(entry)
              const running = entry.running_pids.length > 0
              const label = labelForEntry(entry, lang)
              return h('div', { className: 'dsh-proc-startup', key: entry.id, 'data-testid': 'proc-startup-entry' },
                h('div', { className: 'dsh-proc-startup-head' },
                  h('button', {
                    type: 'button', role: 'switch',
                    'aria-checked': entry.enabled, 'aria-label': label,
                    className: `dsh-proc-switch${entry.enabled ? ' on' : ''}`,
                    disabled: readOnly,
                    title: readOnly ? t('startupProtectedHint') : entry.enabled ? t('startupDisable') : t('startupEnable'),
                    onClick: () => askStartup(entry, !entry.enabled),
                  }),
                  h('div', { className: 'dsh-proc-startup-main' },
                    h('div', { className: 'dsh-proc-startup-title' },
                      h('span', null, label),
                      h(Pill, null, sourceText(t, entry.source)),
                      entry.enabled ? h(Pill, { tone: 'ok' }, t('enabled')) : h(Pill, null, t('disabled')),
                      running ? h(Pill, { tone: 'brand' }, `${t('runningNow')}${entry.running_pids[0] ? ` · PID ${entry.running_pids[0]}` : ''}`) : null,
                      readOnly ? h(Pill, null, t('readOnly')) : null,
                      entry.admin_required ? h(Pill, null, t('admin')) : null),
                    h('div', { className: 'dsh-proc-startup-sub' }, purposeOf(entry, lang)))),
                entry.command ? h('div', { className: 'dsh-proc-cmd', title: entry.command }, entry.command) : null,
                h('div', { className: 'dsh-proc-muted dsh-proc-small' },
                  [entry.name !== label ? entry.name : '', entry.publisher, entry.description, entry.triggers?.map(trigger => trigger === 'boot' ? t('triggerBoot') : trigger === 'once' ? t('startupRunOnce') : t('triggerLogin')).join('/')]
                    .filter(Boolean).join(' · ')),
                h('div', { className: 'dsh-proc-startup-actions' },
                  readOnly
                    ? h('span', { className: 'dsh-proc-muted dsh-proc-small' }, t('startupProtectedHint'))
                    : h('button', {
                      type: 'button', className: 'dsh-proc-btn',
                      onClick: () => askStartup(entry, !entry.enabled),
                    }, entry.enabled ? t('startupDisable') : t('startupEnable')),
                  entry.exe_path
                    ? h('button', { type: 'button', className: 'dsh-proc-btn ghost', onClick: () => openTool('reveal', entry.exe_path) }, t('reveal'))
                    : null,
                  entry.command
                    ? h('button', {
                      type: 'button', className: 'dsh-proc-btn ghost',
                      onClick: async () => notify((await copyText(entry.command)) ? t('copied') : t('copyFailed'), false),
                    }, t('copyCommand'))
                    : null))
            })))

        const detailBody = selectedProcess
          ? (() => {
            const process = selectedProcess
            const data = inspect?.data
            const ai = aiCache.current.get(process.pid)
            const risk = process.risk
            return h(React.Fragment, null,
              h('div', { className: 'dsh-proc-detail-head' },
                h('button', { type: 'button', className: 'dsh-proc-back', onClick: () => setSelected(null), 'data-testid': 'proc-back' }, `← ${t('back')}`),
                h('h3', { className: 'dsh-proc-detail-title' }, labelOf(process, lang)),
                h(Pill, { tone: riskTone(risk) }, riskText(t, risk)),
                process.autostart.length > 0 ? h(Pill, { tone: 'brand' }, t('autostart')) : null),
              h('div', { className: 'dsh-proc-muted' }, purposeOf(process, lang)),
              process.protected_reason ? h('div', { className: 'dsh-proc-banner warn' }, process.protected_reason) : null,
              process.services.length > 0 ? h('div', { className: 'dsh-proc-banner' }, t('serviceStopHint')) : null,
              h('div', { className: 'dsh-proc-card' },
                h('div', { className: 'dsh-proc-card-title' }, t('factsTitle')),
                h('dl', { className: 'dsh-proc-facts' },
                  h('dt', null, t('pid') || 'PID'), h('dd', null, String(process.pid)),
                  h('dt', null, t('path')), h('dd', null, process.path || t('unknown')),
                  h('dt', null, t('publisher')), h('dd', null, process.company || t('unknown')),
                  h('dt', null, t('product')), h('dd', null, process.product || process.description || t('unknown')),
                  h('dt', null, t('version')), h('dd', null, process.version || t('unknown')),
                  h('dt', null, t('startedAt')), h('dd', null, process.started_at ? [fmtDateTime(process.started_at), fmtAgo(process.started_at, t)].filter(Boolean).join(' · ') : t('unknown')),
                  h('dt', null, t('commandLine')), h('dd', null, process.cmdline || t('unknown')),
                  process.window_title ? h('dt', null, t('windowTitle')) : null,
                  process.window_title ? h('dd', null, process.window_title) : null,
                  data?.signature_status ? h('dt', null, t('signature')) : null,
                  data?.signature_status ? h('dd', null, `${signatureLabel(data.signature_status, lang)}${data.signature_signer ? ` · ${shortSigner(data.signature_signer)}` : ''}`) : null)),
              inspect?.loading ? h('div', { className: 'dsh-proc-muted' }, t('detailLoading')) : null,
              h('div', { className: 'dsh-proc-actions' },
                h('button', {
                  type: 'button', className: 'dsh-proc-btn',
                  disabled: process.risk === 'protected' || process.risk === 'critical',
                  title: process.risk === 'protected' ? t('protectedHint') : process.risk === 'critical' ? t('criticalHint') : t('closeHint'),
                  onClick: () => askProcessStop(process, 'close'),
                }, t('closeApp')),
                h('button', {
                  type: 'button', className: 'dsh-proc-btn danger',
                  disabled: process.risk === 'protected' || process.risk === 'critical',
                  title: process.risk === 'protected' ? t('protectedHint') : process.risk === 'critical' ? t('criticalHint') : t('killHint'),
                  onClick: () => askProcessStop(process, 'kill'),
                }, t('killApp')),
                process.path ? h('button', { type: 'button', className: 'dsh-proc-btn ghost', onClick: () => openTool('reveal', process.path) }, t('reveal')) : null,
                process.cmdline ? h('button', {
                  type: 'button', className: 'dsh-proc-btn ghost',
                  onClick: async () => notify((await copyText(process.cmdline)) ? t('copied') : t('copyFailed')),
                }, t('copyCommand')) : null,
                h('button', {
                  type: 'button', className: 'dsh-proc-btn ghost', disabled: aiBusy,
                  title: t('aiHint'),
                  onClick: () => explain(process.pid, labelOf(process, lang)),
                }, aiBusy ? t('aiWorking') : t('aiExplain'))),
              ai
                ? h('div', { className: 'dsh-proc-ai' }, ai.text)
                : null,
              process.services.length > 0
                ? h('div', { className: 'dsh-proc-card' },
                  h('div', { className: 'dsh-proc-card-title' }, t('services')),
                  process.services.map(service => h('div', { key: service.name, className: 'dsh-proc-small' },
                    h('div', null, `${service.display || service.name}${service.description ? ` · ${service.description.slice(0, 120)}` : ''}`))))
                : null,
              data?.parents?.length
                ? h('div', { className: 'dsh-proc-card' },
                  h('div', { className: 'dsh-proc-card-title' }, t('parentChain')),
                  h('div', { className: 'dsh-proc-small' }, data.parents.map(parent => `${parent.name} (${parent.pid})`).join(' → ')))
                : null,
              data?.related_startup?.length
                ? h('div', { className: 'dsh-proc-card' },
                  h('div', { className: 'dsh-proc-card-title' }, t('relatedStartup')),
                  data.related_startup.map(entry => h('div', { key: `${entry.source}:${entry.label}`, className: 'dsh-proc-small' },
                    `${entry.label} · ${entry.enabled ? t('enabled') : t('disabled')} · ${sourceText(t, entry.source)}`)))
                : null)
          })()
          : selectedGroup
            ? (() => {
              const group = selectedGroup
              const processes = processesByGroup.get(group.key) ?? []
              const ai = aiCache.current.get(group.root_pid)
              return h(React.Fragment, null,
                h('div', { className: 'dsh-proc-detail-head' },
                  h('button', { type: 'button', className: 'dsh-proc-back', onClick: () => setSelected(null) }, `← ${t('back')}`),
                  h('h3', { className: 'dsh-proc-detail-title' }, labelOf(group, lang)),
                  h(Pill, { tone: riskTone(group.risk) }, riskText(t, group.risk)),
                  group.autostart ? h(Pill, { tone: 'brand' }, t('autostart')) : null),
                h('div', { className: 'dsh-proc-muted' }, purposeOf(group, lang)),
                h('div', { className: 'dsh-proc-card' },
                  h('div', { className: 'dsh-proc-card-title' }, t('factsTitle')),
                  h('dl', { className: 'dsh-proc-facts' },
                    h('dt', null, t('summaryProcesses')), h('dd', null, String(group.process_count)),
                    h('dt', null, t('summaryMemory')), h('dd', null, fmtBytes(group.mem_bytes)),
                    h('dt', null, t('summaryCpu')), h('dd', null, fmtPercent(group.cpu_percent)),
                    h('dt', null, t('publisher')), h('dd', null, group.publisher || t('unknown')),
                    h('dt', null, t('path')), h('dd', null, processes[0]?.path || t('unknown')))),
                h('div', { className: 'dsh-proc-actions' },
                  h('button', {
                    type: 'button', className: 'dsh-proc-btn',
                    disabled: group.risk === 'protected' || group.risk === 'critical' || !processes.some(process => process.has_window),
                    title: group.risk === 'protected' ? t('protectedHint') : group.risk === 'critical' ? t('criticalHint') : t('closeHint'),
                    onClick: () => askGroupStop(group, processes, 'close'),
                  }, t('closeApp')),
                  h('button', {
                    type: 'button', className: 'dsh-proc-btn danger',
                    disabled: group.risk === 'protected' || group.risk === 'critical',
                    title: group.risk === 'protected' ? t('protectedHint') : group.risk === 'critical' ? t('criticalHint') : t('killHint'),
                    onClick: () => askGroupStop(group, processes, 'kill'),
                  }, t('killGroup')),
                  h('button', {
                    type: 'button', className: 'dsh-proc-btn ghost', disabled: aiBusy,
                    onClick: () => explain(group.root_pid, labelOf(group, lang)),
                  }, aiBusy ? t('aiWorking') : t('aiForGroup'))),
                ai ? h('div', { className: 'dsh-proc-ai' }, ai.text) : null,
                h('div', { className: 'dsh-proc-card' },
                  h('div', { className: 'dsh-proc-card-title' }, t('groupProcesses')),
                  processes.map(process => h('button', {
                    type: 'button', key: process.pid, className: 'dsh-proc-proc', style: { paddingLeft: 8 },
                    onClick: () => openProcess(process.pid),
                  },
                  h('span', { className: 'dsh-proc-proc-name' }, process.name),
                  process.has_window ? h(Pill, { tone: 'brand' }, t('filterApps')) : null,
                  h('span', { className: 'dsh-proc-proc-num' }, `PID ${process.pid} · ${fmtBytes(process.mem_bytes)}`)))))
            })()
            : h(Empty, { title: t('noDetail') })

        return h('div', { className: 'dsh-proc-root' },
          h('style', null, CSS),
          h('div', { className: 'dsh-proc-header' },
            h(ProcessIcon, { size: 18 }),
            h('h2', { className: 'dsh-proc-title' }, t('title')),
            h('span', { className: 'dsh-proc-badge', title: t('snapshotHint') }, t('snapshot')),
            h('span', { className: 'dsh-proc-spacer' }),
            headerActions),
          h('div', { className: 'dsh-proc-tabs' },
            h('button', {
              type: 'button', className: `dsh-proc-tab${tab === 'processes' ? ' active' : ''}`,
              onClick: () => { setTab('processes'); setSelected(null) }, 'data-testid': 'proc-tab-processes',
            }, `${t('tabProcesses')}${snapshot ? ` ${snapshot.summary.process_count}` : ''}`),
            h('button', {
              type: 'button', className: `dsh-proc-tab${tab === 'startup' ? ' active' : ''}`,
              onClick: () => { setTab('startup'); setSelected(null) }, 'data-testid': 'proc-tab-startup',
            }, `${t('tabStartup')}${snapshot ? ` ${startupCounts.all}` : ''}`)),
          h('div', { className: 'dsh-proc-body' },
            error ? h('div', { className: 'dsh-proc-banner error' },
              h('div', null, error),
              h('button', { type: 'button', className: 'dsh-proc-btn', style: { marginTop: 4 }, onClick: () => loadSnapshot() }, t('retry')))
              : null,
            snapshot && !refreshing && (parseDate(snapshot.collected_at)?.getTime() ?? 0) < Date.now() - 120000
              ? h('div', { className: 'dsh-proc-banner warn' }, t('staleHint'))
              : null,
            loading
              ? h('div', { className: 'dsh-proc-empty' },
                h('span', { className: 'dsh-proc-spin' }),
                h('div', { className: 'dsh-proc-empty-title' }, t('loading')),
                h('div', null, t('loadingHint')))
              : selected ? detailBody : tab === 'processes' ? processBody : startupBody),
          h('div', { className: 'dsh-proc-footer' },
            snapshot
              ? h('span', null, `${t('snapshotTime')} ${fmtClock(snapshot.collected_at)} · ${fmtAgo(snapshot.collected_at, t)}`)
              : h('span', null, t('footerHint')),
            h('div', { className: 'dsh-proc-footer-actions' },
              h('button', { type: 'button', className: 'dsh-proc-btn ghost', onClick: () => openTool('taskmgr') }, t('openTaskmgr')),
              h('button', { type: 'button', className: 'dsh-proc-btn ghost', onClick: () => openTool('startupapps') }, t('openStartupSettings')),
              h('button', { type: 'button', className: 'dsh-proc-btn ghost', onClick: () => openTool('services') }, t('openServices')))),
          toast ? h('div', { className: `dsh-proc-toast${toast.isError ? ' error' : ''}`, role: 'status' }, toast.message) : null)
      }
    }

    function sameEntryDetail(entry, payload) {
      const detail = payload?.detail ?? {}
      if (payload.source === 'run') return entry.detail.hive === detail.hive && entry.detail.key === detail.key && entry.detail.name === detail.name
      if (payload.source === 'folder') return entry.detail.scope === detail.scope && entry.detail.file === detail.file
      if (payload.source === 'task') return entry.detail.path === detail.path && entry.detail.name === detail.name
      if (payload.source === 'service') return entry.detail.name === detail.name
      return false
    }

    class PanelErrorBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }

      static getDerivedStateFromError(error) {
        return { error }
      }

      render() {
        if (this.state.error) {
          return h('div', { className: 'dsh-proc-empty' },
            h('div', { className: 'dsh-proc-empty-title' }, '面板渲染失败 / Panel render failed'),
            h('div', null, String(this.state.error?.message ?? this.state.error)))
        }
        return this.props.children
      }
    }

    function autoOpen(ctx) {
      if (localGet(OP_FLAG) === '1') return
      let timer = null
      let attempts = 0
      const tryOpen = () => {
        if (localGet(OP_FLAG) === '1') return
        try {
          if (ctx.sidebarRight?.mounted?.getSnapshot?.() === undefined) return
          ctx.sidebarRight.openTab(TAB_KIND)
          localSet(OP_FLAG, '1')
        } catch {
          if (attempts < 10) {
            attempts += 1
            timer = setTimeout(tryOpen, 300)
          }
        }
      }
      let unsubscribe = null
      try {
        unsubscribe = ctx.sidebarRight?.mounted?.subscribe?.(() => {
          if (timer) clearTimeout(timer)
          timer = setTimeout(tryOpen, 400)
        }) ?? null
      } catch { /* no session surface */ }
      timer = setTimeout(tryOpen, 600)
      ctx.effect(() => () => {
        if (timer) clearTimeout(timer)
        if (typeof unsubscribe === 'function') unsubscribe()
      }, 'proc: auto-open cleanup')
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en }), 'proc: dictionaries')
      const translate = ctx.locale.bind(NS)
      const Panel = makePanel(ctx, translate)
      const Footer = makeFooterButton(ctx, translate)
      const GuardedPanel = props => h(PanelErrorBoundary, null, h(Panel, props))
      ctx.effect(() => ctx.sidebarRightTabs.register({
        id: TAB_ID,
        kind: TAB_KIND,
        priority: 'extension',
        title: () => translate('title'),
        guide: [{ id: 'main', order: 90, title: () => translate('title'), description: () => translate('guide') }],
      }), 'proc: tab type')
      ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
        name: 'sidebar.right.pane.tab', key: TAB_ID, locale: NS,
      }, GuardedPanel))
      ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
        name: 'sidebar.footer.action', id: 'process-manager', order: 90, locale: NS,
      }, Footer))
      ctx.slots.inject('conversation.chat.commandview', function* () {
        for (const key of COMMANDS) {
          yield ctx.slots.register({ name: 'conversation.chat.commandview', key, locale: NS }, CompactCommandRow)
        }
      })
      autoOpen(ctx)
    }

    return {
      inject: ['slots', 'locale', 'layout', 'remote', 'remote.commands', 'remote.workspaceFiles', 'sidebarRight', 'sidebarRightTabs'],
      apply,
    }
  },
})
