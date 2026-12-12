Warning: truncated output (original token count: 5152)
Total output lines: 88

'use strict';
const $=id=>document.getElementById(id),form=$('campaign-form');let campaigns=[],clickRows=[],editing=null,busy=false,dirty=false,placement='banner';
const labels={draft:'טיוטה',live:'פעיל עכשיו',scheduled:'מתוזמן',paused:'מושהה',expired:'הסתיים'};
function message(text,error=false){$('message').textContent=text;$('message').classList.toggle('error',error);}
async function api(path,method='GET',data){return window.adsBackend.api(path,method,data);}
function lock(value){busy=value;document.querySelectorAll('button').forEach(b=>b.disabled=value);}
function node(tag,text,className){const n=document.createElement(tag);if(text)n.textContent=text;if(className)n.className=className;return n;}
function safeUrl(value){try{const u=new URL(value);return (u.protocol==='https:'||(u.origin===location.origin&&location.hostname==='localhost'&&/^\/media\/[a-f0-9]{32}\.(png|jpg|webp|gif|mp4|webm)$/.test(u.pathname)))&&!u.username&&!u.password?u.href:'';}catch{return '';}}
function localDate(value){if(!value)return '';const d=new Date(value),pad=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;}
function read(){const d=Object.fromEntries(new FormData(form));return {...d,popupSeconds:Number(d.popupSeconds),id:editing?.id,revision:editing?.revision,banner:editing?!!editing.banner:placement==='banner',popup:editing?!!editing.popup:placement==='popup',starts:d.starts?new Date(d.starts).toISOString():'',ends:d.ends?new Date(d.ends).toISOString():''};}
function renderList(){const list=$('list');list.replaceChildren();for(const type of ['banner','popup'])$('count-'+type).textContent=campaigns.filter(a=>a[type]).length;const filtered=campaigns.filter(a=>a[placement]&&($('filter').value==='all'||a.displayStatus===$('filter').value));if(!filtered.length)list.append(node('p',placement==='banner'?'אין באנרים במצב הזה. אפשר להוסיף באנר חדש.':'אין פופאפים במצב הזה. אפשר להוסיף פופאפ חדש.','hint'));for(const a of filtered){const b=node('button','',`campaign-row ${editing?.id===a.id?'selected':''}`);b.append(node('strong',a.title),node('span',labels[a.displayStatus],`badge ${a.displayStatus}`),node('small',[a.banner?'באנר':'',a.popup?'פופאפ':''].filter(Boolean).join(' · ')));b.onclick=()=>{if(dirty&&!confirm('לעזוב את השינויים שלא נשמרו?'))return;edit(a);};list.append(b);}}
function renderClicks(rows){
 const kind=placement==='popup'?'popup':'banner',byCampaign=new Map();
 let countTotal=0;
 for(const row of Array.isArray(rows)?rows:[]){if(row.placement!==kind)continue;const count=Math.max(0,Number(row.clicks)||0);countTotal+=count;byCampaign.set(row.campaign_id,(byCampaign.get(row.campaign_id)||0)+count);}
 $('clicks-totals').replaceChildren();$('clicks-campaigns').replaceChildren();
 const totalCard=node('div','','click-total');totalCard.append(node('strong',countTotal.toLocaleString('he-IL')),node('span',kind==='banner'?'לחיצות על באנרים':'לחיצות על פופאפים'));$('clicks-totals').append(totalCard);
 const head=node('div','','click-campaign-row click-campaign-head');head.append(node('span','קמפיין'),node('span','לחיצות'));$('clicks-campaigns').append(head);
 for(const campaign of campaigns){if(!campaign[kind])continue;const count=byCampaign.get(campaign.id)||0;if(!count)continue;const row=node('div','','click-campaign-row');row.append(node('span',campaign.title),node('span',count.toLocaleString('he-IL')));$('clicks-campaigns').append(row);}
 $('clicks-totals').hidden=false;$('clicks-status').textContent=countTotal?'מוצגים נתוני הלחיצות עבור '+(kind==='banner'?'באנרים בלבד.':'פופאפים בלבד.'):'עדיין לא נרשמו לחיצות על '+(kind==='banner'?'באנרים.':'פופאפים.');
}function edit(item){editing=item?{...item}:null;form.reset();const values=item||{title:'',body:'',url:'',imageUrl:'',videoUrl:'',starts:'',ends:'',banner:placement==='banner',popup:placement==='popup',status:'draft'};for(const k of ['title','body','url','imageUrl','videoUrl','status'])form.elements[k].value=values[k]||'';for(const k of ['starts','ends'])form.elements[k].value=localDate(values[k]);$('editor-title').textContent=(item?'עריכת ':'יצירת ')+(placement==='banner'?'באנר':'פופאפ');$('shared-notice').hidden=!(item?.banner&&item?.popup);$('video-fields').hidden=!values.popup;$('popup-duration').hidden=!values.popup;form.elements.popupSeconds.value=values.popupSeconds??5;$('media-help').textContent=values.popup?'לתמונת פופאפ מומלץ יחס 3:4 (1080×1440 פיקסלים); היא תותאם למסך ותוצג בשלמותה. עד 8MB. לווידאו מומלץ יחס 16:9 (1920×1080), MP4/WebM עד 30MB ועד 60 שניות.':'תמונת באנר: PNG/JPEG/WebP/GIF עד 8MB. ניתן להעלות קובץ או להזין כתובת HTTPS. החלפת התמונה מתפרסמת רק בשמירת הבאנר.';$('status').textContent=item?labels[item.displayStatus]:'טרם נשמר';$('delete').hidden=!item;$('pause').hidden=!item;$('activate').hidden=!item;$('editor').hidden=false;$('editor-empty').hidden=true;$('preview-panel').hidden=false;dirty=false;renderList();preview();}
function preview(){let a;try{a=read();}catch{return;}$('media-warning').textContent='';for(const [id,isPopup,enabled] of [['banner-preview',false,a.banner],['popup-preview',true,a.popup]]){const box=$(id);box.replaceChildren();if(!enabled){box.append(node('p','מיקום זה אינו פעיל','hint'));continue;}const image=safeUrl(a.imageUrl),video=safeUrl(a.videoUrl);if(isPopup&&video){const v=document.createElement('video');v.src=video;v.controls=true;v.playsInline=true;v.preload='metadata';if(image)v.poster=image;v.onloadedmetadata=()=>{if(v.duration>60)$('media-warning').textContent='הסרטון ארוך מ־60 שניות. באפליקציה ההפעלה נעצרת אחרי דקה; מומלץ להעלות קטע קצר.';};v.ontimeupdate=()=>{if(v.currentTime>=60)v.pause();};v.onerror=()=>{$('media-warning').textContent='לא ניתן לטעון את הסרטון. בדקו קישור ציבורי ישיר ופורמט MP4/WebM.';};box.append(v);}else if(image){const img=document.createElement('img');img.src=image;img.alt='';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();box.append(img);}if(isPopup&&a.body.trim())box.append(node('p',a.body.trim(),'preview-caption'));}}async function refresh(){campaigns=await api('campaigns');renderList();try{clickRows=await api('clicks');renderClicks(clickRows);}catch{$('clicks-totals').hidden=true;$('clicks-campaigns').replaceChildren();$('clicks-status').textContent='נתוני הקליקים יופיעו לאחר התקנת מיגרציית הפרסומות ב־Supabase.';}}function showLogin(){ $('auth-loading').hidden=true;$('workspace').hidden=true;$('login-panel').hidden=false;$('logout').hidden=true; }
async function signedIn(){const session=await api('session');$('auth-loading').hidden=true;$('feed').href=session.feedUrl;$('feed').textContent='הפיד הציבורי: '+session.feedUrl;$('login-panel').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;await refresh();try{const config=await api('display-settings');$('rotation-seconds').value=rotation.validate(config.bannerRotationSeconds);$('rotation-status').textContent='נטען מהשרת. האפליקציה המעודכנת משתמשת במרווח הזה.';}catch{$('rotation-status').textContent='הגדרת השרת אינה זמינה. נדרשת התקנת מיגרציית הפרסומות; ההעדפה המקומית לא משפיעה על האפליקציה.';}if(!$('editor').hidden&&editing){const current=campaigns.find(a=>a.id===editing.id);if(current)edit(current);}}
$('login-form').onsubmit=async e=>{e.preventDefault();lock(true);try{await api('login','POST',{email:$('email').value,password:$('password').value});$('password').value='';await signedIn();message('התחברתם בהצלחה');}catch(e){message(e.message,true);}finally{lock(false);}};
$('google-login').onclick=async()=>{lock(true);try{await window.adsBackend.signInWithGoogle();}catch(e){message(e.message,true);lock(false);}};
$('logout').onclick=async()=>{if(dirty&&!confirm('לצאת ללא שמירת השינויים?'))return;lock(true);try{await api('logout','POST',{});editing=null;campaigns=[];form.reset();$('list').replaceChildren();$('editor').hidden=true;$('editor-empty').hidden=false;$('preview-panel').hidden=true;$('workspace').hidden=true;$('login-panel').hidden=false;$('logout').hidden=true;dirty=false;message('יצאתם מהמערכת');}catch(e){message(e.message,true);}finally{lock(false);}};
$('create').onclick=()=>{if(dirty&&!confirm('לעזוב את השינויים שלא נשמרו?'))return;edit(null);form.elements.title.focus();};$('filter').onchange=renderList;$('clicks-refresh').onclick=()=>refresh().catch(e=>message(e.message,true));form.oninput=()=>{dirty=true;preview();};form.onchange=()=>{dirty=true;preview();};
async function save(status){if(busy||!form.reportValidity())return;let data;try{data=read();if(status)data.status=status;if(!data.banner&&!data.popup)throw Error('בחרו באנר או פופאפ');if(data.videoUrl&&!data.popup)throw Error('וידאו דורש בחירה בפופאפ');}catch(e){message(e.message,true);return;}lock(true);try{const previous=new Set(campaigns.map(a=>a.id));campaigns=await api('campaigns','POST',data);const saved=editing?campaigns.find(a=>a.id===editing.id):campaigns.find(a=>!previous.has(a.id));edit(saved);message('הקמפיין נשמר. משתמשי האפליקציה יקבלו את הפיד המעודכן בפתיחה הבאה.');}catch(e){message(e.message,true);}finally{lock(false);}}
form.onsubmit=e=>{e.preventDefault();sa…152 tokens truncated…y{lock(false);}};
$('timezone').textContent='התזמון מוזן לפי אזור הזמן של מחשב זה: '+Intl.DateTimeFormat().resolvedOptions().timeZone+'. שדה ריק = ללא הגבלה. השרת שומר זמן מוחלט.';
 const pushDestination=$('push-destination'),pushUrlField=$('push-url-field'),pushUrl=$('push-url'),readerTitle=$('push-reader-title'),readerBody=$('push-reader-body');
 function updatePushFields(){const external=pushDestination.value==='url',reader=pushDestination.value==='reader';pushUrlField.hidden=!external;pushUrl.required=external;$('push-reader-title-field').hidden=!reader;$('push-reader-body-field').hidden=!reader;readerTitle.required=reader;readerBody.required=reader;}
 pushDestination.onchange=updatePushFields;updatePushFields();
 function pushHistoryRows(rows){const box=$('push-history-list');box.replaceChildren();for(const row of rows||[]){const item=document.createElement('article');item.className='push-history-row';const date=new Date(row.createdAt).toLocaleString('he-IL');const status={queued:'ממתינה',in_progress:'בעבודה',completed:'התקבלו',partial:'התקבלו חלקית',failed:'נכשלה',no_recipients:'ללא מכשירים'}[row.status]||row.status;const heading=node('strong',row.title);const stats=node('span',`${date} · ${status} · ${row.acceptedCount||0}/${row.recipientCount||0} התקבלו · ${row.failedCount||0} נכשלו · ${row.invalidCount||0} לא פעילים`,'hint');item.append(heading,stats);box.append(item);}if(!rows?.length)box.append(node('p','אין עדיין היסטוריית שליחות.','hint'));}
 async function refreshPushOverview(){try{const stats=await api('push-stats');$('push-device-total').textContent=String(stats.total??0);$('push-platform-counts').textContent=Object.entries(stats.byPlatform||{}).map(([platform,count])=>`${platform==='ios'?'iOS':platform==='android'?'Android':platform}: ${count}`).join(' · ')||'אין מכשירים רשומים';const paired=!!stats.testDevice;$('push-test-device-status').textContent=paired?`מכשיר בדיקה משויך: ${stats.testDevice.platform==='ios'?'iPhone':'Android'}`:'לא משויך מכשיר בדיקה';$('push-test-only').disabled=!paired;pushHistoryRows(await api('push-history'));}catch(error){$('push-history-list').replaceChildren(node('p','נתוני פוש אינם זמינים. יש להתקין את מיגרציית הפושים.','hint'));}}
 let pushPairingValue='';$('push-refresh-data').onclick=()=>void refreshPushOverview();$('push-pair-create').onclick=async()=>{try{$('push-pair-copy').hidden=true;$('push-pair-code').textContent='יוצר קוד זמני…';const result=await api('push-pair-code','POST',{});pushPairingValue=result.code;$('push-pair-code').textContent=`קוד חד־פעמי: ${result.code} · תקף לעשר דקות. פתחו באפליקציה הגדרות ← הגדרות פיתוח והזינו את הקוד במכשיר המיועד.`;$('push-pair-copy').hidden=false;}catch(error){pushPairingValue='';$('push-pair-code').textContent='יצירת הקוד נכשלה: '+error.message;}};$('push-pair-copy').onclick=async()=>{if(!pushPairingValue)return;try{await navigator.clipboard.writeText(pushPairingValue);$('push-status').textContent='הקוד הועתק. הזינו אותו באפליקציה במכשיר המיועד.';}catch{$('push-status').textContent='לא ניתן להעתיק אוטומטית; סמנו והעתיקו את הקוד שמופיע בממשק.';}};
 $('push-form').onsubmit=async event=>{event.preventDefault();if(busy)return;const title=$('push-title-input').value.trim(),body=$('push-body-input').value.trim(),destination=pushDestination.value,url=pushUrl.value.trim(),mode=$('push-test-only').checked?'test':'broadcast';if(destination==='reader'&&(!readerTitle.value.trim()||!readerBody.value.trim()))return;if(!title||!body)return;const confirmText=mode==='test'?'לשלוח הודעת בדיקה רק למכשיר ששויך באפליקציה?':'לשלוח את ההודעה "'+title+'" לכל המכשירים הפעילים?';if(!confirm(confirmText))return;lock(true);$('push-status').textContent='שולח…';try{const result=await api('push-broadcast','POST',{title,body,destination,url,readerTitle:readerTitle.value,readerBody:readerBody.value,mode});$('push-status').textContent=result.recipientCount?`Expo קיבלה ${result.acceptedCount} מתוך ${result.recipientCount} הודעות. ${result.failedCount?`נכשלו ${result.failedCount}.`:''}`:'לא נמצאו מכשירים פעילים מתאימים.';if(result.recipientCount)message('תוצאת השליחה נשמרה בהיסטוריה.');await refreshPushOverview();}catch(error){$('push-status').textContent='השליחה לא הושלמה: '+error.message;}finally{lock(false);}};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
