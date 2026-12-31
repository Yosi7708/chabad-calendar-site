import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,join,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const htmlPath=join(root,'admin','index.html');
const mockBootstrap=`<script src="/__mock-bootstrap.js"></script>`;

function mockPage(html){
  html=html.replace('<head>','<head>\n<base href="/admin/">\n<meta http-equiv="Content-Security-Policy" content="default-src \'self\' data: blob:; connect-src \'self\'; img-src \'self\' data:; media-src \'self\' blob:; style-src \'self\' \'unsafe-inline\'; script-src \'self\' \'unsafe-inline\'">');
  for(const pattern of [/<script defer src="\.\/config\.js">[\s\S]*?<\/script>\s*/i,/<script defer src="\.\/backend\.js\?v=release-\d+">[\s\S]*?<\/script>\s*/i,/<script defer src="\.\/manager-settings\.js">[\s\S]*?<\/script>\s*/i]){
    if(!pattern.test(html))throw new Error('Expected real admin bootstrap tag missing');
    html=html.replace(pattern,'');
  }
  const moduleTag=/<script type="module" src="\.\/admin\.js\?v=release-\d+"><\/script>/i;
  if(!moduleTag.test(html))throw new Error('Expected real admin module tag missing');
  return html.replace(moduleTag,`${mockBootstrap}\n$&`);
}

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
  try{
    const pathname=new URL(req.url||'/',`http://${req.headers.host||'127.0.0.1'}`).pathname;
    if(pathname==='/admin-mock/'||pathname==='/admin-mock'){
      res.writeHead(200,{'content-type':types['.html'],'content-security-policy':"default-src 'self' data: blob:; connect-src 'self'; img-src 'self' data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'"});
      res.end(mockPage(await readFile(htmlPath,'utf8')));return;
    }
    if(pathname==='/__mock-bootstrap.js'){res.writeHead(200,{'content-type':types['.js'],'x-content-type-options':'nosniff'});res.end(await readFile(join(root,'tests','push-reader-admin-mock-bootstrap.js')));return;}
    const target=resolve(root,'.'+decodeURIComponent(pathname));
    if(target!==root&&!target.startsWith(root+sep)){res.writeHead(403);res.end();return;}
    const bytes=await readFile(target);
    res.writeHead(200,{'content-type':types[extname(target).toLowerCase()]||'application/octet-stream','x-content-type-options':'nosniff'});res.end(bytes);
  }catch(error){res.writeHead(error?.code==='ENOENT'?404:500,{'content-type':'text/plain; charset=utf-8'});res.end(error?.code==='ENOENT'?'Not found':'Local mock server error');}
});
server.listen(8766,'127.0.0.1',()=>console.log('Push reader mock admin: http://127.0.0.1:8766/admin-mock/'));
