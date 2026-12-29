import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {refineLocation} from "./mhcLocationRefinement";
const pos=(accuracy:number,latitude=50,longitude=8)=>({coords:{latitude,longitude,accuracy}} as GeolocationPosition);
function fake(){
 let success:PositionCallback=()=>{},failure:PositionErrorCallback=()=>{};
 const geo={watchPosition:vi.fn((s:PositionCallback,e?:PositionErrorCallback|null)=>{success=s;failure=e??(()=>{});return 7;}),clearWatch:vi.fn()};
 return {geo,emit:(p:GeolocationPosition)=>success(p),fail:()=>failure({code:1,message:"denied"} as GeolocationPositionError)};
}
describe("MIT MHC location refinement",()=>{
 beforeEach(()=>vi.useFakeTimers());afterEach(()=>vi.useRealTimers());
 it("chooses the most accurate fix within 12 seconds and clears the watch",()=>{
  const f=fake(),complete=vi.fn();refineLocation(f.geo,complete);
  f.emit(pos(5000));f.emit(pos(1800,51));f.emit(pos(3000,52));
  vi.advanceTimersByTime(12000);
  expect(complete).toHaveBeenCalledOnce();expect(complete).toHaveBeenCalledWith({fix:{lat:51,lon:8,accuracy:1800},approximate:true,error:false});
  expect(f.geo.clearWatch).toHaveBeenCalledWith(7);
 });
 it("finishes early on a good fix and ignores late callbacks",()=>{
  const f=fake(),complete=vi.fn();refineLocation(f.geo,complete);f.emit(pos(20));f.emit(pos(5));vi.runAllTimers();
  expect(complete).toHaveBeenCalledOnce();expect(f.geo.clearWatch).toHaveBeenCalledOnce();
 });
 it("cancels without returning a coordinate and ignores invalid positions",()=>{
  const f=fake(),complete=vi.fn(),cancel=refineLocation(f.geo,complete);f.emit(pos(0,200));cancel();f.emit(pos(5));vi.runAllTimers();
  expect(complete).not.toHaveBeenCalled();expect(f.geo.clearWatch).toHaveBeenCalledOnce();
 });
 it("releases the watch and returns no fix on permission failure",()=>{
  const f=fake(),complete=vi.fn();refineLocation(f.geo,complete);f.fail();
  expect(complete).toHaveBeenCalledWith({fix:null,approximate:true,error:true});expect(f.geo.clearWatch).toHaveBeenCalledOnce();
 });
 it("cleans up even if the callback is synchronous",()=>{
  const clearWatch=vi.fn(),complete=vi.fn();
  refineLocation({clearWatch,watchPosition:vi.fn((s:PositionCallback)=>{s(pos(5));return 0;})},complete);
  expect(clearWatch).toHaveBeenCalledWith(0);expect(complete).toHaveBeenCalledOnce();
 });
});
