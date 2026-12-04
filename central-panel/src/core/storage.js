import {normalizeState} from './state.js';
const KEY='daftar-markazi.central-panel.shell.v1';
export function readPreferences(storage,ids){try{return normalizeState(JSON.parse(storage.getItem(KEY)),ids)}catch{return normalizeState(null,ids)}}
export function writePreferences(storage,state){try{storage.setItem(KEY,JSON.stringify(state));return true}catch{return false}}
