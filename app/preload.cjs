const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktop',{
  exportImage:payload=>ipcRenderer.invoke('export-image',payload),
  load:()=>ipcRenderer.invoke('load'),save:s=>ipcRenderer.invoke('save',s),
  fold:v=>ipcRenderer.invoke('fold',v),minimize:()=>ipcRenderer.invoke('minimize'),
  close:()=>ipcRenderer.invoke('close'),export:()=>ipcRenderer.invoke('export'),
  startTabDrag:p=>ipcRenderer.send('tab-drag-start',p),moveTab:p=>ipcRenderer.send('tab-drag-move',p),
  endTabDrag:()=>ipcRenderer.invoke('tab-drag-end'),
  onRequestClose:callback=>ipcRenderer.on('request-close',callback),
  onFold:callback=>ipcRenderer.on('folded',(_,v)=>callback(v))
});
