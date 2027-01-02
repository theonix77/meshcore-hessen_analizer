/**
 * Compare decimal database receipt identifiers without converting them to
 * IEEE-754 Number. MariaDB uses BIGINT UNSIGNED; browser-safe integers do
 * not cover its full range.
 */
export function compareDecimalReceiptIds(a:string,b:string):number{
 const valid=/^(?:0|[1-9][0-9]*)$/;
 if(valid.test(a)&&valid.test(b)){
  if(a.length!==b.length)return a.length<b.length?-1:1;
 }
 return a===b?0:a<b?-1:1;
}
