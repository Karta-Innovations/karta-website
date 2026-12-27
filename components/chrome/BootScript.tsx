import { ENTRANCE, ENTRANCE_LONGEST, ENTRANCE_PATIENCE } from "@/lib/entrance";
import { SURFACES } from "@/lib/world/surface";

/**
 * Runs before first paint, ahead of hydration. `data-js` lets the stylesheet
 * hold scroll reveals back, and pin the illustrated scene, only when script is
 * actually running. If hydration has not come within five seconds it is taken
 * away again and the page is simply all there.
 *
 * On the home page it also finds out, as soon as the page has been painted,
 * whether the opening can be drawn live. If so, what it opened to draw on is
 * kept for the scene (lib/world/surface.ts). If not, `data-still` lets the
 * still aircraft in at once. Either way nobody waits for the rest to arrive.
 *
 * And it begins the entrance (lib/entrance.ts), so that the page is dark from
 * its first paint, and sees to it that the entrance always ends.
 */
const SCRIPT = `
(function(d,w){
d.setAttribute('data-js','');
setTimeout(function(){if(!d.hasAttribute('data-hydrated'))d.removeAttribute('data-js')},5000);
var still=function(){d.setAttribute('data-still','')},line=navigator.connection;
if(line&&line.saveData)return still();
if(!w.PerformanceObserver||!w.matchMedia('(prefers-reduced-motion: no-preference)').matches)return;
var name='${ENTRANCE}',end=function(){d.removeAttribute(name)};
if(location.pathname==='/'&&!location.hash){
d.setAttribute(name,'coming');
['keydown','pointerdown','wheel','touchstart','scroll'].forEach(function(what){w.addEventListener(what,end,{once:true,passive:true})});
setTimeout(end,${ENTRANCE_LONGEST})
}
new PerformanceObserver(function(paints,watch){
if(!paints.getEntriesByName('first-contentful-paint').length)return;
watch.disconnect();
setTimeout(function(){if(d.getAttribute(name)==='coming')end()},${ENTRANCE_PATIENCE});
if(d.hasAttribute('data-hydrated')||!document.querySelector('.opening'))return;
var canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',${JSON.stringify(SURFACES.solid)});
if(gl)w.__surface={canvas:canvas,gl:gl};else{still();end()}
}).observe({type:'paint',buffered:true})
})(document.documentElement,window)`.replaceAll("\n", "");

export function BootScript() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} suppressHydrationWarning />;
}
