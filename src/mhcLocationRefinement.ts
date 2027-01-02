/**
 * Adapted from yellowcooln/meshcore-health-check public/location-refinement.js,
 * v1.4.2 (98de59f816d95b1f3385ce6b8f15dd8f9e0dabcf).
 * Copyright (c) 2026 yellowcooln and contributors, MIT.
 * Full license: third_party/mesh-health-check/LICENSE.md.
 * Explicit opt-in; no storage or transmission of coordinates by this module.
 */
export type LocationFix={lat:number;lon:number;accuracy:number};
export type LocationResult={fix:LocationFix|null;approximate:boolean;error:boolean};
export function refineLocation(geolocation:Pick<Geolocation,"watchPosition"|"clearWatch">,complete:(result:LocationResult)=>void):()=>void{
 let best:LocationFix|null=null,done=false,watch:number|undefined,timer:ReturnType<typeof setTimeout>|undefined;
 const cleanup=()=>{
  if(watch!==undefined){geolocation.clearWatch(watch);watch=undefined;}
  if(timer!==undefined){clearTimeout(timer);timer=undefined;}
 };
 const finish=()=>{
  if(done)return;
  done=true;cleanup();
  const fix=best;best=null;
  complete({fix,approximate:!fix||fix.accuracy>1000,error:!fix});
 };
 timer=setTimeout(finish,12000);
 try{
  watch=geolocation.watchPosition(position=>{
   if(done)return;
   const {latitude:lat,longitude:lon,accuracy}=position.coords;
   if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return;
   const reportedAccuracy=Number.isFinite(accuracy)&&accuracy>=0?accuracy:Infinity;
   if(!best||reportedAccuracy<best.accuracy)best={lat,lon,accuracy:reportedAccuracy};
   if(best.accuracy<=1000)finish();
  },finish,{enableHighAccuracy:true,maximumAge:0,timeout:12000});
  if(done)cleanup();
 }catch{finish();}
 return ()=>{done=true;best=null;cleanup();};
}
