/* Original centerline teaching models, authored for Monjibotaru, 2026-12-01.
   These are not substitutions with 高/崎, nor paths extracted from a font.
   Teachers may register an alternative model and stroke order for the same character. */
(function(root){
 root.MonjiNameStrokes={
  '髙':{id:'monji-name-9ad9-v1',label:'髙 はしごだか',revision:1,source:'もんじぼたる 名前のお手本 v1',paths:[
   'M53,10 L56,18','M15,24 L94,24','M32,25 L32,49','M32,36 L77,36','M77,25 L77,49','M32,49 L77,49',
   'M22,60 L22,99','M22,60 L88,60 L88,96 Q88,100 79,95',
   'M40,72 L40,89','M40,72 L69,72 L69,89','M40,89 L69,89']},
  '﨑':{id:'monji-name-fa11-v1',label:'﨑 たつさき',revision:1,source:'もんじぼたる 名前のお手本 v1',paths:[
   'M25,20 L25,81','M12,39 L12,83 L39,80','M39,37 L39,80',
   'M69,9 L72,17','M48,24 L94,24','M57,29 Q61,35 63,43','M84,29 Q80,39 75,47','M45,51 L100,51',
   'M51,63 L51,83','M51,63 L72,63 L72,82','M51,82 L72,82','M89,52 L89,96 Q89,101 79,96']}
 };
 // Preserve the original model for existing practice/backup snapshots.
 root.MonjiNameStrokeRevisions={'髙':{[root.MonjiNameStrokes['髙'].id]:JSON.parse(JSON.stringify(root.MonjiNameStrokes['髙']))}};
 const ladder=root.MonjiNameStrokes['髙'];
 ladder.id='monji-name-9ad9-v2';ladder.revision=2;ladder.source='もんじぼたる 名前のお手本 v2（はしごの縦線を下の横画まで接続）';
 ladder.paths[2]='M32,24 L32,60';ladder.paths[4]='M77,24 L77,60';

})(globalThis);
