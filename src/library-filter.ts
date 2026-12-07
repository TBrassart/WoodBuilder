export function searchText(s:string){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr').replace(/œ/g,'oe').replace(/×/g,'x').replace(/(\d),(\d)/g,'$1.$2').replace(/\s+/g,' ').trim();}
export function matchesQuery(text:string,query:string){const haystack=searchText(text);return searchText(query).split(' ').every(t=>haystack.includes(t));}
export function pageOf<T>(rows:readonly T[],page:number,size=30){
 if(!Number.isInteger(size)||size<1||size>100)throw Error('Taille de page invalide.');
 const pages=Math.max(1,Math.ceil(rows.length/size)),index=Math.max(0,Math.min(pages-1,Number.isFinite(page)?Math.floor(page):0));
 return {rows:rows.slice(index*size,(index+1)*size),page:index,pages,total:rows.length};
}
