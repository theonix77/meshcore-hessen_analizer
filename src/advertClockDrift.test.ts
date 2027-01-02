import{describe,expect,it}from"vitest";
import{advertClockDriftLevel,formatAdvertClockDrift}from"./advertClockDrift";

describe("ADVERT-Uhrabweichung",()=>{
 it("kennzeichnet Richtung und Größenordnung eindeutig",()=>{
  expect(formatAdvertClockDrift(0)).toBe("synchron zur Serverzeit");
  expect(formatAdvertClockDrift(301)).toBe("5 Min. hinter Serverzeit");
  expect(formatAdvertClockDrift(-7200)).toBe("2 Std. vor Serverzeit");
 });
 it("stuft fehlende und große Abweichungen ein",()=>{
  expect(advertClockDriftLevel()).toBe("unknown");
  expect(advertClockDriftLevel(299)).toBe("ok");
  expect(advertClockDriftLevel(-300)).toBe("warning");
  expect(advertClockDriftLevel(3600)).toBe("critical");
 });
});
