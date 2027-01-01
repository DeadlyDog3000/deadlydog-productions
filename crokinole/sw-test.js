// test branch only: the real worker with a switch that cuts the connection
const real=self.fetch.bind(self);let cut=false;
self.fetch=(...a)=>cut?Promise.reject(new TypeError('cut')):real(...a);
self.addEventListener('message',e=>{if(e.data&&'cut' in e.data){cut=e.data.cut;e.ports[0].postMessage('ok')}});
importScripts('sw.js');
