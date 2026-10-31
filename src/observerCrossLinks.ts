export type ObserverLinkTarget={observerId:string;region:string};

export function verifiedAdvertNodeTarget(value:{advert_node_id?:string;advert_verified?:boolean}):string|null{
 const id=(value.advert_node_id??"").trim().toLowerCase();
 return value.advert_verified===true&&/^[0-9a-f]{64}$/.test(id)?id:null;
}

export function observerLinkTarget(value:{observer_id?:string;region?:string}):ObserverLinkTarget|null{
 const observerId=(value.observer_id??"").trim();
 const region=(value.region??"").trim();
 if(!observerId||observerId.length>128||region.length>32)return null;
 return{observerId,region};
}
