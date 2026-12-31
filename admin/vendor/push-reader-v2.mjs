const schema='luach.push-reader';
const alignments=new Set(['start','center','end','justify']);
const directions=new Set(['rtl','ltr']);
const sizes=new Set(['small','normal','large']);
const blockTypes=new Set(['paragraph','heading','quote','list-item']);
const rootKeys=new Set(['schema','version','blocks']);
const blockKeys=new Set(['type','align','direction','level','list','runs']);
const listKeys=new Set(['kind','depth','marker']);
const runKeys=new Set(['text','bold','italic','underline','size','href']);

function object(value){return value!==null&&typeof value==='object'&&!Array.isArray(value);}
function keysAllowed(value,allowed){return Object.keys(value).every(key=>allowed.has(key));}

function utf8Bytes(value){
 let bytes=0;
 for(let index=0;index<value.length;index++){
  const code=value.charCodeAt(index);
  if(code<0x80)bytes++;
  else if(code<0x800)bytes+=2;
  else if(code>=0xd800&&code<=0xdbff&&index+1<value.length){
   const next=value.charCodeAt(index+1);
   if(next>=0xdc00&&next<=0xdfff){bytes+=4;index++;}else bytes+=3;
  }else bytes+=3;
 }
 return bytes;
}

function validHref(value){
 if(typeof value!=='string'||value.length<1||value.length>2048||/\s|[\u0000-\u001f\u007f\\]/.test(value))return false;
 const authority=/^https:\/\/([^/?#]+)(?:[/?#]|$)/.exec(value)?.[1];
 if(!authority||authority.includes('@'))return false;
 const hostPort=/^([^:]+)(?::([0-9]{1,5}))?$/.exec(authority);
 if(!hostPort)return false;
 const [host,port]=[hostPort[1],hostPort[2]];
 if(!host.includes('.')||host.length>253||!host.split('.').every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)))return false;
 if(port!==undefined&&(+port<1||+port>65535))return false;
 if(/%(?![0-9a-f]{2})/i.test(value))return false;
 return true;
}

function listPrefix(value){
 if(!object(value)||!keysAllowed(value,listKeys)||!Number.isInteger(value.depth)||value.depth<0||value.depth>2)return null;
 if(value.kind==='bullet'&&value.marker==='•')return '  '.repeat(value.depth)+'• ';
 if(value.kind==='number'&&typeof value.marker==='string'&&/^[1-9][0-9]{0,3}\.$/.test(value.marker))return '  '.repeat(value.depth)+value.marker+' ';
 return null;
}

function serialize(value){
 if(!object(value)||!keysAllowed(value,rootKeys)||value.schema!==schema||value.version!==2||!Array.isArray(value.blocks)||value.blocks.length<1||value.blocks.length>500)return null;
 const json=JSON.stringify(value);
 if(typeof json!=='string'||utf8Bytes(json)>250000)return null;
 const parts=[];
 let hasText=false;
 for(const block of value.blocks){
  if(!object(block)||!keysAllowed(block,blockKeys)||!blockTypes.has(block.type)||!alignments.has(block.align)||!directions.has(block.direction)||!Array.isArray(block.runs)||block.runs.length<1||block.runs.length>500)return null;
  if(block.type==='heading'){
   if(block.level!==1&&block.level!==2||'list'in block)return null;
  }else if('level'in block)return null;
  let prefix='';
  if(block.type==='list-item'){
   if(!('list'in block))return null;
   prefix=listPrefix(block.list);
   if(prefix===null)return null;
  }else if('list'in block)return null;
  let body='';
  for(const run of block.runs){
   if(!object(run)||!keysAllowed(run,runKeys)||typeof run.text!=='string')return null;
   for(const key of ['bold','italic','underline'])if(key in run&&typeof run[key]!=='boolean')return null;
   if('size'in run&&!sizes.has(run.size))return null;
   if('href'in run&&!validHref(run.href))return null;
   body+=run.text;
   if(run.text.trim())hasText=true;
  }
  parts.push({type:block.type,text:prefix+body});
 }
 if(!hasText)return null;
 let plain='';
 for(let index=0;index<parts.length;index++){
  if(index>0)plain+=parts[index-1].type==='list-item'&&parts[index].type==='list-item'?'\n':'\n\n';
  plain+=parts[index].text;
  if(plain.length>50000)return null;
 }
 return plain;
}

/** Serialize a validated V2 document to its exact legacy-reader plain text. */
export function serializePushReaderV2(value){
 try{return serialize(value);}catch{return null;}
}

/** Return a V2 document only when its structure and plain fallback agree exactly. */
export function parsePushReaderV2(value,plainContent){
 if(typeof plainContent!=='string')return null;
 const plain=serializePushReaderV2(value);
 return plain!==null&&plain===plainContent?value:null;
}
