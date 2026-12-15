const PIX={
hero:['.....oooo.....','....osssso....','....osfsfo....','.....offo.....','...ooccccoo...','..ofoccccofo..','..o..cddc..o..','.....dddd.....','....oo..oo....','....oo..oo....'],
slime:['..............','.....oooo.....','...ooccccoo...','..occcccccco..','.ococccocccco.','.ocddddddddco.','..oooooooooo..'],
wolf:['..o..o........','..ococoooo....','..ocfoccccooo.','..occcccccccco','...oddddddooo.','....oo..oo....','....o....o....'],
goblin:['....oooooo....','...occcccco...','.ooocococooo..','..ooccccco....','....odddo.....','..oodddddoo...','..f.cdddc.f...','....oo.oo.....'],
bone:['....oooooo....','...occcccco...','...ocococo....','....occco.....','.....oc.......','...occccco....','..oc.oc.oco...','.....cc.......','....o..o......','...oo..oo.....'],
bat:['oo..........oo','ocoo......ooco','occcooooooccco','.occcccccccco.','..ooocffcooo..','.....occo.....','......oo......'],
mage:['......oo......','.....occo.....','....occcco....','...occffcco...','.....oddo.....','....occddo....','..fooccddoo...','....occcdoo...','...oooooooo...'],
armor:['..o..oooo..o..','..ococcccoco..','...ococcooo...','...ofoofcoo...','....odddo.....','..oocccccoo...','.ococddccoco.','.ooooccdooooo.','....oo.oo.....','...ooo.ooo....']
};
function sprite(ctx,type,x,y,color,size,t,hit=false,attack=false){
 const rows=PIX[type]||PIX.hero;
 const palette={o:'#131e27',c:hit?'#fff3df':color,d:'#3e4758',f:'#f1cda4',s:'#a66b53'};
 ctx.save();ctx.translate(Math.round(x),Math.round(y));
 const bounce=Math.round(Math.abs(Math.sin(t*11))*size);
 for(let row=0;row<rows.length;row++) for(let col=0;col<rows[row].length;col++){
  const fill=palette[rows[row][col]];if(!fill)continue;
  ctx.fillStyle=fill;ctx.fillRect((col-7)*size,(row-rows.length)*size-bounce+(row>7&&col>7?bounce:0),size,size);
 }
 if(attack){ctx.fillStyle='#ffe09a';ctx.fillRect(7*size,-8*size,2*size,6*size);ctx.fillRect(6*size,-4*size,4*size,size);}
 ctx.restore();
}
function tile(ctx,x,y,world,seed,t){
 const theme=WORLDS[world];ctx.fillStyle=theme.ground;ctx.fillRect(x,y,16,16);
 const grain=(seed*71+19)%97;
 ctx.fillStyle=theme.light;ctx.fillRect(x+grain%11,y+grain%13,2,1);
 if(world<2 && grain%3===0){ctx.fillRect(x+4,y+9,1,3);ctx.fillRect(x+6,y+7,1,4);}
 if(world>=2){ctx.fillRect(x,y+15,16,1);ctx.fillRect(x+((seed&1)?4:12),y,1,5);}
}
function prop(c,o,zone,t){
 const {x,y,w,h}=o;
 if(o.kind==='water'){
  c.fillStyle='#234963';c.fillRect(x,y,w,h);
  c.fillStyle='#599b9b';
  for(let i=0;i<w-10;i+=11)c.fillRect(x+i+(Math.floor(t*5)%5),y+4+i%Math.max(6,h-6),6,1);
 }else if(o.kind==='tree'){
  c.fillStyle='#604239';c.fillRect(x+w*.4,y+h*.55,w*.23,h*.44);
  for(let i=0;i<3;i++){c.fillStyle=['#173129','#255344','#397259'][i];c.fillRect(x+i*4,y+i*4,w-i*9,h*.66-i*7);}
  c.fillStyle='#83a063';c.fillRect(x+6,y+7,7,2);
 }else{
  c.fillStyle='#211f2a';c.fillRect(x,y+4,w,h);
  c.fillStyle=WORLDS[zone].wall;c.fillRect(x,y,w,h-3);
  c.fillStyle=WORLDS[zone].light;
  for(let j=3;j<h-3;j+=7)for(let i=2+(j%2)*5;i<w-6;i+=12)c.fillRect(x+i,y+j,8,2);
  if(o.kind==='house'){c.fillStyle='#a86f55';c.fillRect(x-3,y-4,w+6,9);c.fillStyle='#28242b';c.fillRect(x+w/2-4,y+h-12,8,12);}
 }
}
function chestArt(c,x,y,open){c.fillStyle='#382533';c.fillRect(x-8,y-7,16,11);c.fillStyle=open?'#57454a':'#cc944f';c.fillRect(x-7,y-6,14,4);c.fillStyle='#83543f';c.fillRect(x-7,y-1,14,4);c.fillStyle='#ffcf72';c.fillRect(x-1,y-2,3,4);}

function titleScene(c,t){
 const gradient=c.createLinearGradient(0,0,0,270);
 gradient.addColorStop(0,'#111c35');gradient.addColorStop(1,'#99585a');
 c.fillStyle=gradient;c.fillRect(0,0,480,270);
 c.fillStyle='#f1c687';c.beginPath();c.arc(353,88,34,0,7);c.fill();
 for(let i=0;i<64;i++){
  c.fillStyle=i%9===0?'#e9caab':'#7d8398';
  c.fillRect((i*97+13)%480,(i*53+4)%126,i%9===0?2:1,1);
 }
 for(let layer=0;layer<4;layer++){
  c.fillStyle=['#51546c','#3b4c5c','#283d42','#1b2a32'][layer];
  for(let x=0;x<480;x+=4){
   const y=Math.round((111+layer*26+Math.sin(x*.023+layer)*15+Math.cos(x*.038)*10)/4)*4;
   c.fillRect(x,y,4,270-y);
   if(layer===3&&x%28===0)for(let j=0;j<4;j++)c.fillRect(x-j*3,y-21+j*5,8+j*6,8);
  }
 }
 c.fillStyle='#efb778';c.fillRect(345,115,4,8);c.fillRect(381,123,4,6);
 for(let i=0;i<16;i++){c.fillStyle=i%3===0?'#f8d281':'#ad7d61';c.fillRect((i*37+t*(3+i%4))%480,155+i*7%105,1+i%2,1);}
}
