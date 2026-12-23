globalThis.FieldArt19=(()=>{
 const shapes={
 village:['村庄','<path fill="#edcf91" d="M6 25h14v14H6zM26 25h16v14H26z"/><path fill="#97613a" d="M2 25l10-12h4l8 12zm17 1L31 9h4l11 17z"/><path d="M11 39v-8h4v8m16 0v-9h5v9M3 40h42"/>'],
 field:['战场','<path stroke="#886539" stroke-dasharray="4 5" d="M3 32q21-22 42 0Q24 51 3 32Z"/><path d="M19 34V5h16l-4 6 4 6H19" fill="#d59937"/><path d="M12 34h14"/>'],
 clash:['交战','<path fill="#f8edce" d="M10 13L4 3l11 5 22 23-5 5zM38 13l6-10-11 5L11 31l5 5z"/><path stroke="#a43b27" stroke-width="4" d="M7 28l12 12m10 0 12-12M13 34l-8 9m30-9 8 9"/><path stroke="#ba4d2b" d="M24 3v7M4 20l5 2m35-2-5 2"/>'],
 unknown:['不明','<path stroke="#81765f" stroke-dasharray="4 5" d="M24 2 46 24 24 46 2 24Z"/><path stroke-width="4" d="M17 19a7 7 0 1 1 10 6q-3 1-3 5m0 5v.5"/>']
 }
 function icon(kind){
   const [title,path]=Object.hasOwn(shapes,kind)?shapes[kind]:shapes.unknown
   return '<svg role="img" aria-label="'+title+'" viewBox="0 0 48 48" width="40" height="40" fill="none" stroke="#4b3825" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><title>'+title+'</title>'+path+'</svg>'
 }
 return {icon}
})()
