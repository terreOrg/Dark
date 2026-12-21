// Private reference viewer for the paginated V20 Dark Ages EPUB.
// Read only the ZIP index and selected entries. Never execute, inject or upload EPUB markup.
const utf8=new TextDecoder();
async function bytes(file,start,count){
  if(start<0||start+count>file.size)throw Error("Повреждённый архив EPUB.");
  return new DataView(await file.slice(start,start+count).arrayBuffer());
}
async function indexBook(file){
  const limit=Math.min(file.size,65557), end=await bytes(file,file.size-limit,limit);
  let at=limit-22;
  for(;at>=0;at--)if(end.getUint32(at,true)===0x06054b50 && at+22+end.getUint16(at+20,true)===limit)break;
  if(at<0)throw Error("Выберите файл .epub без защиты DRM.");
  const length=end.getUint32(at+12,true);
  if(length>4*1024*1024)throw Error("Неподдерживаемое оглавление архива.");
  const index=await bytes(file,end.getUint32(at+16,true),length);
  const entries=new Map();
  for(let i=0;i<length;){
    if(i+46>length||index.getUint32(i,true)!==0x02014b50)throw Error("Неверное оглавление EPUB.");
    const size=index.getUint16(i+28,true);
    const name=utf8.decode(new Uint8Array(index.buffer,i+46,size));
    if(/^EPUB\/(content\.opf|image_\d{4}_00\.jpeg|page_\d{1,3}\.html)$/.test(name)){
      entries.set(name,{pos:index.getUint32(i+42,true),compressed:index.getUint32(i+20,true),
        length:index.getUint32(i+24,true),method:index.getUint16(i+10,true)});
    }
    i+=46+size+index.getUint16(i+30,true)+index.getUint16(i+32,true);
  }
  async function entry(name){
    const info=entries.get("EPUB/"+name);
    if(!info)return null;
    const {pos,compressed,length,method}=info;
    if(compressed>8388608||length>8388608||![0,8].includes(method))throw Error("Неподдерживаемый формат страницы.");
    const header=await bytes(file,pos,30);
    if(header.getUint32(0,true)!==0x04034b50||header.getUint16(6,true)&1)throw Error("Страница повреждена или зашифрована.");
    const begin=pos+30+header.getUint16(26,true)+header.getUint16(28,true);
    const data=file.slice(begin,begin+compressed);
    const stream=method===8?data.stream().pipeThrough(new DecompressionStream("deflate-raw")):data.stream();
    const reader=stream.getReader(),out=new Uint8Array(length);
    let used=0;
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(used+value.byteLength>length){await reader.cancel();throw Error("Неверный размер страницы.");}
      out.set(value,used);used+=value.byteLength;
    }
    if(used!==length)throw Error("Страница прочитана не полностью.");
    return out;
  }
  const opf=await entry("content.opf");
  if(!opf||!utf8.decode(opf).includes("vampire-the-dark-ages-20th-anniversary-edition")||!entries.has("EPUB/page_191.html")){
    throw Error("Нужно постраничное издание Vampire: The Dark Ages 20th Anniversary Edition с файлами EPUB/page_N.html.");
  }
  return entry;
}

let book;
function showBook(from,to){
  const dialog=document.createElement("dialog");
  dialog.className="nx-reader";
  dialog.setAttribute("aria-label","V20 Dark Ages · Оригинал");
  dialog.innerHTML='<header><strong></strong><button type="button" aria-label="Предыдущая страница">←</button><button type="button" aria-label="Следующая страница">→</button><button type="button">Выбрать EPUB</button><button type="button" aria-label="Закрыть">×</button></header><input type="file" accept=".epub,application/epub+zip" hidden><div class="nx-notice" role="status"></div><div class="nx-paper"></div>';
  const [prev,next,choose,close]=dialog.querySelectorAll("button");
  const input=dialog.querySelector("input"),paper=dialog.querySelector(".nx-paper"),note=dialog.querySelector(".nx-notice");
  let page=from,url,request=0;
  function clear(){
    paper.replaceChildren();
    if(url)URL.revokeObjectURL(url);
    url=null;
  }
  async function draw(){
    const token=++request;
    clear();
    dialog.querySelector("strong").textContent="DA20 · "+page;
    prev.disabled=!book||page<=from;
    next.disabled=!book||page>=to;
    choose.textContent=book?"Сменить EPUB":"Выбрать EPUB";
    note.textContent=book?"Чтение страницы…":"Выберите свой постраничный EPUB Vampire: The Dark Ages 20th Anniversary Edition. Файл остаётся в этом окне браузера до перезагрузки. Передачи на сервер нет.";
    if(!book)return;
    try{
      const data=await book("image_"+String(page).padStart(4,"0")+"_00.jpeg");
      if(token!==request)return;
      if(data?.[0]===255&&data[1]===216){
        const image=new Image();
        image.alt="V20 Dark Ages · "+page;
        image.src=url=URL.createObjectURL(new Blob([data],{type:"image/jpeg"}));
        try{
          await image.decode();
          if(token!==request)return;
          image.onclick=()=>image.classList.toggle("nx-zoom");
          paper.append(image);
          note.textContent="Нажмите на страницу для увеличения.";
          paper.scrollTo(0,0);
          return;
        }catch{if(token!==request)return;clear();}
      }
      const raw=await book("page_"+page+".html");
      if(token!==request)return;
      const paras=raw?[...utf8.decode(raw).matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]:[];
      if(!paras.length)throw Error("Страница отсутствует в этом экземпляре.");
      note.textContent="Нет скана. Текст OCR из EPUB может содержать ошибки.";
      for(const [,s] of paras){
        const p=document.createElement("p");
        p.textContent=s.replace(/<[^>]*>/g,"").replaceAll("&amp;","&").replaceAll("&quot;",'"').replaceAll("&#39;","'");
        paper.append(p);
      }
      paper.scrollTo(0,0);
    }catch(error){if(token===request)note.textContent=error.message;}
  }
  choose.onclick=()=>{input.value="";input.click()};
  input.onchange=async()=>{
    if(!input.files.length)return;
    choose.disabled=true;
    const snapshot=++request;
    prev.disabled=next.disabled=true;
    clear();
    try{
      const selected=await indexBook(input.files[0]);
      if(snapshot!==request)return;
      book=selected;
      await draw();
    }catch(e){note.textContent=e.message;prev.disabled=!book||page<=from;next.disabled=!book||page>=to;}
    finally{choose.disabled=false;}
  };
  prev.onclick=()=>{if(page>from){page--;draw()}};
  next.onclick=()=>{if(page<to){page++;draw()}};
  close.onclick=()=>dialog.close();
  dialog.onclose=()=>{request++;clear();dialog.remove()};
  document.body.append(dialog);
  dialog.showModal();
  draw();
}

document.addEventListener("click",event=>{
  const link=event.target.closest?.(".nx-folio .nx-book-page");
  if(!link)return;
  const match=link.textContent.match(/^DA20 · с\. (\d{3})(?:[–-](\d{3}))?$/);
  if(!match)return;
  event.preventDefault();
  event.stopPropagation();
  showBook(Number(match[1]),Number(match[2]||match[1]));
},true);
