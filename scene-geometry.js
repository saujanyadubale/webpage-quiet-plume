export function fitTransform(width,height,columns,rows){
 return {scale:Math.min(width/columns,height/rows)*.95,x:width/2,y:height/2,cx:columns/2,cy:rows/2};
}
export function toScreen(column,row,t){return {x:t.x+(column-t.cx)*t.scale,y:t.y+(row-t.cy)*t.scale};}
export function toPixel(x,y,t,columns,rows){
 const column=Math.floor(t.cx+(x-t.x)/t.scale),row=Math.floor(t.cy+(y-t.y)/t.scale);
 return column>=0&&row>=0&&column<columns&&row<rows?{column,row}:null;
}
export function zoomAt(t,factor,x,y,minScale,maxScale){
 const scale=Math.min(maxScale,Math.max(minScale,t.scale*factor)),ratio=scale/t.scale;
 return {...t,scale,x:x+(t.x-x)*ratio,y:y+(t.y-y)*ratio};
}
export function nearestRegion(regions,x,y,t,radius=20){
 let found=null,best=radius;
 for(const r of regions){const p=toScreen(r.center[1],r.center[0],t),d=Math.hypot(p.x-x,p.y-y);if(d<best){best=d;found=r;}}
 return found;
}
export function sourceIndex(row,column,columns){return row*columns+column;}
