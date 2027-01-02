import { contextBridge, ipcRenderer } from 'electron'

const METHODS = ['info', 'entries', 'entry', 'sources', 'document', 'search', 'user', 'saveSettings', 'setFavorite', 'setNote', 'setProgress', 'visit', 'saveMark', 'deleteMark', 'saveRoute', 'deleteRoute', 'saveResult', 'deleteResult', 'savePlan', 'deletePlan', 'saveMatch', 'deleteMatch', 'saveBuild', 'deleteBuild',
  'backups', 'backupNow', 'restore', 'exportData', 'importData', 'installPack', 'openDataDir', 'openSource', 'saveQuestion', 'clearQuestions', 'checkUpdates', 'openNote', 'updateState', 'updateSeen', 'updateCheck', 'updateDownload', 'updateCancel', 'updateInstall', 'openRelease', 'importState', 'importKey', 'importForget', 'importStart', 'importCancel', 'openKeySite', 'flights', 'clearFlights']
contextBridge.exposeInMainWorld('atlas', Object.fromEntries(METHODS.map(m => [m, (...a: unknown[]) => ipcRenderer.invoke(`atlas:${m}`, ...a)])))
