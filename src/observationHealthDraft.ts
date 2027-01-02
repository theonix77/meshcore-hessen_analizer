/** Explicit selection of a stored MQTT reception; never an assertion that
 * the owner transmitted or that any particular channel text was delivered. */
export type HealthPacketCandidate={
 id:string;
 observer_id:string;
 packet_fingerprint:string;
 received_at:string;
};
export type HealthPacketWindow={
 id:string;
 fingerprint:string;
 startsAt:string;
 endsAt:string;
 label:string;
};

export function healthWindowFromObservation(
 value:HealthPacketCandidate, now=Date.now(),
):HealthPacketWindow{
 if(typeof value.id!=="string"|| !/^[1-9][0-9]{0,19}$/.test(value.id) ||
  (value.id.length===20&&value.id>"18446744073709551615") ||
  !/^[0-9a-f]{64}$/i.test(value.packet_fingerprint) ||
  typeof value.observer_id!=="string"||value.observer_id.length<1||
  value.observer_id.length>128){
  throw Error("Observer-Empfang besitzt keine gültigen öffentlichen Kennungen.");
 }
 const received=Date.parse(value.received_at);
 // Backend requires starting no earlier than 30 days in the past and ending
 // no more than ten minutes ahead. This is a pre-fill guard, not authorization.
 if(!Number.isFinite(received)||received>now+60_000||
  received<now-29*24*60*60*1000){
  throw Error("Empfang liegt außerhalb des auswählbaren Health-Check-Zeitfensters.");
 }
 return {
  id:value.id,
  fingerprint:value.packet_fingerprint.toLowerCase(),
  startsAt:new Date(received-60_000).toISOString(),
  endsAt:new Date(received+60_000).toISOString(),
  label:"Observer-Empfang #"+value.id,
 };
}
