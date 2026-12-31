window.__mockRequests=[];
window.__mockHistoryFilters=[];
window.__mockAdminId='mock-admin-1';
window.__deferPushPreview=new URLSearchParams(location.search).get('deferPreview')==='1';
window.__confirmPrompts=[];
window.__failDraftWrites=new URLSearchParams(location.search).get('failDraftWrites')==='1';
window.confirm=(text='')=>{window.__confirmPrompts.push(String(text));return true;};
if(window.__failDraftWrites){const originalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(String(key).startsWith('chabad-calendar-admin-push-'))throw new Error('mock local storage quota failure');return originalSetItem.call(this,key,value);};}
if(new URLSearchParams(location.search).get('fullDraftList')==='1'){const seed=Array.from({length:30},(_,index)=>({id:`seed-${index}`,name:`Saved draft ${index}`,destination:'calendar',title:'',body:'',readerContent:'',updatedAt:new Date(Date.now()-index*1000).toISOString()}));localStorage.setItem('chabad-calendar-admin-push-drafts-v2:mock-admin-1',JSON.stringify(seed));}
window.__mockHistory=[
  {id:'mock-history-reader',title:'היסטוריית קורא',body:'התראה קצרה',destination:'reader',readerTitle:'קורא ישן',readerContent:'שורה ראשונה\n\n  7. פריט',readerRichDocument:{schema:'luach.push-reader',version:2,blocks:[{type:'paragraph',align:'center',direction:'rtl',runs:[{text:'שורה ראשונה'}]},{type:'list-item',align:'start',direction:'rtl',list:{kind:'number',depth:1,marker:'7.'},runs:[{text:'פריט',italic:true}]}]},targetMode:'test',status:'completed',recipientCount:1,acceptedCount:1,failedCount:0,invalidCount:0,unknownCount:0,createdAt:'2026-12-30T09:00:00.000Z',archivedAt:null,scheduleId:null},
  {id:'mock-history-url',title:'קישור חיצוני',body:'לחצו כאן',destination:'url',destinationUrl:'https://example.org/reader',targetMode:'broadcast',status:'partial',recipientCount:2,acceptedCount:1,failedCount:1,invalidCount:0,unknownCount:0,createdAt:'2026-12-29T09:00:00.000Z',archivedAt:null,scheduleId:null}
];
document.addEventListener('DOMContentLoaded',()=>{const sink=document.createElement('textarea');sink.id='mock-requests';sink.hidden=true;document.body.append(sink);if(window.__deferPushPreview){const resolve=document.createElement('button');resolve.id='mock-resolve-preview';resolve.type='button';resolve.textContent='QA: השלמת תצוגה מקדימה';resolve.onclick=()=>window.__resolvePushPreview?.();document.body.append(resolve);}});
window.adsManagerSettings={load:()=>12,validate:value=>Math.max(5,Math.min(300,Number(value)||12)),save:()=>{},exportConfig:value=>({bannerRotationSeconds:Number(value)})};
window.prompt=()=> 'https://example.org/mock-reader';
window.adsBackend={completeGoogleSignIn:async()=>false,hasSession:()=>true,api:async(path,method='GET',data)=>{
  if(path==='session')return {adminId:window.__mockAdminId,feedUrl:'http://127.0.0.1:8766/mock-feed'};
  if(path==='login'&&method==='POST'){window.__mockAdminId=String(data?.email||'mock-admin-2');return {ok:true};}
  if(path==='logout'&&method==='POST')return {ok:true};
  if(path==='campaigns')return [];
  if(path==='clicks')return [];
  if(path==='display-settings')return {bannerRotationSeconds:12};
  if(path==='push-stats')return {total:1,byPlatform:{android:1},testDevice:{platform:'android'}};
  if(path==='push-history'){window.__mockHistoryFilters.push(structuredClone(data||{}));const items=window.__mockHistory.filter(row=>(data?.archiveMode==='archived')===!!row.archivedAt&&(!data?.destination||data.destination===row.destination)&&(!data?.targetMode||data.targetMode===row.targetMode)&&(!data?.status||data.status===row.status)&&(!data?.query||(String(row.title)+' '+String(row.body)+' '+String(row.readerContent||'')).toLowerCase().includes(data.query.toLowerCase()))&&(!data?.from||row.createdAt>=data.from)&&(!data?.to||row.createdAt<data.to));return {items:items.slice(0,50),nextBeforeId:null,hasMore:false};}
  if(path==='push-history-archive'&&method==='POST'){const row=window.__mockHistory.find(item=>item.id===data?.id);if(!row)throw new Error('Mock history item missing');row.archivedAt=data.archived?'2026-12-31T09:00:00.000Z':null;window.__mockRequests.push({path,method,data:structuredClone(data)});return {id:row.id,archived:!!row.archivedAt};}
  if(path==='push-schedules')return [
    {id:'mock-v1-reader-schedule',title:'טיוטת V1',body:'תצוגה קצרה',destination:'reader',url:'chabad-calendar-native://push/reader?id=mock-v1-reader-schedule',readerTitle:'הודעה ישנה',readerContent:'שורה אחת\nבתוך פסקה\n\nכותרת נטויה',readerRichDocument:{schema:'luach.push-reader',version:1,blocks:[{type:'paragraph',runs:[{text:'שורה אחת\nבתוך פסקה',bold:true}]},{type:'paragraph',runs:[{text:'כותרת נטויה',italic:true,size:'large'}]}]},scheduleType:'daily',localDate:null,localTime:'09:00',weekdays:[],monthDay:null,targetMode:'test',status:'active',skippedOccurrenceCount:0,acceptedCount:0,failedCount:0,unknownCount:0},
    {id:'mock-v2-marker-schedule',title:'מספור V2',body:'תצוגה קצרה',destination:'reader',url:'chabad-calendar-native://push/reader?id=mock-v2-marker-schedule',readerTitle:'רשימה ממוספרת',readerContent:'פסקה\n\n  7. פריט ממוספר\n  8. המשך הרשימה',readerRichDocument:{schema:'luach.push-reader',version:2,blocks:[{type:'paragraph',align:'center',direction:'rtl',runs:[{text:'פסקה'}]},{type:'list-item',align:'start',direction:'rtl',list:{kind:'number',depth:1,marker:'7.'},runs:[{text:'פריט ממוספר'}]},{type:'list-item',align:'start',direction:'rtl',list:{kind:'number',depth:1,marker:'8.'},runs:[{text:'המשך הרשימה'}]}]},scheduleType:'daily',localDate:null,localTime:'09:00',weekdays:[],monthDay:null,targetMode:'test',status:'active',skippedOccurrenceCount:0,acceptedCount:0,failedCount:0,unknownCount:0}
  ];
  if(path==='push-schedule-preview'){window.__mockRequests.push({path,method,data:structuredClone(data)});if(window.__deferPushPreview)await new Promise(resolve=>{window.__resolvePushPreview=resolve;});return {targetMode:data?.targetMode||'test',recipientCount:1,activeDevices:1,groups:[{timeZone:'Asia/Jerusalem',nextLocal:'2026-12-30T09:00',recipients:1}]};}
  if(path==='push-schedule-save'||path==='push-broadcast'){
    const copy=structuredClone(data);
    window.__mockRequests.push({path,method,data:copy});
    document.querySelector('#mock-requests')?.setAttribute('value',JSON.stringify(window.__mockRequests));
    document.documentElement.dataset.mockRequests=JSON.stringify(window.__mockRequests);
    if(path==='push-broadcast')return {status:'completed',recipientCount:1,acceptedCount:1,failedCount:0,invalidCount:0,unknownCount:0};
    return {ok:true};
  }
  throw new Error('Unexpected mock API path: '+path);
}};