async function bootstrap(){try{const completed=await window.adsBackend.completeGoogleSignIn();if(completed){await signedIn();message('התחברתם עם Google בהצלחה');return;}if(window.adsBackend.hasSession())await signedIn();else showLogin();}catch(e){showLogin();const timedOut=e?.name==='TimeoutError'||e?.name==='AbortError';message(timedOut?'הבדיקה מול השרת נמשכה זמן רב. אפשר להתחבר שוב לאחר בדיקת החיבור לאינטרנט.':e.message,true);}}
bootstrap();

async function uploadMedia(input,field,kind){
 const file=input.files[0];if(!file||busy)return;if(kind==='video'&&!read().popup){message('וידאו זמין לפופאפים בלבד.',true);return;}const limit=(kind==='image'?8:30)*1024*1024;
 const types=kind==='image'?['image/png','image/jpeg','image/webp','image/gif']:['video/mp4','video/webm'];
 if(!types.includes(file.type)||file.size>limit||!file.size){message(kind==='image'?'בחרו PNG/JPEG/WebP/GIF עד 8MB':'בחרו MP4/WebM עד 30MB',true);input.value='';return;}
 lock(true);message('מעלה את הקובץ…');const c=new AbortController(),timeout=setTimeout(()=>c.abort(),120000);
 try{const data=await window.adsBackend.upload(file,c.signal);form.elements[field].value=data.url;dirty=true;preview();message('הקובץ הועלה ונוסף לתצוגה המקדימה. שמרו את הקמפיין כדי לפרסם.');}
 catch(e){message(e.name==='AbortError'?'ההעלאה ארכה מדי. נסו שוב עם קובץ קטן יותר.':e.message,true);}finally{clearTimeout(timeout);input.value='';lock(false);}
}
$('image-file').onchange=()=>uploadMedia($('image-file'),'imageUrl','image');$('video-file').onchange=()=>uploadMedia($('video-file'),'videoUrl','video');
for(const [id,field] of [['clear-image','imageUrl'],['clear-video','videoUrl']])$(id).onclick=()=>{form.elements[field].value='';dirty=true;preview();};

