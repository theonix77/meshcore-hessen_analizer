export function formatAdvertClockDrift(seconds?:number){
 if(seconds===undefined||!Number.isFinite(seconds))return "—";
 const rounded=Math.round(seconds);
 if(rounded===0)return "synchron zur Serverzeit";
 const absolute=Math.abs(rounded);
 const amount=absolute>=3600?`${(absolute/3600).toFixed(absolute%3600===0?0:1)} Std.`:absolute>=60?`${Math.round(absolute/60)} Min.`:`${absolute} Sek.`;
 return rounded>0?`${amount} hinter Serverzeit`:`${amount} vor Serverzeit`;
}
export function advertClockDriftLevel(seconds?:number):"unknown"|"ok"|"warning"|"critical"{
 if(seconds===undefined||!Number.isFinite(seconds))return "unknown";
 const absolute=Math.abs(seconds);
 return absolute>=3600?"critical":absolute>=300?"warning":"ok";
}
