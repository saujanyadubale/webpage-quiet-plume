// A dark, fine pattern stays visible even in a one-pixel quality-mask stripe.
export function hatchMissingPixels(pixels,width){
 for(let i=0;i<pixels.length;i+=4){
  if(pixels[i+3]!==0)continue;
  const n=i/4,x=n%width,y=Math.floor(n/width),dark=(x+y)%4<2;
  const rgb=dark?[65,79,91]:[143,155,165];
  pixels[i]=rgb[0];pixels[i+1]=rgb[1];pixels[i+2]=rgb[2];pixels[i+3]=255;
 }
 return pixels;
}
export function drawObservedMap(ctx,image){
 ctx.clearRect(0,0,image.width,image.height);ctx.drawImage(image,0,0);
 const raster=ctx.getImageData(0,0,image.width,image.height);
 hatchMissingPixels(raster.data,image.width);ctx.putImageData(raster,0,0);
}