function switchPlacement(next){
 if(busy||next===placement)return;
 if(dirty&&!confirm('לעזוב את השינויים שלא נשמרו?'))return;
 const pushView=next==='push';
 placement=next;editing=null;dirty=false;form.reset();$('editor').hidden=true;$('editor-empty').hidden=false;$('preview-panel').hidden=true;
 for(const type of ['banner','popup']){
  $('tab-'+type).setAttribute('aria-pressed',String(type===placement));
  $(type+'-preview-section').hidden=type!==placement;
  $(type+'-preview').querySelectorAll('video').forEach(video=>video.pause());
  $(type+'-preview').replaceChildren();
 }
 $('tab-push').setAttribute('aria-pressed',String(pushView));
 $('push-panel').hidden=!pushView;
 $('campaign-layout').hidden=pushView;
 $('clicks-details').hidden=pushView;$('clicks-panel').hidden=false;
 $('create').hidden=pushView;
 $('section-title').textContent=pushView?'הודעות פוש':next==='banner'?'באנרים מתחלפים':'פופאפים בפתיחה';
 $('create').textContent=next==='banner'?'＋ הוספת באנר':'＋ הוספת פופאפ';
 $('placement-help').textContent=pushView?'שלחו עדכון לכל מי שאישר התראות. בחרו יעד באפליקציה או קישור חיצוני.':next==='banner'?'הוסיפו באנרים מתחלפים. כל באנר נשמר עם מדיה, קישור ותזמון משלו.':'נהלו הודעות קופצות שמופיעות בפתיחת האפליקציה. אפשר להוסיף תמונה או וידאו ולתזמן כל הודעה בנפרד.';
 $('rotation-details').hidden=next!=='banner';$('rotation-panel').hidden=false;
 if(!pushView){renderList();renderClicks(clickRows);$('clicks-summary').firstChild.textContent=next==='banner'?'נתוני לחיצות על באנרים ':'נתוני לחיצות על פופאפים '; }
 else void refreshPushOverview();
}
for(const type of ['banner','popup','push'])$('tab-'+type).onclick=()=>switchPlacement(type);
const rotation=window.adsManagerSettings;
$('rotation-seconds').value=rotation.load();
$('rotation-form').onsubmit=async e=>{
 e.preventDefault();lock(true);try{const seconds=rotation.validate($('rotation-seconds').value);await api('display-settings','POST',{bannerRotationSeconds:seconds});try{rotation.save(seconds);}catch{}$('rotation-status').textContent='נשמר בשרת: '+seconds+' שניות. ייטען בפתיחה הבאה של האפליקציה המעודכנת.';}
 catch(error){$('rotation-status').textContent='לא נשמר בשרת: '+error.message+' — ודאו שמיגרציית הפרסומות הותקנה.';}finally{lock(false);}
};
$('rotation-seconds').oninput=()=>{$('rotation-status').textContent='השינוי טרם נשמר.';};
$('export-rotation').onclick=()=>{
 try{const config=rotation.exportConfig($('rotation-seconds').value),url=URL.createObjectURL(new Blob([JSON.stringify(config,null,2)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='banner-rotation-plan.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('rotation-status').textContent='יוצא קובץ תכנון. הוא אינו משנה את הפיד או את האפליקציה.';}
 catch(error){$('rotation-status').textContent=error.message;}
};

