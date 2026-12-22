'use strict';
(function(root){
const C={VERSION:3,SIZE:100,ANIMALS:{cat:['🐱','Kucing'],dog:['🐶','Anjing'],rabbit:['🐰','Kelinci'],panda:['🐼','Panda'],fox:['🦊','Rubah'],lion:['🦁','Singa'],frog:['🐸','Katak'],turtle:['🐢','Kura-kura'],tiger:['🐯','Harimau'],bear:['🐻','Beruang'],monkey:['🐵','Monyet'],elephant:['🐘','Gajah']},
 COLORS:['#3c7dec','#ea8b36','#ad5ad9','#19a977','#dc406b','#d5a920'],SHAPES:['circle','diamond','square','hex'],
 CHARACTERS:{guardian:['Penjaga','Menahan satu gigitan'],collector:['Pengumpul','Mulai +3 energi'],designer:['Perancang','Atur Dadu gratis sekali'],explorer:['Penjelajah','Kotak energi +3']},
 ABILITIES:{reroll:['Lempar Ulang',1,'Lempar ulang dadu'],adjust:['Atur Dadu',2,'Ubah dadu ±1'],push:['Dorong',2,'Lawan mundur 3'],shield:['Perisai',3,'Tahan satu gigitan']},
 TYPES:{cobra:['Kobra','#7049af','−1 energi'],python:['Sanca','#d88a35','Satu dadu giliran berikutnya'],krait:['Weling','#3d4657','Dadu −1 selama 2 giliran'],viper:['Viper hijau','#69b938','Tanpa energi awal 2 giliran']},
 SPECIAL:{energy:['⚡','Energi','+2 energi'],trap:['⚠','Jebakan','Lewati giliran berikutnya'],portal:['✦','Portal','Pindah satu arah'],checkpoint:['⚑','Checkpoint','Batas mundur']},
 THEMES:{forest:['Hutan','🌿'],space:['Luar Angkasa','✦'],ocean:['Bawah Laut','🌊'],batik:['Nusantara','◆']},
 PRESETS:{relax:['Santai',5,9,4],classic:['Klasik',8,8,0],extreme:['Ekstrem',12,6,9],random:['Acak',8,8,6]},
 LEVELS:[['relax','easy','Menang'],['relax','easy','Menang dan naik 2 tangga','ladders',2],['classic','easy','Menang ≤30 giliran','turns',30],['classic','medium','Menang'],['classic','medium','Menang dan gunakan 3 kemampuan','abilities',3,true],['random','medium','Menang, maksimal 2 gigitan','snakes',2],['extreme','medium','Menang'],['random','hard','Menang dengan peristiwa acak',null,null,true,true],['extreme','hard','Menang ≤35 giliran','turns',35],['extreme','hard','Menang dengan peristiwa acak dan energi awal 3',null,null,true,true,3]],
 DEFAULTS:{theme:'forest',dark:false,sound:true,music:false,volume:.45,musicVolume:.12,speed:'normal',reduce:false,vibrate:true,collision:true,events:true,end:'exact'},
 STATS:{games:0,wins:0,turns:0,snakes:0,ladders:0,abilities:0,achievements:[],level:1}
};
root.SLConfig=C;if(typeof module!=='undefined')module.exports=C;
})(typeof globalThis!=='undefined'?globalThis:this);
