// The browser converts WebAuthn wire JSON to typed BufferSources. All
// authentication decisions and cryptographic verification remain server-side.
type DescriptorJSON = Omit<PublicKeyCredentialDescriptor,"id"> & {id:string};
type CreationJSON = Omit<PublicKeyCredentialCreationOptions,"challenge"|"user"|"excludeCredentials"> & {
  challenge:string;user:Omit<PublicKeyCredentialUserEntity,"id"> & {id:string};excludeCredentials?:DescriptorJSON[];
};
type RequestJSON = Omit<PublicKeyCredentialRequestOptions,"challenge"|"allowCredentials"> & {
  challenge:string;allowCredentials?:DescriptorJSON[];
};
export type PasskeyLogin = {status:"passkey_required";ceremony:string;options:{publicKey:RequestJSON}};
export type PasskeyRegistration = {status:"register";ceremony:string;options:{publicKey:CreationJSON}};
export type PasskeyInfo = {id:string;label:string;created:string;last_used?:string};
export type PasskeyCatalog = {available:boolean;keys:PasskeyInfo[]};

export function decodePasskeyBytes(raw:string):ArrayBuffer {
  if(typeof raw!=="string"||!raw.length||!(/^[A-Za-z0-9_-]+$/.test(raw))||raw.length%4===1)throw Error("Ungültige Passkey-Daten.");
  const text=atob(raw.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(raw.length/4)*4,"="));
  const result=new ArrayBuffer(text.length),bytes=new Uint8Array(result);
  for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);
  return result;
}
export function encodePasskeyBytes(buffer:ArrayBuffer):string {
  let text="";
  for(const byte of new Uint8Array(buffer))text+=String.fromCharCode(byte);
  return btoa(text).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
}
function descriptors(items?:DescriptorJSON[]):PublicKeyCredentialDescriptor[]|undefined {
  return items?.map(({id,...rest})=>({...rest,id:decodePasskeyBytes(id)}));
}
function requirePasskeyBrowser(){
  if(!window.isSecureContext||typeof PublicKeyCredential==="undefined"||!navigator.credentials)throw Error("Passkeys benötigen einen unterstützten Browser und HTTPS (oder localhost).");
}
export async function registerPasskey(input:PasskeyRegistration) {
  requirePasskeyBrowser();
  const {challenge,user,excludeCredentials,...rest}=input.options.publicKey;
  const publicKey:PublicKeyCredentialCreationOptions={...rest,challenge:decodePasskeyBytes(challenge),
    user:{...user,id:decodePasskeyBytes(user.id)},excludeCredentials:descriptors(excludeCredentials)};
  const credential=await navigator.credentials.create({publicKey});
  if(!(credential instanceof PublicKeyCredential)||!(credential.response instanceof AuthenticatorAttestationResponse))throw Error("Passkey-Registrierung abgebrochen.");
  const response=credential.response;
  return {ceremony:input.ceremony,response:{id:credential.id,type:credential.type,rawId:encodePasskeyBytes(credential.rawId),
    response:{clientDataJSON:encodePasskeyBytes(response.clientDataJSON),attestationObject:encodePasskeyBytes(response.attestationObject),
      transports:typeof response.getTransports==="function"?response.getTransports():[]},
    authenticatorAttachment:credential.authenticatorAttachment,clientExtensionResults:credential.getClientExtensionResults()}};
}
export async function authenticatePasskey(input:PasskeyLogin){
  requirePasskeyBrowser();
  const {challenge,allowCredentials,...rest}=input.options.publicKey;
  const publicKey:PublicKeyCredentialRequestOptions={...rest,challenge:decodePasskeyBytes(challenge),allowCredentials:descriptors(allowCredentials)};
  const credential=await navigator.credentials.get({publicKey});
  if(!(credential instanceof PublicKeyCredential)||!(credential.response instanceof AuthenticatorAssertionResponse))throw Error("Passkey-Anmeldung abgebrochen.");
  const response=credential.response;
  return {ceremony:input.ceremony,response:{id:credential.id,type:credential.type,rawId:encodePasskeyBytes(credential.rawId),
    response:{clientDataJSON:encodePasskeyBytes(response.clientDataJSON),authenticatorData:encodePasskeyBytes(response.authenticatorData),
      signature:encodePasskeyBytes(response.signature),userHandle:response.userHandle?encodePasskeyBytes(response.userHandle):null},
    authenticatorAttachment:credential.authenticatorAttachment,clientExtensionResults:credential.getClientExtensionResults()}};
}
