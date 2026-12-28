"use client";

import { SidebarSlider } from "./ui/SidebarControls";
import { ColorWheelTrigger } from "./ui/ColorPickerPopover";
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
    <div className="flex gap-2" aria-label="Gradient stops">{sorted.map((stop,i) => <button key={stop.id} type="button" aria-label={`Select colour stop ${i+1}`} aria-pressed={stop.id===selected.id} onClick={() => onSelectedStopIdChange(stop.id)} className="bb-button bb-surface-button flex min-w-0 flex-1 flex-col items-center gap-1 p-1.5 text-[11px]"><span className="h-6 w-full rounded border border-bb-border" style={{background:stop.color}} />{Math.round(stop.position*100)}%</button>)}</div>
    <div className="flex items-center gap-2"><ColorWheelTrigger key={selected.id} className="px-2 py-1" title="Gradient stop colour" value={selected.color} onApply={color=>patch({color})}><span className="text-[12px] font-mono text-bb-text">{selected.color}</span></ColorWheelTrigger><button type="button" onClick={()=>onChange(swapGradientEnds(gradient))} className="bb-button bb-surface-button ml-auto px-2 py-1.5 text-xs">Reverse</button></div>
    <SidebarSlider
      label="Stop position"
      min={0}
      max={100}
      step={1}
      value={Math.round(selected.position * 100)}
      format={v => `${v}%`}
      onChange={v => patch({ position: v / 100 })}
    />
    <div className="grid grid-cols-2 gap-2"><label className="text-[11px] text-bb-muted">Opacity %<input aria-label="Stop opacity" type="number" min="0" max="100" value={Math.round(selected.opacity*100)} onChange={e=>{if(e.target.value)patch({opacity:Math.max(0,Math.min(100,Number(e.target.value)))/100});}} className="mt-1 h-8 w-full rounded-md border border-bb-border bg-bb-surface px-2 text-bb-text" /></label><div className="flex items-end"><button type="button" disabled={sorted.length<=2} onClick={()=>{const stops=gradient.stops.filter(s=>s.id!==selected.id);onChange({...gradient,stops});onSelectedStopIdChange(stops[0].id);}} className="bb-button bb-surface-button h-8 w-full text-xs">Remove stop</button></div></div>
    <button type="button" disabled={sorted.length>=MAX_FABRIC_GRADIENT_STOPS} onClick={add} className="bb-button bb-surface-button w-full py-2 text-xs">+ Add colour stop ({sorted.length}/{MAX_FABRIC_GRADIENT_STOPS})</button>
  </div>;
}
