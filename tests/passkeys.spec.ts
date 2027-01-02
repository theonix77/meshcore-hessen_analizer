import {test,expect} from "@playwright/test";

// Browser ceremony uses Chromium's virtual CTAP2 authenticator, not a stub of
// navigator.credentials. The independently tested Go endpoints are simulated here.
test("Passkeys: Registrierung und zusätzliche Anmeldung mit virtuellem Authenticator",async({page},info)=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  const devtools=await page.context().newCDPSession(page);
  await devtools.send("WebAuthn.enable");
  const {authenticatorId}=await devtools.send("WebAuthn.addVirtualAuthenticator",{options:{protocol:"ctap2",transport:"internal",hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
  let authenticated=false,registered=false,registrationId="",assertionReceived=false;
  const createChallenge=Buffer.alloc(32,11).toString("base64url");
  const loginChallenge=Buffer.alloc(32,12).toString("base64url");
  const user=Buffer.alloc(32,13).toString("base64url");
  await page.route("**/api/admin/**",async route=>{
    const url=new URL(route.request().url()),path=url.pathname.split("/admin/")[1];
    let status=200;
    let data:Record<string,unknown>={};
    switch(path){
      case "session":
        status=authenticated?200:401;data={status:"authenticated",csrf:"c".repeat(64),role:"admin"};break;
      case "login": data={challenge:"f".repeat(64)};break;
      case "verify":
        if(registered){data={status:"passkey_required",ceremony:"b".repeat(64),options:{publicKey:{challenge:loginChallenge,rpId:"localhost",allowCredentials:[{type:"public-key",id:registrationId}],userVerification:"required",timeout:60000}}};}
        else {authenticated=true;data={status:"authenticated",csrf:"c".repeat(64),role:"admin"};}
        break;
      case "step-up/request": data={challenge:"a".repeat(64)};break;
      case "step-up/verify": data={status:"confirmed"};break;
      case "passkeys":
        data={available:true,keys:registered?[{id:"synthetic-id",label:"Virtueller Testschlüssel",created:"2027-01-02T09:00:00Z",last_used:assertionReceived?"2027-01-02T09:01:00Z":undefined}]:[]};break;
      case "passkeys/register/begin":
        data={status:"register",ceremony:"a".repeat(64),options:{publicKey:{challenge:createChallenge,rp:{id:"localhost",name:"Analyzer Test"},user:{id:user,name:"test@example.invalid",displayName:"Test account"},pubKeyCredParams:[{type:"public-key",alg:-7}],authenticatorSelection:{residentKey:"required",requireResidentKey:true,userVerification:"required"},attestation:"none",timeout:60000}}};break;
      case "passkeys/register/finish":{
        const payload=route.request().postDataJSON();
        expect(payload.ceremony).toBe("a".repeat(64));expect(payload.response.response.attestationObject.length).toBeGreaterThan(20);
        expect(JSON.parse(Buffer.from(payload.response.response.clientDataJSON,"base64url").toString()).challenge).toBe(createChallenge);
        registrationId=payload.response.id;registered=true;authenticated=false;data={status:"registered"};break;}
      case "passkeys/login":{
        const payload=route.request().postDataJSON();
        expect(payload.ceremony).toBe("b".repeat(64));expect(payload.response.id).toBe(registrationId);
        expect(payload.response.response.signature.length).toBeGreaterThan(20);
        expect(JSON.parse(Buffer.from(payload.response.response.clientDataJSON,"base64url").toString()).challenge).toBe(loginChallenge);
        assertionReceived=true;authenticated=true;data={status:"authenticated",csrf:"d".repeat(64),role:"admin"};break;}
      case "system": data={status:"ok",database:"MariaDB/MySQL",uptime_seconds:15,recorded_starts:1};break;
      case "config": data={smtp_configured:true,otp_enabled:true,mqtt_enabled:false,observer_enabled:false,managed_via:"ssh_environment"};break;
      case "accounts":data={accounts:[]};break;
      default:data={events:[]};break;
    }
    await route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
  });
  const passwordAndCode=async()=>{
    await page.getByLabel("E-Mail-Adresse").fill("test@example.invalid");
    await page.getByLabel("Passwort",{exact:true}).fill("synthetische-eingabe");
    await page.getByRole("button",{name:"Code anfordern"}).click();
    await page.getByLabel("Einmalcode").fill("12345678");
    await page.getByRole("button",{name:"Anmeldung abschließen"}).click();
  };
  try{
    await page.goto("http://localhost:5173/#Administration");
    await passwordAndCode();
    await page.getByRole("button",{name:"Passkeys",exact:true}).click();
    await expect(page.getByText("Keine Passkeys registriert.")).toBeVisible();
    await page.getByLabel("Mein Passwort erneut eingeben").fill("synthetische-eingabe");
    await page.getByRole("button",{name:"Bestätigungscode an meine E-Mail senden"}).click();
    await page.getByLabel("Bestätigungscode für Passkeys").fill("12345678");
    await page.getByRole("button",{name:"Berechtigung bestätigen"}).click();
    await page.getByLabel("Passkey-Bezeichnung").fill("Virtueller Testschlüssel");
    await page.getByRole("button",{name:"Passkey registrieren"}).click();
    await page.getByRole("button",{name:"Passkey auf diesem Gerät erstellen"}).click();
    await expect(page.getByRole("heading",{name:"Administrationszugang"})).toBeVisible();
    expect(registered).toBe(true);
    expect((await devtools.send("WebAuthn.getCredentials",{authenticatorId})).credentials).toHaveLength(1);
    await passwordAndCode();
    await expect(page.getByRole("heading",{name:"Passkey-Bestätigung"})).toBeVisible();
    await expect(page.getByRole("heading",{name:"Systemverwaltung"})).toHaveCount(0);
    await expect(page.getByText("Passkey gespeichert. Bitte erneut",{exact:false})).toHaveCount(0);
    await page.screenshot({path:`test-results/passkey-login-${info.project.name}.png`,fullPage:true,animations:"disabled"});
    await page.getByRole("button",{name:"Farbschema umschalten"}).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
    await page.screenshot({path:`test-results/passkey-login-${info.project.name}-dark.png`,fullPage:true,animations:"disabled"});
    await page.getByRole("button",{name:"Farbschema umschalten"}).click();
    await page.getByRole("button",{name:"Mit Passkey bestätigen"}).click();
    await expect(page.getByRole("heading",{name:"Systemverwaltung"})).toBeVisible();
    expect(assertionReceived).toBe(true);
    await page.getByRole("button",{name:"Passkeys",exact:true}).click();
    await expect(page.getByText("Virtueller Testschlüssel")).toBeVisible();
    await expect(page.getByRole("button",{name:"Widerrufen"})).toBeDisabled();
    await page.screenshot({path:`test-results/passkey-verwaltung-${info.project.name}.png`,fullPage:true,animations:"disabled"});
    await page.getByRole("button",{name:"Farbschema umschalten"}).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
    await page.screenshot({path:`test-results/passkey-verwaltung-${info.project.name}-dark.png`,fullPage:true,animations:"disabled"});
  }finally{await devtools.send("WebAuthn.removeVirtualAuthenticator",{authenticatorId});await devtools.detach();}
});
