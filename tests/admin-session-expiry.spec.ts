import { expect, test } from "@playwright/test";

test("ADMIN: widerrufene Session entfernt geschützte Ansichten bei HTTP 401", async ({page})=>{
  let expire!:()=>void;
  const canExpire=new Promise<void>(resolve=>{expire=resolve;});
  await page.route("**/api/admin/**",async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith("/admin/session")){
      await route.fulfill({status:200,contentType:"application/json",
        body:JSON.stringify({status:"authenticated",csrf:"a".repeat(64),role:"admin"})});
    }else if(path.endsWith("/admin/system")){
      await canExpire;
      await route.fulfill({status:401,body:"Nicht angemeldet"});
    }else{
      // Other page panels may load concurrently; no real server is involved.
      await route.fulfill({status:200,contentType:"application/json",body:"{}"});
    }
  });
  await page.goto("/#Administration");
  await expect(page.getByRole("heading",{name:"Systemverwaltung"})).toBeVisible();
  expire();
  await expect(page.getByRole("heading",{name:"Administrationszugang"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Systemverwaltung"})).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Code anfordern"})).toBeVisible();
  await expect(page.getByText("Administratorsitzung abgelaufen oder widerrufen.",{exact:false})).toBeVisible();
});

test("ADMIN: MariaDB-503 entfernt keine noch gültige Sitzung",async({page})=>{
 await page.route("**/api/admin/**",async route=>{
  const path=new URL(route.request().url()).pathname;
  const body=path.endsWith("/admin/session")
   ? {status:"authenticated",csrf:"a".repeat(64),role:"admin"} :
   path.endsWith("/admin/profile")?{email:"admin@example.invalid",role:"admin"} :
   {status:"ok"};
  if(path.endsWith("/admin/system")) {
   await route.fulfill({status:503,body:"Admin-Datenbank derzeit nicht verfügbar"});
  } else {
   await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(body)});
  }
 });
 await page.goto("/#Administration");
 await expect(page.getByRole("heading",{name:"Systemverwaltung"})).toBeVisible();
 await expect(page.getByText("Der Admin-Dienst ist nicht verfügbar.",{exact:false})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Administrationszugang"})).toHaveCount(0);
});
