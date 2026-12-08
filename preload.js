const { contextBridge, ipcRenderer } = require('electron');
const inv = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);

contextBridge.exposeInMainWorld('api', {
  getState: inv('state:get'),
  saveConfig: inv('config:save'),
  setIgnore: (v) => ipcRenderer.send('mouse:ignore', v),
  liveBlur: (v) => ipcRenderer.send('blur:live', v),
  shape: (rects) => ipcRenderer.send('shape', rects),
  editState: (v) => ipcRenderer.send('edit:state', v),
  open: inv('open'),
  pickFile: inv('pick'),
  media: { get: inv('media:get'), key: inv('media:key'), thumb: inv('media:thumb') },
  ha: {
    getConf: inv('ha:getConf'), setConf: inv('ha:setConf'),
    list: inv('ha:list'), states: inv('ha:states'), act: inv('ha:act'), call: inv('ha:call'),
  },
  sys: inv('sys:get'), icon: inv('icon:get'), apps: inv('apps:list'),
  update: { check: inv('update:check'), install: inv('update:install') },
  onUpdate: (cb) => ipcRenderer.on('update:available', (_e, d) => cb(d)),
  onCursor: (cb) => ipcRenderer.on('cursor', (_e, d) => cb(d)),
  onEdit: (cb) => ipcRenderer.on('edit:toggle', () => cb()),
  onWallpaper: (cb) => ipcRenderer.on('wallpaper', (_e, d) => cb(d)),
});
