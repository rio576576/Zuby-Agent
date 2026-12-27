import { contextBridge, ipcRenderer, webFrame, webUtils } from 'electron';
import type { ZubyAgentDesktopApi, GlanceShape } from './api';

const api: ZubyAgentDesktopApi = {
  getGateway: () => ipcRenderer.invoke('zuby:getGateway'),
  platform: process.platform as ZubyAgentDesktopApi['platform'],
  version: process.env.ZUBY_VERSION ?? '0.1.0',
  openExternal: (url) => ipcRenderer.invoke('zuby:openExternal', url),
  authRelay: (req) => ipcRenderer.invoke('zuby:authRelay', req),
  authRelayCancel: (port) => ipcRenderer.invoke('zuby:authRelayCancel', port),
  supportPanel: (state) => ipcRenderer.send('zuby:supportPanel', state),
  onSupportToggle: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, to: { open: boolean }) => cb(to);
    ipcRenderer.on('zuby:supportToggle', h);
    return () => ipcRenderer.off('zuby:supportToggle', h);
  },
  onSupportUnread: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, u: { count: number }) => cb(u);
    ipcRenderer.on('zuby:supportUnread', h);
    return () => ipcRenderer.off('zuby:supportUnread', h);
  },
  onSupportFailed: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, f: { failed: boolean }) => cb(f);
    ipcRenderer.on('zuby:supportFailed', h);
    return () => ipcRenderer.off('zuby:supportFailed', h);
  },
  showInFolder: (p) => ipcRenderer.invoke('zuby:showInFolder', p),
  openNotices: () => ipcRenderer.invoke('zuby:openNotices'),
  remoteFile: (req) => ipcRenderer.invoke('zuby:remoteFile', req),
  chatPicture: (req) => ipcRenderer.invoke('zuby:chatPicture', req),
  brainWire: (req) => ipcRenderer.invoke('zuby:brainWire', req),
  pickFiles: (opts) => ipcRenderer.invoke('zuby:pickFiles', opts ?? {}),
  saveFile: (req) => ipcRenderer.invoke('zuby:saveFile', req),
  directory: (req: { kind: string; slug?: string }) => ipcRenderer.invoke('zuby:directory', req),
  githubStar: (req: { op: string; answer?: string }) => ipcRenderer.invoke('zuby:githubStar', req),
  pathForFile: (file) => { try { return webUtils.getPathForFile(file); } catch { return ''; } },
  imageToJpeg: (p) => ipcRenderer.invoke('zuby:imageToJpeg', p),
  fileThumbnail: (p) => ipcRenderer.invoke('zuby:fileThumbnail', p),
  setTheme: (t) => ipcRenderer.invoke('zuby:setTheme', t),
  setLanguage: (code, chosen) => ipcRenderer.send('zuby:language', { code, chosen }),
  onNativeTheme: (cb) => {
    const h = (_e: unknown, dark: boolean) => cb(dark);
    ipcRenderer.on('zuby:nativeTheme', h);
    return () => ipcRenderer.off('zuby:nativeTheme', h);
  },
  getNativeTheme: () => ipcRenderer.invoke('zuby:getNativeTheme'),
  windowControl: (a) => ipcRenderer.send('zuby:windowControl', a),
  zoom: { get: () => webFrame.getZoomFactor(), set: (f) => ipcRenderer.send('zuby:zoom', f) },
  windowChrome: {
    place: () => ipcRenderer.send('zuby:windowChrome'),
    tint: (color, height) => ipcRenderer.send('zuby:windowTint', color, height),
    onFullScreen: (cb) => {
      const h = (_e: unknown, full: boolean) => cb(full);
      ipcRenderer.on('zuby:fullScreen', h);
      return () => ipcRenderer.off('zuby:fullScreen', h);
    },
    windowGlass: (on) => ipcRenderer.invoke('zuby:windowGlass', on),
    windowActive: () => ipcRenderer.invoke('zuby:windowActive'),
    onWindowActive: (cb) => {
      const h = (_e: unknown, active: boolean) => cb(active);
      ipcRenderer.on('zuby:windowActive', h);
      return () => ipcRenderer.off('zuby:windowActive', h);
    },
    reducedTransparency: () => ipcRenderer.invoke('zuby:reducedTransparency'),
    onReducedTransparency: (cb) => {
      const h = (_e: unknown, on: boolean) => cb(on);
      ipcRenderer.on('zuby:reducedTransparency', h);
      return () => ipcRenderer.off('zuby:reducedTransparency', h);
    },
  },
  openTerminal: (cmd) => ipcRenderer.invoke('zuby:openTerminal', cmd),
  openSystemSettings: (pane) => ipcRenderer.invoke('zuby:openSystemSettings', pane),
  requestMicrophone: () => ipcRenderer.invoke('zuby:requestMicrophone'),
  microphoneAccess: () => ipcRenderer.invoke('zuby:microphoneAccess'),
  computerName: () => ipcRenderer.invoke('zuby:computerName'),
  atComputer: () => ipcRenderer.invoke('zuby:atComputer'),
  usedApp: () => { ipcRenderer.send('zuby:usedApp'); },
  analytics: {
    track: (event, props) => ipcRenderer.send('zuby:analytics', { op: 'track', event, props }),
    featureUsed: (feature) => ipcRenderer.send('zuby:analytics', { op: 'feature', feature }),
    traits: (props) => ipcRenderer.send('zuby:analytics', { op: 'traits', props }),
    error: (e) => ipcRenderer.send('zuby:analytics', { op: 'error', error: { name: e.name, message: e.message, stack: e.stack } }),
  },
  relaunch: () => ipcRenderer.send('zuby:relaunch'),
  onQuitRequest: (cb) => {
    const h = (_e: unknown, req: { id: number; working: number }) => cb(req);
    ipcRenderer.on('zuby:quitRequest', h);
    return () => ipcRenderer.off('zuby:quitRequest', h);
  },
  onQuitCancel: (cb) => {
    const h = (_e: unknown, id: number) => cb(id);
    ipcRenderer.on('zuby:quitCancel', h);
    return () => ipcRenderer.off('zuby:quitCancel', h);
  },
  onQuitHint: (cb) => {
    const h = (_e: unknown, hint: { botIds: string[]; working: number } | null) => cb(hint);
    ipcRenderer.on('zuby:quitHint', h);
    return () => ipcRenderer.off('zuby:quitHint', h);
  },
  quitAck: (id) => ipcRenderer.send('zuby:quitAck', id),
  answerQuit: (id, ok) => ipcRenderer.send('zuby:quitAnswer', id, ok),
  voiceBarSize: (size) => ipcRenderer.send('zuby:voiceBarSize', size),
  voiceBarIgnore: (ignore) => ipcRenderer.send('zuby:voiceBarIgnore', ignore),
  voiceBarClose: () => ipcRenderer.send('zuby:voiceBarClose'),
  onVoiceBarEnd: (cb) => {
    const h = () => cb();
    ipcRenderer.on('zuby:voiceBarEnd', h);
    return () => ipcRenderer.off('zuby:voiceBarEnd', h);
  },
  showApp: () => ipcRenderer.send('zuby:showApp'),
  floatSize: (size) => ipcRenderer.send('zuby:floatSize', size),
  floatIgnore: (ignore) => ipcRenderer.send('zuby:floatIgnore', ignore),
  floatShow: (show) => ipcRenderer.send('zuby:floatShow', show),
  openInApp: (to) => ipcRenderer.send('zuby:openInApp', to),
  openDashboardWindow: () => ipcRenderer.send('zuby:openDashboardWindow'),
  talkHide: () => ipcRenderer.send('zuby:talkHide'),
  onTalkKey: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, key: { fresh: boolean }) => cb(key);
    ipcRenderer.on('zuby:talkKey', h);
    return () => ipcRenderer.off('zuby:talkKey', h);
  },
  talkStatus: () => ipcRenderer.invoke('zuby:talkStatus'),
  heyZubyKeys: () => ipcRenderer.invoke('zuby:heyZubyKeys'),
  onGlanceShape: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, shape: GlanceShape) => cb(shape);
    ipcRenderer.on('zuby:glanceShape', h);
    // the shape main measured may have been sent before the page listened
    ipcRenderer.send('zuby:glanceShapeAsk');
    return () => ipcRenderer.off('zuby:glanceShape', h);
  },
  glanceHit: (hit) => ipcRenderer.send('zuby:glanceHit', hit),
  glanceActive: (active) => ipcRenderer.send('zuby:glanceActive', active),
  onGlancePointer: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, p: { x: number; y: number }) => cb(p);
    ipcRenderer.on('zuby:glancePointer', h);
    return () => ipcRenderer.off('zuby:glancePointer', h);
  },
  onHeyZubyOpen: (cb) => {
    const h = () => cb();
    ipcRenderer.on('zuby:heyZubyOpen', h);
    return () => ipcRenderer.off('zuby:heyZubyOpen', h);
  },
  onHeyZubyTalk: (cb) => {
    const h = () => cb();
    ipcRenderer.on('zuby:heyZubyTalk', h);
    return () => ipcRenderer.off('zuby:heyZubyTalk', h);
  },
  heyZubyTalking: (on) => ipcRenderer.send('zuby:heyZubyTalking', on),
  heyZubyPointer: () => ipcRenderer.invoke('zuby:heyZubyPointer'),
  onHeyZubyVoice: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, here: boolean) => cb(!!here);
    ipcRenderer.on('zuby:heyZubyVoice', h);
    ipcRenderer.send('zuby:heyZubyVoiceAsk');
    return () => ipcRenderer.off('zuby:heyZubyVoice', h);
  },
  drawHit: (hit) => ipcRenderer.send('zuby:drawHit', hit),
  onDrawPointer: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, p: { x: number; y: number }) => cb(p);
    ipcRenderer.on('zuby:drawPointer', h);
    return () => ipcRenderer.off('zuby:drawPointer', h);
  },
  onEndVoice: (cb) => {
    const h = () => cb();
    ipcRenderer.on('zuby:endVoice', h);
    return () => ipcRenderer.off('zuby:endVoice', h);
  },
  endVoiceBar: () => ipcRenderer.send('zuby:voiceBarHangUp'),
  onNavigate: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, to: { to: 'settings' | 'bot' | 'newBot' | 'chat' | 'apps' | 'workflow' | 'marketplace'; id?: string; computer?: string; groupId?: string; step?: string }) => cb(to);
    ipcRenderer.on('zuby:navigate', h);
    return () => ipcRenderer.off('zuby:navigate', h);
  },
  onAppsSignedIn: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, back: { code?: string; state?: string; error?: string }) => cb(back);
    ipcRenderer.on('zuby:appsSignedIn', h);
    return () => ipcRenderer.off('zuby:appsSignedIn', h);
  },
  onImessageSignedIn: (cb) => {
    const h = (_e: Electron.IpcRendererEvent, back: { code?: string; state?: string; error?: string }) => cb(back);
    ipcRenderer.on('zuby:imessageSignedIn', h);
    return () => ipcRenderer.off('zuby:imessageSignedIn', h);
  },
};
contextBridge.exposeInMainWorld('zuby', api);
