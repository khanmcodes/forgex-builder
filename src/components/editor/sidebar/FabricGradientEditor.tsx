"use client";

import { ColorWheelTrigger } from "./ui/ColorPickerPopover";
import { cn } from "@/lib/cn";
import { rgbToHex } from "@/lib/color";
import { MAX_FABRIC_GRADIENT_STOPS, createFabricGradientId, fabricGradientCss, sampleFabricGradientRgb, sortGradientStops, swapGradientEnds, type FabricGradient, type FabricGradientStop } from "@/lib/fabricGradient";

type Props = { gradient: FabricGradient; onChange: (g: FabricGradient) => void; selectedStopId: string; onSelectedStopIdChange: (id: string) => void };
export function FabricGradientEditor({gradient,onChange,selectedStopId,onSelectedStopIdChange}: Props) {
  const sorted = sortGradientStops(gradient.stops);
  const selected = sorted.find(s => s.id === selectedStopId) ?? sorted[0];
  const patch = (changes: Partial<FabricGradientStop>) => onChange({...gradient, stops:gradient.stops.map(s => s.id === selected.id ? {...s,...changes} : s)});
  const add = () => {
    let position=.5, largest=-1;
    for(let i=1;i<sorted.length;i++) {const gap=sorted[i].position-sorted[i-1].position;if(gap>largest){largest=gap;position=(sorted[i].position+sorted[i-1].position)/2;}}
    const sample = sampleFabricGradientRgb(gradient,position);
    const id=createFabricGradientId();
    onChange({...gradient,stops:[...gradient.stops,{id,position,opacity:1,color:rgbToHex({r:sample.r*255,g:sample.g*255,b:sample.b*255})}]});
    onSelectedStopIdChange(id);
  };
  if(!selected) return null;
  return <div className="space-y-3">
    <div><div className="mb-1 flex justify-between text-[10px] text-bb-muted"><span>Top</span><span>Bottom</span></div><div className="h-8 rounded-lg border border-bb-border" style={{background:fabricGradientCss(gradient)}} /></div>
    <div className="flex gap-2" aria-label="Gradient stops">{sorted.map((stop,i) => <button key={stop.id} type="button" aria-label={`Select colour stop ${i+1}`} aria-pressed={stop.id===selected.id} onClick={() => onSelectedStopIdChange(stop.id)} className={cn("flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg border p-1.5 text-[10px] text-bb-muted", stop.id===selected.id ? "border-bb-accent bg-bb-surface" : "border-bb-border")}><span className="h-6 w-full rounded border border-bb-border" style={{background:stop.color}} />{Math.round(stop.position*100)}%</button>)}</div>
    <div className="flex items-center gap-2"><ColorWheelTrigger key={selected.id} className="rounded-lg border border-bb-border px-2 py-1 hover:bg-bb-surface" title="Gradient stop colour" value={selected.color} onApply={color=>patch({color})}><span className="text-[12px] font-mono text-bb-text">{selected.color}</span></ColorWheelTrigger><button type="button" onClick={()=>onChange(swapGradientEnds(gradient))} className="ml-auto rounded-md border border-bb-border px-2 py-1.5 text-[11px] text-bb-text">Reverse</button></div>
    <label className="block text-[11px] text-bb-muted"><span className="flex justify-between"><span>Stop position</span><span>{Math.round(selected.position*100)}%</span></span><input aria-label="Stop position" type="range" min="0" max="100" step="1" value={selected.position*100} onChange={e=>patch({position:Number(e.target.value)/100})} className="mt-2 w-full accent-bb-accent" /></label>
    <div className="grid grid-cols-2 gap-2"><label className="text-[11px] text-bb-muted">Opacity %<input aria-label="Stop opacity" type="number" min="0" max="100" value={Math.round(selected.opacity*100)} onChange={e=>{if(e.target.value)patch({opacity:Math.max(0,Math.min(100,Number(e.target.value)))/100});}} className="mt-1 h-8 w-full rounded-md border border-bb-border bg-bb-surface px-2 text-bb-text" /></label><div className="flex items-end"><button type="button" disabled={sorted.length<=2} onClick={()=>{const stops=gradient.stops.filter(s=>s.id!==selected.id);onChange({...gradient,stops});onSelectedStopIdChange(stops[0].id);}} className="h-8 w-full rounded-md border border-bb-border text-[11px] text-bb-muted disabled:opacity-40">Remove stop</button></div></div>
    <button type="button" disabled={sorted.length>=MAX_FABRIC_GRADIENT_STOPS} onClick={add} className="w-full rounded-lg border border-dashed border-bb-border py-2 text-[12px] text-bb-text disabled:opacity-40">+ Add colour stop ({sorted.length}/{MAX_FABRIC_GRADIENT_STOPS})</button>
  </div>;
}
